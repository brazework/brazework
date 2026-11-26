#!/usr/bin/env bash
# The server Torch's eval runs against: a local stack of its own (torch-eval, gateway :54491) with the
# local test members, and the app on :3130 with TORCH_EVAL_META=1, so each answer ends with a report of
# the model, its token usage and its tool calls (app/api/copilot/route.ts). Never production.
#
#   export ANTHROPIC_API_KEY=...        # in your own terminal; the app reads it from the environment
#   bash web/evals/torch/serve.sh       # add --fresh to start the database over
#
# COPILOT_MODEL picks the model, as in production (default claude-sonnet-5): set it to production's value
# if Vercel sets a different one. Stop with Ctrl-C; the stack keeps running until
# `E2E_STACK=torch-eval E2E_GATEWAY_PORT=54491 E2E_AUTH_PORT=19849 E2E_REST_PORT=13190 web/e2e/local-supabase.sh down`.
set -euo pipefail
cd "$(dirname "$0")/../.."
export E2E_STACK=torch-eval E2E_GATEWAY_PORT=54491 E2E_AUTH_PORT=19849 E2E_REST_PORT=13190
export PORT="${PORT:-3130}" TORCH_EVAL_META=1
exec bash scripts/dev.sh "$@"
