#!/usr/bin/env bash
# Hlídá, že Zvedej běží. Spouští ho .github/workflows/hlidani.yml několikrát denně a po každém nasazení webu.
# Když něco nesedí, úloha skončí chybou a GitHub pošle e-mail. Záznamy jsou veřejné, proto se nevypisují žádná data ani počty.
#
#   hlidani.sh web [verze]   web se otevře (a běží na něm čekaná verze)
#   hlidani.sh server        přihlašovací server Supabase odpovídá
#   hlidani.sh databaze      naplánované úlohy, velikost databáze, nevyřízená nahlášení
#   hlidani.sh zaloha        poslední povedená záloha není starší než 26 hodin
set -uo pipefail

PROBLEMS=0
problem() { echo "::error::$*"; PROBLEMS=1; }
get() { curl -fsSL --compressed --retry 3 --retry-delay 5 --retry-all-errors --max-time 30 "$@"; }

web() {
  local base="${WEB_URL%/}/" want="${1:-}" html entry
  if [ -n "$want" ]; then
    # GitHub Pages zveřejní novou verzi obvykle do dvou minut
    local i found=''
    for i in $(seq 1 "${WAIT_TRIES:-40}"); do
      if curl -fsS --compressed --max-time 20 "${base}sw.js?t=$i" 2>/dev/null | grep -qF "'$want'"; then found=1; break; fi
      sleep "${WAIT_SECONDS:-10}"
    done
    [ -n "$found" ] || { problem "Na webu se neobjevila nová verze ($want)"; return; }
  fi
  html="$(get "$base")" || { problem "Web se neotevřel"; return; }
  entry="$(grep -oE '/_expo/static/js/web/entry-[a-z0-9]+\.js' <<<"$html" | head -1)"
  [ -n "$entry" ] || { problem "Web se otevřel, ale chybí v něm aplikace"; return; }
  get -o /dev/null "${base%/}$entry" || problem "Na webu chybí soubor aplikace"
  get -o /dev/null "${base}legal/privacy/" || problem "Nejde otevřít Ochrana osobních údajů"
}

server() {
  get -o /dev/null -H "apikey: $SUPABASE_ANON_KEY" "${SUPABASE_URL%/}/auth/v1/health" ||
    problem "Supabase neodpovídá. Projekt je možná uspaný nebo má výpadek (status.supabase.com)"
}

databaze() {
  export PGPASSWORD="$SUPABASE_DB_PASSWORD" PGSSLMODE="${PGSSLMODE:-require}" PGCONNECT_TIMEOUT=20
  local host out='' line
  for host in $DB_HOSTS; do
    # jen čtení; výsledkem jsou věty, které se můžou ukázat veřejně
    out="$(psql -X -q -At -v ON_ERROR_STOP=1 -h "$host" -p "${DB_PORT:-5432}" -U "$DB_USER" -d "$DB_NAME" \
      -f "$(dirname "$0")/hlidani.sql" 2>/dev/null)" && break
    out=''
  done
  grep -qx 'hotovo' <<<"$out" || { problem "Databázi se nepovedlo zkontrolovat"; return; }
  while read -r line; do [ "$line" = hotovo ] || problem "$line"; done <<<"$out"
}

zaloha() {
  local last age
  last="$(gh api "repos/$GITHUB_REPOSITORY/actions/workflows/zaloha.yml/runs?status=success&per_page=1" --jq '.workflow_runs[0].updated_at // empty')" ||
    { problem "Nepovedlo se zjistit stav záloh"; return; }
  [ -n "$last" ] || { problem "Žádná záloha se zatím nepovedla"; return; }
  age=$((($(date -u +%s) - $(date -u -d "$last" +%s)) / 3600))
  [ "$age" -le 26 ] || problem "Poslední povedená záloha je stará $age hodin. Spusť ji ručně: Actions → Záloha databáze → Run workflow"
}

case "${1:-}" in
  web) web "${2:-}" ;;
  server | databaze | zaloha) "$1" ;;
  *) echo "Použití: $0 web [verze] | server | databaze | zaloha"; exit 2 ;;
esac
[ "$PROBLEMS" = 0 ] && echo "V pořádku."
exit "$PROBLEMS"
