-- Hlášení chyb z aplikace a přehled provozu pro správce.
\o /dev/null
select t.logout();
select t.user('chybar', '1990-01-01'), t.user('host_chybar', null, true), t.user('spravce_provozu', '1980-01-01');
update public.profiles set is_admin = true where id = t.id('spravce_provozu');

select t.visitor();
select t.denied('nepřihlášený chybu nepošle', $$select public.report_error('x', 'y', '/', 'web')$$);
select t.login('chybar');
select t.allowed('přihlášený pošle chybu', $$select public.report_error(
  'TypeError: x is undefined', repeat('radek ', 1000), '/user/3f0c2f0e-1111-4222-8333-444455556666?a=tajne', 'web 1.0.0')$$);
select t.allowed('stejnou chybu může poslat znovu', $$select public.report_error('TypeError: x is undefined', 'z', '/log/wlmy1zdjea2arc02nfyc', 'web 1.0.0')$$);
select t.denied('prázdná chyba neprojde', $$select public.report_error('  ', 'z', '/', 'web')$$, 'EMPTY');
select t.denied('hlášení chyb si běžný uživatel nepřečte', $$select 1 from public.error_reports$$);
select t.denied('přehled provozu běžný uživatel neuvidí', $$select public.admin_overview()$$, 'FORBIDDEN');
select t.login('host_chybar');
select t.allowed('chybu pošle i host', $$select public.report_error('RangeError: host', 'z', '/', 'web 1.0.0')$$);
select t.logout();
select t.eq('u chyby není uložené, kdo ji poslal',
  $$select count(*)::text from information_schema.columns where table_schema = 'public' and table_name = 'error_reports' and column_name ~ 'user|email|ip'$$, '0');
select t.eq('čas chyby je jen den, aby ho nešlo spojit s počítadlem proti zneužití',
  $$select bool_and(created_at = date_trunc('day', created_at))::text from public.error_reports$$, 'true');
select t.eq('dlouhý výpis se zkrátí', $$select max(length(stack))::text from public.error_reports$$, '2000');
select t.eq('z adresy obrazovky zmizí identifikátory i parametry',
  $$select string_agg(screen, ' ' order by id) from public.error_reports where message like 'TypeError%'$$, '/user/… /log/…');

select t.login('chybar');
do $$ begin
  for i in 1..30 loop
    begin perform public.report_error('zahlcení ' || i, 'z', '/', 'web'); exception when others then null; end;
  end loop;
end $$;
select t.denied('jeden člověk nemůže hlášeními zahltit databázi', $$select public.report_error('další', 'z', '/', 'web')$$, 'RATE_LIMIT');

select t.login('spravce_provozu');
select t.eq('správce vidí počty účtů a hostů zvlášť',
  $$select ((o ->> 'accounts')::int > 1 and (o ->> 'guests')::int >= 1)::text from public.admin_overview() o$$, 'true');
select t.eq('stejné chyby jsou v přehledu jednou s počtem',
  $$select e ->> 'count' from public.admin_overview() o, jsonb_array_elements(o -> 'errors') e where e ->> 'message' = 'TypeError: x is undefined'$$, '2');
select t.eq('přehled neobsahuje jména, e-maily ani id',
  $$select (public.admin_overview()::text ~* 'testovac|example\.test|[0-9a-f]{8}-[0-9a-f]{4}-')::text$$, 'false');
select t.logout();
insert into cron.job (jobname, schedule, command) values ('zkouska', '* * * * *', 'select 1');
insert into cron.job_run_details (jobid, status, start_time, end_time)
  select jobid, 'failed', now(), now() from cron.job where jobname = 'zkouska';
select t.login('spravce_provozu');
select t.eq('nepovedená naplánovaná úloha je v přehledu vidět', $$select o ->> 'failedJobs' from public.admin_overview() o$$, '["zkouska"]');
select t.logout();
insert into public.error_reports (message, created_at) values ('stará', now() - interval '31 days');
select public.purge_error_reports();
select t.eq('hlášení chyb se po 30 dnech smažou', $$select count(*)::text from public.error_reports where message = 'stará'$$, '0');
select t.eq('mazání starých hlášení je naplánované', $$select count(*)::text from cron.job where jobname = 'zvedej-purge-errors'$$, '1');
