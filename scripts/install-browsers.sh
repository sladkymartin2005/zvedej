#!/usr/bin/env bash
# Instalace prohlížečů pro zkoušky na GitHubu: bash scripts/install-browsers.sh chromium webkit
# Sklad balíčků, ze kterého stroje GitHubu berou (azure.archive.ubuntu.com), občas posílá jen desítky kB/s
# a instalace pak místo půl minuty trvá přes čtvrt hodiny. Po limitu se proto zkusí znovu z hlavního skladu Ubuntu.
set -u
LIMIT="${INSTALL_LIMIT:-120}"
MIRRORS="${APT_MIRRORS:-/etc/apt/apt-mirrors.txt}"

timeout "$LIMIT" npx playwright install --with-deps "$@" && exit 0

echo "::warning::Instalace prohlížečů se nepovedla do $LIMIT s, zkouší se znovu z jiného skladu balíčků."
# apt běží pod rootem, timeout ho sám neukončí a držel by zámek
sudo pkill -x apt-get || true
for _ in $(seq 20); do pgrep -x apt-get >/dev/null || break; sleep 1; done
sudo dpkg --configure -a
if [ -f "$MIRRORS" ]; then sudo sed -i '/azure\.archive\.ubuntu\.com/d' "$MIRRORS"; cat "$MIRRORS"; fi
exec npx playwright install --with-deps "$@"
