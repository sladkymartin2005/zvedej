#!/usr/bin/env bash
# Hlídání databáze (scripts/hlidani.sql): v klidu hlásí jen „hotovo“, při potížích přesně to, co se děje.
# Spouští ho run.sh na zkušební databázi, ve které už proběhly ostatní testy.
set -euo pipefail
cd "$(dirname "$0")"
q() { psql -X -q -At -v ON_ERROR_STOP=1 -d "$1" "${@:2}"; }
expect() {
  local got; got="$(q "$DB" -f ../../scripts/hlidani.sql)"
  [ "$got" = "$2" ] || { printf 'CHYBA: %s\nčekáno:\n%s\nvyšlo:\n%s\n' "$1" "$2" "$got"; exit 1; }
}
DB="$1"

q "$DB" -c "delete from cron.job_run_details; delete from net._http_response; update public.content_reports set status = 'dismissed'" \
  -c "insert into cron.job_run_details (jobid, status, start_time) select jobid, 'succeeded', now() from cron.job limit 1"
expect 'v klidu je ticho' hotovo

q "$DB" -c "insert into cron.job_run_details (jobid, status, start_time) select jobid, 'failed', now() from cron.job where jobname = 'zvedej-purge-errors'" \
  -c "insert into net._http_response (status_code) values (500), (503)" \
  -c "update public.content_reports set status = 'open', created_at = now() - interval '2 days'"
expect 'potíže se ohlásí' "Naplánovaná úloha selhala: zvedej-purge-errors
Edge Function vrací chyby (Supabase → Edge Functions → Logs)
Ve Správě čeká nahlášení déle než den
hotovo"

q "$DB" -c "update cron.job_run_details set start_time = now() - interval '2 days'; delete from net._http_response; update public.content_reports set status = 'dismissed'"
expect 'zastavené úlohy se ohlásí' "Naplánované úlohy se nespouštějí
hotovo"
echo "hlídání databáze: v pořádku"
