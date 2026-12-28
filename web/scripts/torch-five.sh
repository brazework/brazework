#!/usr/bin/env bash
# Try Torch with your own Claude key. The key is typed hidden, lives only in this run, and is never saved.
#   scripts/torch-five.sh        test candidates in three fields, judged by Claude (RUNS=1 for a shorter run)
#   scripts/torch-five.sh app    the local app with Claude on, at http://localhost:3160
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -z "${ANTHROPIC_API_KEY:-}" ]; then
  read -rsp "Paste your Claude API key (it won't show), then press Return: " ANTHROPIC_API_KEY
  echo
fi
[ -n "$ANTHROPIC_API_KEY" ] || { echo "No key given, so nothing ran."; exit 1; }
export ANTHROPIC_API_KEY
if [ "${1:-}" = "app" ]; then
  export PORT="${PORT:-3160}" E2E_GATEWAY_PORT="${E2E_GATEWAY_PORT:-54361}" BRAZEWORK_LOCAL_OUTBOX=1
  exec bash scripts/dev.sh
fi
exec npx tsx scripts/torch-five.ts
