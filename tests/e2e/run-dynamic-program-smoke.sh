#!/usr/bin/env bash
# Run only against a fresh loopback Vite server and synthetic API responses.
set -euo pipefail
cd "$(dirname "$0")/../.."
# If mock interception ever misses a request, it must not reach a real API.
export VITE_API_BASE_URL=http://127.0.0.1:1
export VIGO_SMOKE_BASE_URL=http://127.0.0.1:5187
# Refuse to attach to an existing server.
python - <<'PY'
import socket
with socket.socket() as sock:
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.bind(("127.0.0.1", 5187))
PY
log="$(mktemp)"
# Invoke Vite directly so the trap terminates the actual server process.
./node_modules/.bin/vite --host 127.0.0.1 --port 5187 --strictPort >"$log" 2>&1 &
server_pid=$!
cleanup() {
  result=$?
  kill "$server_pid" 2>/dev/null || true
  wait "$server_pid" 2>/dev/null || true
  if [ "$result" -ne 0 ]; then cat "$log" >&2; fi
  rm -f "$log"
}
trap cleanup EXIT
ready=false
for attempt in $(seq 1 60); do
  kill -0 "$server_pid" 2>/dev/null || break
  if curl --silent --fail --max-time 2 "$VIGO_SMOKE_BASE_URL/tests/e2e/dynamic-program.html" >/dev/null; then
    ready=true
    break
  fi
  sleep 1
done
if [ "$ready" != true ]; then echo "Local Vite server did not start" >&2; exit 1; fi
case "${1:-all}" in
  dynamic) python tests/e2e/dynamic-program-smoke.py ;;
  subscriptions) python tests/e2e/coach-subscriptions-smoke.py ;;
  finance) python tests/e2e/coach-finance-smoke.py ;;
  all) python tests/e2e/dynamic-program-smoke.py; python tests/e2e/coach-finance-smoke.py; python tests/e2e/coach-subscriptions-smoke.py ;;
  *) echo "Use dynamic, finance, subscriptions or all" >&2; exit 2 ;;
esac
