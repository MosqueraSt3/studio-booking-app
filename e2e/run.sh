#!/usr/bin/env bash
# Uses the app like a person would, against the production images and an empty database with made-up data.
#
#   pnpm --filter @studio/e2e e2e          build, test and clean up
#   pnpm --filter @studio/e2e e2e build    only build the images
#
# Needs Docker, Google Chrome and ports 80 and 443 free. It never touches the published app nor the local database:
# everything lives in the Compose project "nvstudio-e2e", on app.localhost, and is deleted at the end.
set -euo pipefail
cd "$(dirname "$0")/.."

export APP_DOMAIN=app.localhost API_DOMAIN=api.localhost
export POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-$(openssl rand -hex 16)}" JWT_SECRET="${JWT_SECRET:-$(openssl rand -hex 32)}"
E2E_PASSWORD="$(openssl rand -hex 16)"
export E2E_PASSWORD

compose() { docker compose -p nvstudio-e2e -f docker-compose.prod.yml -f e2e/compose.yml --env-file /dev/null "$@"; }

compose build
[ "${1:-}" != build ] || exit 0

finish() {
  code=$?
  [ "$code" = 0 ] || compose logs --no-color --tail 200 > e2e/containers.log 2>&1 || true
  compose down -v --remove-orphans > /dev/null 2>&1 || true
  exit "$code"
}
trap finish EXIT

compose down -v --remove-orphans > /dev/null 2>&1 || true
compose up -d --no-build --wait api web caddy
compose run --rm -T -e SEED_ADMIN_PASSWORD="$E2E_PASSWORD" migrate pnpm --filter @studio/db exec prisma db seed

(cd e2e && pnpm exec playwright test) # in a subshell: finish needs the repository root
