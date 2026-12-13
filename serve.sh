#!/usr/bin/env bash
# Single-container entry point. The mounted SQLite volume starts out owned by root.
set -euo pipefail
if [[ "$(id -u)" == 0 ]]; then
  mkdir -p /data
  chown formlet:formlet /data
  exec gosu formlet bash "$0"
fi

python -m uvicorn app.main:app --host 127.0.0.1 --port 8037 --workers 1 &
api=$!
HOSTNAME=0.0.0.0 node web/server.js &
web=$!
trap 'kill "$api" "$web" 2>/dev/null || true; wait' EXIT
trap 'exit 0' TERM INT
wait -n "$api" "$web"
