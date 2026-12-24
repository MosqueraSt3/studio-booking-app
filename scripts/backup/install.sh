#!/bin/bash
# Installs the daily backup on this Mac: scripts/backup/install.sh path/to/public-key.txt [user@server]
# With a server it copies the published app; without one, the database on this Mac.
# It is copied outside the repository because macOS does not let background tasks read ~/Documents.
# Run it again after changing backup.sh.
set -euo pipefail

key="${1:?Usage: scripts/backup/install.sh path/to/public-key.txt [user@server]}"
grep -q '^age1' "$key" || { echo "That is not an age public key (age1…)" >&2; exit 1; }
if grep -q 'AGE-SECRET-KEY' "$key"; then
  echo "That file has the secret key: it must not stay on this computer" >&2
  exit 1
fi

app="$HOME/Library/Application Support/nvstudio-backup"
label="com.nvstudio.backup"
plist="$HOME/Library/LaunchAgents/$label.plist"

mkdir -p "$app" "$HOME/Library/LaunchAgents"
install -m 700 "$(dirname "$0")/backup.sh" "$app/backup.sh"
install -m 600 "$key" "$app/public-key.txt"
echo "${2:-}" >"$app/server.txt"
[ -f "$app/last-ok" ] || touch "$app/last-ok"

cat >"$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$app/backup.sh</string></array>
  <key>RunAtLoad</key><true/>
  <key>StartInterval</key><integer>3600</integer>
  <key>StandardOutPath</key><string>$app/backup.log</string>
  <key>StandardErrorPath</key><string>$app/backup.log</string>
</dict>
</plist>
PLIST

launchctl bootout "gui/$(id -u)/$label" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$plist"
echo "Installed. Log: $app/backup.log"
