#!/usr/bin/env bash
# Pravidelná záloha databáze (spouští ji .github/workflows/zaloha.yml):
#   stáhnout → zašifrovat → nahrát do soukromého bucketu R2 → stáhnout zpátky a zkusit obnovit → smazat staré.
# Repozitář i záznamy z GitHub Actions jsou veřejné. Skript proto nikdy nevypisuje data, počty řádků ani celé
# chybové hlášky databáze (můžou obsahovat hodnoty z tabulek).
#
#   zaloha.sh zaloha    celý postup
#   zaloha.sh obnova <soubor>   jen dešifruje a obnoví do prázdné databáze TEST_DATABASE_URL
set -euo pipefail
umask 077

KEEP_DAYS=29 # zásady ochrany údajů slibují, že záloha zmizí nejpozději do 30 dnů
ITER=600000
PREFIX=databaze/
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

fail() { echo "::error::$*"; exit 1; }
need() { for n in "$@"; do [ -n "${!n:-}" ] || fail "Chybí tajná hodnota $n (GitHub → Settings → Secrets and variables → Actions)"; done; }

s3() { aws s3api --endpoint-url "$R2_BACKUP_ENDPOINT" "$@" --bucket "$R2_BACKUP_BUCKET"; }

# dešifruje soubor $1 a obnoví ho do prázdné databáze TEST_DATABASE_URL; projde jen úplně bez chyby
obnova() {
  local dir="$WORK/obnova" q=(psql -X -q -v ON_ERROR_STOP=1 -d "$TEST_DATABASE_URL")
  mkdir -p "$dir"
  openssl enc -d -aes-256-cbc -pbkdf2 -iter "$ITER" -pass env:BACKUP_PASSPHRASE -in "$1" 2>/dev/null | tar -x -C "$dir" \
    || fail "Zálohu nejde dešifrovat nebo rozbalit"
  # role a rozšíření, které má Supabase a běžný PostgreSQL ne
  "${q[@]}" -f "$(dirname "$0")/prazdna-databaze.sql"
  # schéma public už v prázdné databázi je
  pg_restore -l "$dir/databaze.dump" | grep -vE ' SCHEMA - public ' > "$dir/seznam"
  if ! pg_restore --exit-on-error --no-owner -L "$dir/seznam" -d "$TEST_DATABASE_URL" "$dir/databaze.dump" 2> "$dir/chyby"; then
    grep -oE 'from TOC entry.*' "$dir/chyby" | head -5 || true
    fail "Zkušební obnova neprošla"
  fi
  [ "$("${q[@]}" -At -c 'select exists (select 1 from auth.users) and exists (select 1 from public.profiles)')" = t ] \
    || fail "Obnovená databáze je prázdná"
  # Nové zálohy musí obnovit pravidla i interní funkce, nikdy dočasná oprávnění.
  if grep -q ' SCHEMA - zvedej_internal ' "$dir/seznam"; then
    [ "$("${q[@]}" -At -c "select to_regprocedure('zvedej_internal.dispatch(text)') is not null and not exists(select 1 from zvedej_internal.tickets)")" = t ] \
      || fail "Kontrola interních úloh při obnově neprošla"
  fi
  grep -q 'cron.schedule' "$dir/cron.sql" || fail "V záloze chybí naplánované úlohy"
}

zaloha() {
  need SUPABASE_DB_PASSWORD BACKUP_PASSPHRASE R2_BACKUP_ACCESS_KEY_ID R2_BACKUP_SECRET_ACCESS_KEY
  [ "${#BACKUP_PASSPHRASE}" -ge 20 ] || fail "BACKUP_PASSPHRASE má mít aspoň 20 znaků"
  export AWS_ACCESS_KEY_ID="$R2_BACKUP_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$R2_BACKUP_SECRET_ACCESS_KEY"
  export AWS_DEFAULT_REGION=auto AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required

  # přímá adresa databáze je jen na IPv6, GitHub umí jen IPv4 → session pooler (projekt je na jednom z hostitelů)
  export PGPASSWORD="$SUPABASE_DB_PASSWORD" PGSSLMODE="${PGSSLMODE:-require}" PGCONNECT_TIMEOUT=20
  local host db=""
  for host in $DB_HOSTS; do
    if psql -X -At -h "$host" -p "${DB_PORT:-5432}" -U "$DB_USER" -d "$DB_NAME" -c 'select 1' >/dev/null 2>&1; then db="$host"; break; fi
  done
  [ -n "$db" ] || fail "K databázi se nejde připojit. Nejčastěji nesedí SUPABASE_DB_PASSWORD."
  local conn=(-h "$db" -p "${DB_PORT:-5432}" -U "$DB_USER" -d "$DB_NAME")

  mkdir "$WORK/data"
  pg_dump "${conn[@]}" -Fc --no-owner --schema=public --schema=auth --schema=storage \
    --schema=zvedej_internal --exclude-table-data=zvedej_internal.tickets \
    -f "$WORK/data/databaze.dump" 2> "$WORK/chyby" || fail "Stažení databáze selhalo"
  # naplánované úlohy jsou v systémovém schématu, které se nezálohuje
  psql -X -At "${conn[@]}" -v ON_ERROR_STOP=1 -o "$WORK/data/cron.sql" \
    -c "select format('select cron.schedule(%L, %L, %L);', jobname, schedule, command) from cron.job where jobname is not null" \
    2> "$WORK/chyby" || fail "Stažení naplánovaných úloh selhalo"

  local file; file="zvedej-$(date -u +%Y-%m-%d-%H%M%S).tar.enc"
  tar -c -C "$WORK/data" databaze.dump cron.sql \
    | openssl enc -aes-256-cbc -pbkdf2 -iter "$ITER" -salt -pass env:BACKUP_PASSPHRASE -out "$WORK/$file"
  rm -rf "$WORK/data"

  s3 put-object --key "$PREFIX$file" --body "$WORK/$file" >/dev/null || fail "Nahrání do R2 selhalo"
  s3 get-object --key "$PREFIX$file" "$WORK/zpet" >/dev/null || fail "Zálohu nejde z R2 stáhnout zpátky"
  cmp -s "$WORK/$file" "$WORK/zpet" || fail "Záloha v R2 se liší od nahrané"
  # zkušební databáze je místní, bez SSL a s vlastním heslem
  unset PGPASSWORD PGSSLMODE
  obnova "$WORK/zpet"
  echo "Záloha $file je uložená a zkušební obnova prošla."

  # úklid až po ověřené nové záloze; maže jen soubory, které vytvořil tenhle skript
  local limit key; limit="$(date -u -d "$KEEP_DAYS days ago" +%Y-%m-%d)"
  s3 list-objects-v2 --prefix "${PREFIX}zvedej-" --query 'Contents[].[Key]' --output text > "$WORK/seznam"
  while read -r key; do
    [[ "$key" =~ ^${PREFIX}zvedej-([0-9]{4}-[0-9]{2}-[0-9]{2})-[0-9]{6}\.tar\.enc$ ]] || continue
    if [[ "${BASH_REMATCH[1]}" < "$limit" ]]; then
      s3 delete-object --key "$key" >/dev/null
      echo "Smazaná stará záloha ${key#"$PREFIX"}"
    fi
  done < "$WORK/seznam"
}

case "${1:-}" in
  zaloha) need TEST_DATABASE_URL; zaloha ;;
  obnova) need TEST_DATABASE_URL BACKUP_PASSPHRASE; obnova "${2:?chybí soubor se zálohou}"; echo "Obnova prošla." ;;
  *) echo "Použití: $0 zaloha | obnova <soubor>"; exit 2 ;;
esac
