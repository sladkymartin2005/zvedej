-- Kontroly pro hlidani.sh. Každý řádek výsledku je jeden problém, poslední řádek „hotovo“ potvrdí, že kontrola doběhla.
begin transaction read only;
set local statement_timeout = '20s';

select 'Naplánovaná úloha selhala: ' || string_agg(distinct j.jobname, ', ')
  from cron.job_run_details r join cron.job j using (jobid)
 where r.status = 'failed' and r.start_time > now() - interval '1 day'
having count(*) > 0;

-- úloha zvedej-finalize-month běží každou hodinu
select 'Naplánované úlohy se nespouštějí'
 where not exists (select 1 from cron.job_run_details where start_time > now() - interval '3 hours');

-- úloha volá Edge Function přes síť, samotná úloha proto vypadá povedeně, i když funkce spadne
select 'Edge Function vrací chyby (Supabase → Edge Functions → Logs)'
  from net._http_response where created > now() - interval '6 hours' and (status_code >= 500 or error_msg is not null)
having count(*) > 1;

select 'Databáze se blíží limitu 500 MB' where pg_database_size(current_database()) > 400 * 1048576::bigint;

select 'Ve Správě čeká nahlášení déle než den'
 where exists (select 1 from public.content_reports where status = 'open' and created_at < now() - interval '1 day');

select 'hotovo';
rollback;
