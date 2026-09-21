#!/usr/bin/env bash
# FarmNexus / KisanNexus — start every service.
#
#   API server ........ http://localhost:3001   (also on your LAN, 0.0.0.0)
#   Web app (Vite) .... http://localhost:5173   (also on your LAN, 0.0.0.0)
#   Saathi voice AI ... http://localhost:8000
#
# Logs land in server-dev.log, frontend-run.log and saathi/backend/saathi-run.log.
# Run stop-all.sh to shut everything down.

set -e
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

echo "==> Starting API server on :3001"
( cd server && nohup npx tsx src/index.ts > ../server-dev.log 2>&1 & )

echo "==> Starting web app on :5173"
nohup npx vite --port 5173 --host > frontend-run.log 2>&1 &

echo "==> Starting Saathi voice AI on :8000"
( cd saathi && nohup ./backend/.venv/Scripts/python.exe -m uvicorn backend.main:app \
    --host 127.0.0.1 --port 8000 > backend/saathi-run.log 2>&1 & )

sleep 12
echo
echo "==> Listening ports"
netstat -ano | grep -E ":(3001|5173|8000) " | grep LISTENING || echo "(nothing listening yet — check the logs)"
