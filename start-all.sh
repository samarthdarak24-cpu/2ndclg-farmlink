#!/usr/bin/env bash
# FarmNexus / KisanNexus — start every service.
#
#   API server ........ http://localhost:$API_PORT    (default 3001)
#   Web app (Vite) .... http://localhost:$WEB_PORT    (default 5173)
#   Saathi voice AI ... http://localhost:$SAATHI_PORT (default 8000)
#
# Ports are overridable, which matters on machines where 3001/8000 are already
# taken by another project:
#   API_PORT=3011 SAATHI_PORT=8001 ./start-all.sh
#
# The web app talks to the API through the Vite proxy, so API_PROXY_TARGET is
# derived from API_PORT automatically. Saathi is told where the API lives via
# FARMILINK_API_URL.
#
# Logs land in server-dev.log, frontend-run.log and saathi/backend/saathi-run.log.
# Run stop-all.sh to shut everything down.

set -e
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

API_PORT="${API_PORT:-3001}"
WEB_PORT="${WEB_PORT:-5173}"
SAATHI_PORT="${SAATHI_PORT:-8000}"

echo "==> Starting API server on :$API_PORT"
( cd server && nohup npx tsx src/index.ts > ../server-dev.log 2>&1 & )

echo "==> Starting web app on :$WEB_PORT (proxy -> :$API_PORT)"
API_PROXY_TARGET="http://localhost:$API_PORT" \
  nohup npx vite --port "$WEB_PORT" --host > frontend-run.log 2>&1 &

echo "==> Starting Saathi voice AI on :$SAATHI_PORT"
( cd saathi && \
  PORT="$SAATHI_PORT" \
  FARMILINK_API_URL="http://localhost:$API_PORT/api" \
  WS_ALLOWED_ORIGINS="http://localhost:$WEB_PORT" \
  nohup ./backend/.venv/Scripts/python.exe -m uvicorn backend.main:app \
    --host 127.0.0.1 --port "$SAATHI_PORT" > backend/saathi-run.log 2>&1 & )

sleep 12
echo
echo "==> Listening ports"
netstat -ano | grep -E ":($API_PORT|$WEB_PORT|$SAATHI_PORT) " | grep LISTENING \
  || echo "(nothing listening yet — check the logs)"
