#!/usr/bin/env bash
# Stop the FarmNexus dev services started by start-all.sh.
# Kills whatever is listening on ports 3001, 5173 and 8000.

kill_port() {
  local port="$1"
  local pids
  pids=$(netstat -ano | grep LISTENING | grep -E "[:.]$port " | awk '{print $NF}' | sort -u)
  if [ -z "$pids" ]; then
    echo "  :$port — nothing running"
    return
  fi
  for pid in $pids; do
    MSYS_NO_PATHCONV=1 taskkill /F /PID "$pid" > /dev/null 2>&1 \
      && echo "  :$port — stopped pid $pid" \
      || echo "  :$port — could not stop pid $pid"
  done
}

echo "==> Stopping services"
kill_port 3001
kill_port 5173
kill_port 8000
echo "done"
