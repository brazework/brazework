#!/usr/bin/env bash
# `npm run dev`: Brazework on your laptop against a private database, never production.
#
# Starts the local Supabase (e2e/local-supabase.sh: Postgres, sign-in and the API in Docker, every
# step in supabase/order.txt, the test members) unless it's already running, then the Next dev
# server pointed at it. The three Supabase values set here win over anything in .env.local, so a
# production .env.local can't leak in (and next.config.ts refuses `next dev` on production anyway).
#
#   npm run dev               reuse the local database if it's running (keeps what you made)
#   npm run dev -- --fresh    start it over: every step again, only the test members
#   npm run dev -- --demo     also load the demo members for the launch video (e2e/demo.sh)
#   npm run dev -- --school   also build Brazework Demo University, for showing schools (e2e/demo-university.sh)
#   PORT=3100 npm run dev     another port
set -euo pipefail
cd "$(dirname "$0")/.."
PORT="${PORT:-3000}"
LOCAL="http://localhost:${E2E_GATEWAY_PORT:-54321}"

if ! docker info >/dev/null 2>&1; then
  echo "Docker isn't running. Start OrbStack or Docker Desktop, then run npm run dev again." >&2
  exit 1
fi

key() { cat "e2e/.$1-key" 2>/dev/null || true; }
if [ "${1:-}" = "--fresh" ] || [ "${1:-}" = "--demo" ] || [ "${1:-}" = "--school" ] || ! curl -sf -o /dev/null "$LOCAL/rest/v1/" -H "apikey: $(key anon)"; then
  echo "Starting the local database (about a minute the first time)…"
  e2e/local-supabase.sh up
else
  echo "Using the local database that's already running (npm run dev -- --fresh to start it over)."
fi
if [ "${1:-}" = "--demo" ]; then
  e2e/demo.sh
  # Emails (signature links, invites) go to a local outbox you can open on camera: /dev/outbox.
  export BRAZEWORK_LOCAL_OUTBOX=1
  echo "  Emails:     http://localhost:$PORT/dev/outbox   (the demo's local outbox; nothing is really sent)"
fi
if [ "${1:-}" = "--school" ]; then
  e2e/demo-university.sh
  export BRAZEWORK_LOCAL_OUTBOX=1
  cat <<SCHOOL

  Brazework Demo University (docs/demo-university.md): sign in as
    campus@demo.example.edu   the provost's office: every college, and clubs waiting to be placed
    dean@demo.example.edu     the College of Engineering's dean: only Engineering, and Formula SAE to verify
    prof@demo.example.edu     the professor: ME 410, with a result waiting for her signature
    ava@demo.example.edu      a student: verified class and club work on her record
  Emails:     http://localhost:$PORT/dev/outbox   (nothing is really sent)
SCHOOL
fi

cat <<EOF

  Brazework:  http://localhost:$PORT
  Sign in as: maya@forge.test, ben@forge.test, cara@forge.test or josh@forge.test
  Password:   forge-test-pass-1   (local test members only; nothing here is real)

EOF

export NEXT_PUBLIC_SUPABASE_URL="$LOCAL"
export NEXT_PUBLIC_SUPABASE_ANON_KEY="$(key anon)"
export SUPABASE_SERVICE_ROLE_KEY="$(key service)"
export NEXT_PUBLIC_SITE_URL="http://localhost:$PORT"
# Ember (the copilot) calls a paid API: off locally unless you set the key on purpose.
export ANTHROPIC_API_KEY="${ANTHROPIC_API_KEY:-}"
exec npx next dev -p "$PORT"
