#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
python_bin="${PYTHON_BIN:-python3.12}"
"$python_bin" - <<'PY'
from socket import socket
for port in [8037,3000]:
    with socket() as s:
        if s.connect_ex(("127.0.0.1",port))==0:
            raise SystemExit(f"Port {port} is already in use. Check if Formlet is already running.")
PY
if [[ ! -x backend/.venv/bin/python ]]; then
  "$python_bin" -m venv backend/.venv
fi
if [[ ! -f backend/.venv/.installed || backend/requirements.txt -nt backend/.venv/.installed ]]; then
  backend/.venv/bin/python -m pip install -r backend/requirements.txt
  touch backend/.venv/.installed
fi
if [[ ! -x frontend/node_modules/.bin/next || frontend/package-lock.json -nt frontend/node_modules/.package-lock.json ]]; then
  (cd frontend && npm ci)
fi
(cd backend && exec .venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8037) &
api_pid=$!
trap 'kill "$api_pid" 2>/dev/null || true' EXIT
for i in {1..60}; do
  if curl -fsS http://127.0.0.1:8037/health >/dev/null 2>&1; then break; fi
  kill -0 "$api_pid" || exit 1
  sleep 0.5
done
curl -fsS http://127.0.0.1:8037/health >/dev/null
echo 'Open http://127.0.0.1:3000 when Next.js is ready. Press Ctrl+C to stop.'
cd frontend
npm run dev -- --port 3000
