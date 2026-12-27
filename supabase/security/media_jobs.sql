-- Spustit jednou po základních migracích, před vydáním funkcí web-push a moderation-sync.
-- Dřívější videa lze dál číst. Nové soubory smí projít jen přes kontrolu v R2.
create policy "video files via R2 only" on storage.objects as restrictive
  for insert to authenticated with check (bucket_id not in ('challenge-videos', 'training-videos'));
create policy "R2 challenge only" on public.challenge_videos as restrictive
  for insert to authenticated with check (video_url = 'r2:challenge/' || storage_path);
create policy "R2 training only" on public.training_videos as restrictive
  for insert to authenticated with check (in_r2 is true);

create or replace function public.use_checked_upload(p_ref text) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.checked_uploads where ref = p_ref and user_id = auth.uid()
    and created_at > now() - interval '20 minutes';
  return found;
end $$;
revoke execute on function public.use_checked_upload(text) from public, anon, authenticated;

create or replace function public.r2_upload_check()
returns text language plpgsql security definer
set search_path = public
as $$
declare me uuid := auth.uid();
begin
  if me is null then return 'unauthorized'; end if;
  if public.is_restricted() then return 'restricted'; end if;
  if public.is_banned(me) then return 'BANNED'; end if;
  -- Počítání a zápis jednoho uživatele musí proběhnout postupně i při souběhu.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('r2:' || me::text, 0));
  if (select count(*) from public.r2_uploads where user_id = me and created_at > now() - interval '1 day')
     + public.recent_video_uploads() >= 20 then
    return 'quota';
  end if;
  insert into public.r2_uploads (user_id) values (me);
  delete from public.r2_uploads where created_at < now() - interval '2 days';
  return null;
end $$;
revoke execute on function public.r2_upload_check() from public, anon;
grant execute on function public.r2_upload_check() to authenticated;

-- Klíč zařízení si vyžádá až přihlášená aplikace. Soukromý klíč zůstává ve Vaultu.
revoke execute on function public.web_push_public_key() from public, anon;
grant execute on function public.web_push_public_key() to authenticated;

-- Každá interní úloha dostane jinou náhodnou vstupenku na 2 minuty.
-- V adrese ani v repozitáři není žádné dlouhodobé tajemství.
create schema zvedej_internal;
revoke all on schema zvedej_internal from public, anon, authenticated;
create table zvedej_internal.tickets (
  id uuid primary key default gen_random_uuid(),
  job text not null check (job in ('web-push','moderation-sync')),
  expires_at timestamptz not null default (now() + interval '2 minutes')
);
create index tickets_expiry on zvedej_internal.tickets (expires_at);
alter table zvedej_internal.tickets enable row level security;
revoke all on zvedej_internal.tickets from public, anon, authenticated;

create function zvedej_internal.dispatch(p_job text) returns void
language plpgsql security invoker set search_path = ''
as $$
declare ticket uuid;
begin
  delete from zvedej_internal.tickets where expires_at <= now();
  insert into zvedej_internal.tickets(job) values(p_job) returning id into ticket;
  perform net.http_post(
    url := 'https://garpwfoocaolslxargee.supabase.co/functions/v1/' || p_job,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type','application/json','x-zvedej-job',ticket),
    timeout_milliseconds := 30000
  );
end $$;
revoke execute on function zvedej_internal.dispatch(text) from public, anon, authenticated;

-- Volá jen Edge Function. DELETE je atomický, ze dvou souběžných pokusů uspěje nejvýše jeden.
create function public.consume_job_ticket(p_job text, p_ticket uuid) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  delete from zvedej_internal.tickets where id = p_ticket and job = p_job and expires_at > now();
  return found;
end $$;
revoke execute on function public.consume_job_ticket(text, uuid) from public, anon, authenticated;
grant execute on function public.consume_job_ticket(text, uuid) to service_role;

create or replace function public.challenge_videos_moderation_sync()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform zvedej_internal.dispatch('moderation-sync');
  return null;
exception when others then
  raise warning 'moderation-sync: %', sqlstate;
  return null;
end $$;
revoke execute on function public.challenge_videos_moderation_sync() from public, anon, authenticated;
select cron.schedule('zvedej-moderation-sync', '29 * * * *', $$select zvedej_internal.dispatch('moderation-sync')$$);

create or replace function public.send_push(p_user uuid, p_kind text, p_title jsonb, p_body jsonb, p_data jsonb)
returns void
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  msgs jsonb;
  n_web int;
  v_hidden jsonb := p_data -> 'hidden';
begin
  -- mobilní aplikace: Expo Push
  select jsonb_agg(jsonb_build_object(
           'to', t.token,
           'title', coalesce(p_title ->> t.lang, p_title ->> 'cs'),
           'body', case when t.hide_text and v_hidden is not null then coalesce(v_hidden ->> t.lang, v_hidden ->> 'cs')
                        else coalesce(p_body ->> t.lang, p_body ->> 'cs') end,
           'data', coalesce(p_data, '{}'::jsonb) - 'hidden',
           'sound', 'default',
           'channelId', 'social'))
    into msgs
    from public.push_tokens t
   where t.user_id = p_user and t.platform <> 'web'
     and case p_kind when 'coach' then t.notify_coach when 'message' then t.notify_messages else true end;
  if msgs is not null then
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := msgs,
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
    );
  end if;

  -- webová aplikace: fronta + Edge Function
  insert into public.web_push_outbox (endpoint, sub, payload)
  select t.token, t.web_sub, jsonb_build_object(
           'title', coalesce(p_title ->> t.lang, p_title ->> 'cs'),
           'body', case when t.hide_text and v_hidden is not null then coalesce(v_hidden ->> t.lang, v_hidden ->> 'cs')
                        else coalesce(p_body ->> t.lang, p_body ->> 'cs') end,
           'url', coalesce(p_data ->> 'url', '/'),
           'tag', p_kind)
    from public.push_tokens t
   where t.user_id = p_user and t.platform = 'web' and t.web_sub is not null
     and case p_kind when 'coach' then t.notify_coach when 'message' then t.notify_messages else true end;
  get diagnostics n_web = row_count;
  if n_web > 0 then
    perform zvedej_internal.dispatch('web-push');
  end if;
exception when others then
  -- selhání oznámení nikdy nezablokuje uložení zprávy nebo žádosti
  raise warning 'push: %', sqlstate;
end;
$$;
revoke execute on function public.send_push(uuid, text, jsonb, jsonb, jsonb) from public, anon, authenticated;
