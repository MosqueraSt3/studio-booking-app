#!/bin/bash
# Daily encrypted backup of the studio database to iCloud Drive (#36). launchd runs it every hour; it does nothing
# when today's copy already exists, so a Mac that was off or asleep catches up as soon as it can.
#
#   backup.sh          make today's copy if it is missing
#   backup.sh --force  make it again
#
# Only the public key is here: this computer can write copies but not open them. See docs/backups.md.
set -uo pipefail
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
umask 077

here="$(cd "$(dirname "$0")" && pwd)"
key="${BACKUP_KEY:-$here/public-key.txt}"
dest="${BACKUP_DEST:-$HOME/Library/Mobile Documents/com~apple~CloudDocs/NV Studio - copias cifradas}"
# user@server of the published app, written by install.sh. Without it, the database on this Mac.
server="${BACKUP_SERVER:-$(cat "$here/server.txt" 2>/dev/null)}"
container="${BACKUP_CONTAINER:-$([ -n "$server" ] && echo nvstudio-postgres-1 || echo lashes_postgres)}"
database="${BACKUP_DATABASE:-lashes_studio}"
keep_daily=30
keep_monthly=12

today="$(date +%F)"
alerted="$here/last-alert"
last_ok="$here/last-ok"
work=""
trap '[ -z "$work" ] || rm -rf "$work"' EXIT

say() { echo "$(date '+%F %T') $*"; }

# One alert a day at most
alert() {
  say "ALERT: $1"
  [ "$(cat "$alerted" 2>/dev/null)" = "$today" ] && return
  echo "$today" >"$alerted"
  osascript -e 'on run argv' -e 'display notification (item 1 of argv) with title "Copias del estudio" sound name "Basso"' \
    -e 'end run' "$1" >/dev/null 2>&1
}

fail() {
  alert "La copia de hoy falló: $1"
  exit 1
}

# Runs a command in the database container, here or on the server. The key's passphrase comes from the Mac keychain.
in_db() {
  if [ -n "$server" ]; then
    ssh -i "$HOME/.ssh/nvstudio" -o IdentitiesOnly=yes -o UseKeychain=yes -o BatchMode=yes -o ConnectTimeout=20 \
      -o ServerAliveInterval=10 -o ServerAliveCountMax=3 "$server" docker exec -i "$container" "$@"
  else
    docker exec -i "$container" "$@"
  fi
}

# Keeps the newest $2 files of a folder. The names are dates, so alphabetical order is age order.
prune() {
  ls -1 "$1" | grep -E '^studio-[0-9-]+\.dump\.age$' | sort -r | tail -n "+$(($2 + 1))" | while read -r old; do
    rm -f "$1/$old"
    say "removed $old"
  done
}

copy="$dest/diarias/studio-$today.dump.age"
[ "${1:-}" != "--force" ] && [ -s "$copy" ] && exit 0

# No internet for a while is normal: it retries every hour and only alerts after two days without a copy
if ! in_db pg_isready -q -U postgres </dev/null; then
  say "database not reachable, will retry"
  if [ -f "$last_ok" ] && [ -n "$(find "$last_ok" -mtime +1)" ]; then
    alert "Hace más de 2 días que no se hace la copia: no se puede llegar a la base de datos."
  fi
  # Asked for by hand (before publishing): whoever called must not go on without a copy
  [ "${1:-}" = "--force" ] && exit 1
  exit 0
fi

[ -s "$key" ] || fail "no está la clave pública"
mkdir -p "$dest/diarias" "$dest/mensuales" || fail "no se puede escribir en iCloud Drive"
work="$(mktemp -d)" || fail "no hay espacio temporal"

# The connection can drop halfway: three tries before giving up
for try in 1 2 3; do
  in_db pg_dump -U postgres -Fc "$database" </dev/null >"$work/db.dump" && break
  [ "$try" -lt 3 ] || fail "no se pudo leer la base"
done
# An unreadable or empty dump must not replace good copies
for try in 1 2 3; do
  in_db pg_restore -f - --data-only -t bookings <"$work/db.dump" >"$work/bookings.sql" && break
  [ "$try" -lt 3 ] || fail "la copia salió dañada"
done
rows="$(awk '/^\\\./{on=0} on{n++} /^COPY /{on=1} END{print n+0}' "$work/bookings.sql")"
[ "$rows" -gt 0 ] || fail "la copia salió sin citas"

age -R "$key" -o "$work/db.age" "$work/db.dump" || fail "no se pudo cifrar"
# Written under another name first, so a half-written copy never looks finished
cp "$work/db.age" "$copy.partial" && mv -f "$copy.partial" "$copy" || fail "no se pudo guardar en iCloud Drive"

monthly="$dest/mensuales/studio-${today%-*}.dump.age"
[ -s "$monthly" ] || cp "$work/db.age" "$monthly" || fail "no se pudo guardar la copia del mes"

prune "$dest/diarias" "$keep_daily"
prune "$dest/mensuales" "$keep_monthly"
touch "$last_ok"
say "ok: $rows bookings, $(wc -c <"$copy" | tr -d ' ') bytes"
