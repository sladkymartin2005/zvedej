-- Drobnosti po auditu: opakované odeslání zprávy, skrytí textu v oznámení, soukromý signál „píše“,
-- heslo před smazáním účtu a kontrola obsahu nahraných videí.
--
-- POŘADÍ NASAZENÍ: nejdřív tahle migrace, pak funkce r2-video a nakonec aplikace. Starší aplikace s novou databází
-- funguje dál, jen nejde nahrát video a smazat účet, dokud se sama neaktualizuje. Data se nemění ani nemažou.

-- ===================================================================== zprávy
-- Označení zprávy vzniká v telefonu. Když se odpověď serveru ztratí a zpráva se posílá znovu, primární klíč ji nepustí dvakrát.
grant insert (id) on public.messages to authenticated;

-- ===================================================================== oznámení bez textu zprávy
alter table public.push_tokens add column if not exists hide_text boolean not null default false;

-- Text zprávy se u zařízení, které ho nechce, nahradí obecnou větou z p_data -> 'hidden' ({cs, sk, en}).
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
    perform net.http_post(
      url := 'https://garpwfoocaolslxargee.supabase.co/functions/v1/web-push',
      body := '{}'::jsonb,
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  end if;
exception when others then
  -- selhání oznámení nikdy nezablokuje uložení zprávy nebo žádosti
  raise warning 'push: %', sqlerrm;
end;
$$;

create or replace function public.notify_message() returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  sender text := coalesce(public.display_name(new.sender_id), 'Zvedej');
  snippet text := left(new.body, 140);
begin
  perform public.send_push(new.recipient_id, 'message',
    jsonb_build_object('cs', sender, 'sk', sender, 'en', sender),
    jsonb_build_object('cs', snippet, 'sk', snippet, 'en', snippet),
    jsonb_build_object('url', '/chat/' || new.sender_id,
      'hidden', jsonb_build_object('cs', 'Nová zpráva', 'sk', 'Nová správa', 'en', 'New message')));
  return new;
end;
$$;

-- Registrace zařízení i s volbou „text neukazovat“. Původní podoby zůstávají pro aplikace, které se ještě neaktualizovaly.
create or replace function public.register_push_token(
  p_token text, p_platform text, p_lang text, p_coach boolean, p_messages boolean, p_hide_text boolean
) returns void
language plpgsql security definer
set search_path = public
as $$
begin
  perform public.register_push_token(p_token, p_platform, p_lang, p_coach, p_messages);
  update public.push_tokens set hide_text = coalesce(p_hide_text, false) where token = p_token and user_id = auth.uid();
end $$;
revoke execute on function public.register_push_token(text, text, text, boolean, boolean, boolean) from public, anon;
grant execute on function public.register_push_token(text, text, text, boolean, boolean, boolean) to authenticated;

create or replace function public.register_web_push(p_sub jsonb, p_lang text, p_coach boolean, p_messages boolean, p_hide_text boolean)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  perform public.register_web_push(p_sub, p_lang, p_coach, p_messages);
  update public.push_tokens set hide_text = coalesce(p_hide_text, false)
   where token = p_sub ->> 'endpoint' and user_id = auth.uid();
end $$;
revoke execute on function public.register_web_push(jsonb, text, boolean, boolean, boolean) from public, anon;
grant execute on function public.register_web_push(jsonb, text, boolean, boolean, boolean) to authenticated;

-- ===================================================================== „píše…“ jen pro ty dva
-- Soukromý živý kanál 'typing:<id>:<id>'. Realtime podle těchto pravidel pustí jen účastníky konverzace.
-- Kanál zprávy nenese, jen že druhý píše nebo že je nová zpráva.
create policy "typing: only the two people hear it" on realtime.messages for select to authenticated
  using (
    extension = 'broadcast'
    and split_part((select realtime.topic()), ':', 1) = 'typing'
    and (select auth.uid())::text in (split_part((select realtime.topic()), ':', 2), split_part((select realtime.topic()), ':', 3))
  );
create policy "typing: only the two people send it" on realtime.messages for insert to authenticated
  with check (
    extension = 'broadcast'
    and split_part((select realtime.topic()), ':', 1) = 'typing'
    and (select auth.uid())::text in (split_part((select realtime.topic()), ':', 2), split_part((select realtime.topic()), ':', 3))
  );

-- ===================================================================== smazání účtu
-- Kdo má heslo, musel ho zadat v posledních 10 minutách (čas přihlášení je v podepsaném tokenu, obnovení tokenu ho nemění).
-- Odemčený telefon v cizí ruce tak na smazání účtu nestačí. Host heslo nemá, u něj stačí potvrzení.
create or replace function public.delete_my_account()
returns void language plpgsql security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) and not exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) a
     where a ->> 'method' = 'password' and (a ->> 'timestamp')::bigint > extract(epoch from now()) - 600
  ) then
    raise exception 'REAUTH_REQUIRED';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ===================================================================== obsah nahraných videí
-- Funkce r2-video po nahrání přečte začátek souboru a sem zapíše, že je to opravdu video (nebo náhled).
-- Video bez tohoto zápisu databáze nepřijme. Zápis se vložením videa spotřebuje.
create table public.checked_uploads (
  ref text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index checked_uploads_user on public.checked_uploads (user_id);
alter table public.checked_uploads enable row level security;
revoke all on public.checked_uploads from public, anon, authenticated;
grant select, insert, update, delete on public.checked_uploads to service_role;

create function public.use_checked_upload(p_ref text) returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  delete from public.checked_uploads where ref = p_ref;
  return found;
end $$;
revoke execute on function public.use_checked_upload(text) from public, anon, authenticated;

create function public.challenge_videos_checked() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.video_url like 'r2:%' and not public.use_checked_upload(new.video_url) then
    raise exception 'UPLOAD_NOT_CHECKED';
  end if;
  -- vadný náhled video nezastaví, jen se nepoužije
  if new.thumbnail_url like 'r2:%' and not public.use_checked_upload(new.thumbnail_url) then
    new.thumbnail_url := null;
  end if;
  return new;
end $$;
revoke execute on function public.challenge_videos_checked() from public, anon, authenticated;
-- triggery běží podle abecedy, tenhle až po challenge_videos_before_insert, který odkazy sjednotí
create trigger challenge_videos_checked before insert on public.challenge_videos
  for each row execute function public.challenge_videos_checked();

create function public.training_videos_checked() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.in_r2 and not public.use_checked_upload('r2:training/' || new.storage_path) then
    raise exception 'UPLOAD_NOT_CHECKED';
  end if;
  return new;
end $$;
revoke execute on function public.training_videos_checked() from public, anon, authenticated;
create trigger training_videos_checked before insert on public.training_videos
  for each row execute function public.training_videos_checked();
