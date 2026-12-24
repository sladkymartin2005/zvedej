-- Hlášení chyb z aplikace (jen když na něj člověk sám klepne) a přehled provozu ve Správě.
-- U chyby se neukládá, kdo ji poslal. Přehled ukazuje jen součty, žádná jména.
-- Návrat: funkce a tabulku error_reports lze smazat, nic jiného na nich nezávisí.

create table public.error_reports (
  id         bigint generated always as identity primary key,
  -- jen den: přesný čas by šel spojit s počítadlem proti zneužití (rate_events), kde je dva dny i účet
  created_at timestamptz not null default date_trunc('day', now()),
  message    text not null check (length(message) <= 300),
  stack      text check (length(stack) <= 2000),
  screen     text check (length(screen) <= 100),
  app        text check (length(app) <= 60)
);
create index error_reports_created on public.error_reports (created_at);
alter table public.error_reports enable row level security;
-- bez pravidel: zapisuje jen report_error, čte jen admin_overview
revoke all on public.error_reports from public, anon, authenticated;

create function public.report_error(p_message text, p_stack text, p_screen text, p_app text) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if btrim(coalesce(p_message, '')) = '' then
    raise exception 'EMPTY';
  end if;
  perform public.rate_limit('error_report', 20, interval '1 day');
  insert into public.error_reports (message, stack, screen, app)
  values (
    left(btrim(p_message), 300),
    left(p_stack, 2000),
    -- jen která obrazovka to byla: bez parametrů a bez čísel uživatelů a tréninků
    left(regexp_replace(split_part(split_part(coalesce(p_screen, ''), '?', 1), '#', 1), '/[^/]*[0-9][^/]*', '/…', 'g'), 100),
    left(p_app, 60)
  );
end $$;
revoke execute on function public.report_error(text, text, text, text) from public, anon;
grant execute on function public.report_error(text, text, text, text) to authenticated;

create function public.purge_error_reports() returns void
language sql security definer set search_path = public
as $$ delete from public.error_reports where created_at < now() - interval '30 days' $$;
revoke execute on function public.purge_error_reports() from public, anon, authenticated;
select cron.schedule('zvedej-purge-errors', '47 3 * * *', $$ select public.purge_error_reports() $$);

create function public.admin_overview() returns jsonb
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  return jsonb_build_object(
    'accounts', (select count(*) from auth.users where not is_anonymous),
    'guests', (select count(*) from auth.users where is_anonymous),
    'newAccounts7', (select count(*) from auth.users where not is_anonymous and created_at > now() - interval '7 days'),
    'active7', (select count(*) from public.presence where last_seen_at > now() - interval '7 days'),
    'active30', (select count(*) from public.presence where last_seen_at > now() - interval '30 days'),
    'videos30', (select count(*) from public.challenge_videos where created_at > now() - interval '30 days'),
    'openReports', (select count(*) from public.content_reports where status = 'open'),
    'dbMb', (select ceil(pg_database_size(current_database()) / 1048576.0)::int),
    'failedJobs', (
      select coalesce(jsonb_agg(distinct j.jobname), '[]')
        from cron.job_run_details r join cron.job j using (jobid)
       where r.status = 'failed' and r.start_time > now() - interval '1 day'
    ),
    'errors', (
      select coalesce(jsonb_agg(to_jsonb(e) order by e.last desc), '[]') from (
        select message, count(*) as count, max(created_at) as last,
               (array_agg(screen order by created_at desc))[1] as screen,
               (array_agg(app order by created_at desc))[1] as app,
               (array_agg(stack order by created_at desc))[1] as stack
          from public.error_reports group by message order by max(created_at) desc limit 20
      ) e
    )
  );
end $$;
revoke execute on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;
