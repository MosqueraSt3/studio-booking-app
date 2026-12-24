#!/usr/bin/env bash
# Publishes main: GitHub builds the images and loads them onto the server (the server is too small to build, and the
# studio's internet too slow to send them); then this computer backs up and starts them. Run from the repository root:
#
#   deploy/publish.sh user@server          main, as it is on GitHub
#   deploy/publish.sh user@server --mac    the current checkout, built and sent from this computer (~500 MB upload)
#
# The server needs Docker and ~/nvstudio/deploy/.env (see docs/deploy.md). Its secrets never leave it.
set -euo pipefail

server="${1:?Usage: deploy/publish.sh user@server [--mac]}"
build_on="${2:-github}"
cd "$(dirname "$0")/.."

# Gives up after 30 seconds without an answer: a dropped connection must fail, not hang
remote() { ssh -o ConnectTimeout=20 -o ServerAliveInterval=10 -o ServerAliveCountMax=3 "$server" "$@"; }

if [ -n "$(git status --porcelain)" ]; then
  echo "There are uncommitted changes: commit them first, so what is published is always in Git." >&2
  exit 1
fi

# The public addresses are baked into the web pages at build time
settings="$(remote "grep -E '^(APP_DOMAIN|API_DOMAIN|NEXT_PUBLIC_GOOGLE_REVIEW_URL)=' nvstudio/deploy/.env")"
while IFS='=' read -r key value; do export "$key=$value"; done <<<"$settings"

# `gh` answers, retrying while the connection drops: a short outage must not stop a run that is going well on GitHub
gh_retry() { for _ in $(seq 20); do "$@" 2>/dev/null && return 0; sleep 15; done; return 1; }

if [ "$build_on" = --mac ]; then
  export DOCKER_DEFAULT_PLATFORM="${SERVER_PLATFORM:-linux/amd64}"
  # Required by the compose file but not used to build
  export POSTGRES_PASSWORD=unused JWT_SECRET=unused

  echo "→ Building for https://$APP_DOMAIN"
  docker compose -f docker-compose.prod.yml build

  echo "→ Sending to $server (a few minutes)"
  docker save nvstudio-migrate nvstudio-api nvstudio-web | gzip | remote 'gunzip | docker load'
else
  git fetch -q origin main
  if [ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ]; then
    echo "GitHub publishes main as it is there: switch to main and pull first (or use --mac)." >&2
    exit 1
  fi
  sha="$(git rev-parse HEAD)"
  since="$(date -u -v-2M +%Y-%m-%dT%H:%M:%SZ)"

  echo "→ GitHub builds for https://$APP_DOMAIN and loads the images on $server (about 5 minutes)"
  gh workflow run send-images.yml --ref main -f app_domain="$APP_DOMAIN" -f api_domain="$API_DOMAIN" \
    -f google_review_url="${NEXT_PUBLIC_GOOGLE_REVIEW_URL:-}"
  run=""
  for _ in $(seq 30); do
    sleep 5
    run="$(gh run list --workflow send-images.yml --event workflow_dispatch --limit 5 --json databaseId,headSha,createdAt \
      --jq "map(select(.headSha == \"$sha\" and .createdAt >= \"$since\"))[0].databaseId // empty" 2>/dev/null || true)"
    [ -z "$run" ] || break
  done
  [ -n "$run" ] || { echo "✗ GitHub did not start sending the images. Nothing was published." >&2; exit 1; }

  status=""
  for _ in $(seq 160); do
    status="$(gh_retry gh run view "$run" --json status,conclusion --jq '.status + " " + .conclusion' || true)"
    case "$status" in completed*) break ;; esac
    sleep 15
  done
  if [ "$status" != "completed success" ]; then
    echo "✗ GitHub could not build or send the images (${status:-no answer}). Nothing was published." >&2
    echo "  See why: gh run view $run --log-failed" >&2
    exit 1
  fi
fi

tar -cf - docker-compose.prod.yml deploy/Caddyfile deploy/receive-images.sh | remote 'tar -xf - -C nvstudio'

# Last step before touching the running app, so the copy is as fresh as possible. No copy, no publishing
echo "→ Backing up"
backup="${BACKUP_SCRIPT:-$HOME/Library/Application Support/nvstudio-backup/backup.sh}"
for try in 1 2 3 4; do
  "$backup" --force && break
  [ "$try" -lt 4 ] || { echo "✗ No backup, so nothing was published. Try again later." >&2; exit 1; }
  sleep 10
done

# It runs on the server by itself and leaves its exit code in a file, so losing the connection cannot stop it halfway.
# Asking again with the same id never starts it twice
echo "→ Starting"
id="$(git rev-parse --short HEAD)-$(date +%s)"
start="cd nvstudio && mkdir deploy/start-$id 2>/dev/null && (nohup sh -c '
  docker compose -f docker-compose.prod.yml --env-file deploy/.env up -d --no-build --wait --remove-orphans api web caddy
  echo \$? > deploy/start-$id/exit' > deploy/start-$id/log 2>&1 < /dev/null &); test -d deploy/start-$id"
for try in 1 2 3 4 5; do
  remote "$start" && break
  [ "$try" -lt 5 ] || { echo "✗ No connection to the server. Check that the app works and try again." >&2; exit 1; }
  sleep 5
done
code=""
for _ in $(seq 60); do
  sleep 5
  code="$(remote "cat nvstudio/deploy/start-$id/exit 2>/dev/null" || true)"
  [ -z "$code" ] || break
done
if [ "$code" != 0 ]; then
  echo "✗ The new version did not start (${code:-no answer}). Last lines:" >&2
  remote "tail -20 nvstudio/deploy/start-$id/log" >&2 || true
  exit 1
fi
remote "rm -r nvstudio/deploy/start-$id; docker image prune -f >/dev/null" || true
echo "✓ Published $(git rev-parse --short HEAD) at https://$APP_DOMAIN"
