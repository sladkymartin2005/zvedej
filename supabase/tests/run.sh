#!/usr/bin/env bash
# Testy databáze: všechny migrace na prázdnou databázi + kontrola oprávnění s vymyšlenými účty.
# Potřebuje jen běžný PostgreSQL 16+ (ne Supabase, ne Docker). Nikdy nespouštět proti produkci:
# skript databázi ZVEDEJ_TEST_DB smaže a vytvoří znovu.
#
#   PGHOST=/tmp PGUSER=postgres supabase/tests/run.sh            # všechny testy
#   … supabase/tests/run.sh 20261223200000_friend_meets.sql      # migrace jen po tento soubor
set -euo pipefail
cd "$(dirname "$0")"
DB="${ZVEDEJ_TEST_DB:-zvedej_test}"
UNTIL="${1:-}"
# Nepřijímat připojovací řetězec ani název skutečné databáze jako název testu.
[[ "$DB" =~ ^zvedej_test(_[a-z0-9_]+)?$ && ${#DB} -le 63 ]] || { echo "Neplatná testovací databáze"; exit 1; }
[[ -z "${PGSERVICE:-}${PGHOSTADDR:-}" ]] || { echo "Pro test nastav jen místní PGHOST"; exit 1; }
case "${PGHOST:-/tmp}" in
  *,*) echo 'Jen jedno místní připojení'; exit 1 ;;
  /*|localhost|127.0.0.1) ;;
  *) echo "Odmítám běžet mimo místní počítač (PGHOST=$PGHOST)"; exit 1 ;;
esac
run() { PGOPTIONS="-c client_min_messages=warning" psql -X -q -v ON_ERROR_STOP=1 -d "$DB" "$@"; }

psql -X -q -d postgres -c "drop database if exists $DB" -c "create database $DB"
run -f stub.sql
for f in ../migrations/*.sql; do
  # rozšíření, která běžný PostgreSQL nemá, nahrazuje stub.sql
  sed -E 's/^create extension if not exists (pg_cron|pg_net).*$/-- &/' "$f" | run -f - >/dev/null
  if [ "$(basename "$f")" = "$UNTIL" ]; then break; fi
done
echo "migrace: v pořádku"
if [ -z "$UNTIL" ]; then
  run -f ../security/media_jobs.sql >/dev/null
  run -f ../security/private_visibility.sql >/dev/null
  for t in *.test.sql; do run -f "$t"; done
  ./hlidani.test.sh "$DB"
fi
