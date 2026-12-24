#!/usr/bin/env bash
# Median and max latency of the main API routes against a fictional database (lashes_demo or lashes_perf).
# Usage: scripts/perf/bench-api.sh <database>   (build first: pnpm turbo build --filter=@studio/api)
# Prints: route | median ms | max ms | HTTP status | KB. See docs/performance.md.
set -euo pipefail
DB=${1:?database name}
case $DB in lashes_studio) echo "never benchmark the real database" >&2; exit 1 ;; esac
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
set -a; . "${BENCH_ENV_FILE:-$ROOT/apps/api/.env}"; set +a
PORT=${BENCH_PORT:-3102}
export DATABASE_URL="${DATABASE_URL%/*}/$DB" PORT NODE_ENV=production
EMAIL=${BENCH_EMAIL:-admin@lashesstudio.com}
PASSWORD=${BENCH_PASSWORD:-Admin123!}   # the demo seed admin; never a real account

(cd "$ROOT/apps/api" && exec node dist/main) >/dev/null 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null; wait $PID 2>/dev/null' EXIT
for _ in $(seq 1 40); do curl -sf -o /dev/null "localhost:$PORT/services" && break; sleep 0.5; done

TOKEN=$(curl -s -X POST "localhost:$PORT/auth/login" -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASSWORD\"}" | python3 -c 'import json,sys; print(json.load(sys.stdin).get("accessToken", ""))')
[ -n "$TOKEN" ] || { echo "login failed" >&2; exit 1; }

YEAR=$(date +%Y)
routes=(
  "agenda_today|/admin/bookings/today"
  "bookings_month|/admin/bookings?from=$YEAR-12-01&to=$YEAR-12-31"
  "clients_list|/admin/clients"
  "client_activity_year|/admin/stats/clients?from=$YEAR-01-01&to=$YEAR-12-31"
  "stats_year|/admin/stats?from=$YEAR-01-01&to=$YEAR-12-31"
  "services_year|/admin/stats/services?from=$YEAR-01-01&to=$YEAR-12-31"
  "sources_year|/admin/stats/sources?from=$YEAR-01-01&to=$YEAR-12-31"
  "finance_annual|/admin/finance/annual?year=$YEAR"
  "export_bookings_all|/admin/exports/bookings?from=2000-01-01&to=$YEAR-12-31"
  "export_clients|/admin/exports/clients?from=2000-01-01&to=$YEAR-12-31"
)
for r in "${routes[@]}"; do
  name=${r%%|*}; path=${r#*|}
  curl -s -o /dev/null -H "Authorization: Bearer $TOKEN" "localhost:$PORT$path"
  samples=()
  for _ in $(seq 1 7); do
    samples+=("$(curl -s -o /dev/null -w '%{time_total},%{http_code},%{size_download}' -H "Authorization: Bearer $TOKEN" "localhost:$PORT$path")")
  done
  python3 -c '
import statistics, sys
rows = [s.split(",") for s in sys.argv[2:]]
t = [float(r[0]) * 1000 for r in rows]
print(f"{sys.argv[1]}|{statistics.median(t):.0f}|{max(t):.0f}|{rows[0][1]}|{int(rows[0][2]) / 1024:.0f}")
' "$name" "${samples[@]}"
done
