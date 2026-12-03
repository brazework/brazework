#!/usr/bin/env bash
# One command from a fresh clone to Brazework running on your laptop: `npm run setup`.
#
#   1. checks the tools (Node 22, Docker running, git; gh and Chrome are recommended)
#   2. installs the app's packages (web/, npm ci)
#   3. starts the local Supabase in Docker: every step in supabase/order.txt, plus the test members
#      (josh@, maya@, ben@, cara@forge.test, password forge-test-pass-1)
#   4. runs the app on http://localhost:3000 against that local database
#
# No keys and no .env file are needed. Nothing here talks to production.
#
#   npm run setup                 everything, then the app keeps running (Ctrl-C stops it)
#   npm run setup -- --no-run     everything but the last step (Codespaces and CI use this)
#   npm run setup -- --fresh      start the local database over first
#   PORT=3100 npm run setup       another port for the app
#
# Two stacks side by side (another worktree, or tests while the app runs): give this one its own name
# and ports, as e2e/local-supabase.sh explains, e.g.
#   E2E_STACK=me E2E_GATEWAY_PORT=54331 E2E_AUTH_PORT=19989 E2E_REST_PORT=13010 npm run setup
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)

RUN=1 FRESH=0
for a in "$@"; do
  case "$a" in
    --no-run) RUN=0 ;;
    --fresh) FRESH=1 ;;
    -h|--help) sed -n '2,20p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $a (try --help)" >&2; exit 2 ;;
  esac
done

step() { printf '\n\033[1m%s\033[0m\n' "$*"; }
ok() { printf '  \033[32m✓\033[0m %s\n' "$*"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$*"; }
die() { printf '  \033[31m✗\033[0m %s\n' "$*" >&2; exit 1; }

step "1/4  Tools"
command -v git >/dev/null || die "git is missing. Install it (macOS: xcode-select --install)."
ok "git $(git --version | awk '{print $3}')"
command -v node >/dev/null || die "Node is missing. Install Node 22 (https://nodejs.org, or: brew install node@22, or nvm install 22)."
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
[ "$NODE_MAJOR" -ge 22 ] || die "Node 22 is needed (web/package.json engines); you have $(node -v). With nvm: nvm install 22 && nvm use 22."
if [ "$NODE_MAJOR" = 22 ]; then ok "node $(node -v)"; else warn "node $(node -v): newer than CI and Vercel (22). It works; if something behaves differently from CI, try Node 22."; fi
command -v docker >/dev/null || die "Docker is missing. Install OrbStack (macOS) or Docker Desktop, start it, and run this again."
docker info >/dev/null 2>&1 || die "Docker is installed but not running. Start OrbStack or Docker Desktop, then run this again."
ok "docker is running"
if command -v gh >/dev/null; then
  if gh auth status >/dev/null 2>&1; then ok "gh is signed in"; else warn "gh is installed but not signed in: run gh auth login (you need it to open pull requests)."; fi
else
  warn "gh (the GitHub CLI) is missing: brew install gh, then gh auth login. You need it to open pull requests."
fi
if [ -n "${E2E_BROWSER:-}" ] || [ -d "/Applications/Google Chrome.app" ] || command -v google-chrome >/dev/null || command -v google-chrome-stable >/dev/null; then
  ok "a browser for the end-to-end tests"
else
  warn "Google Chrome isn't installed. The app runs without it; npm run e2e needs it (or E2E_BROWSER=chromium after npx playwright-core install chromium)."
fi
[ -f web/.env.local ] && warn "web/.env.local exists. It points at production: the app and the tests here ignore it. Never open it or run anything against it."

step "2/4  Packages (web/)"
(cd web && npm ci --no-audit --no-fund --loglevel=error)
ok "installed"

step "3/4  Local database (Docker) and test members"
cd "$ROOT/web"
LOCAL="http://localhost:${E2E_GATEWAY_PORT:-54321}"
running() { curl -sf -o /dev/null "$LOCAL/rest/v1/" -H "apikey: $(cat e2e/.anon-key 2>/dev/null)"; }
if [ "$FRESH" = 0 ] && running; then
  ok "already running on $LOCAL (npm run setup -- --fresh starts it over)"
else
  echo "  Starting it (a minute or two the first time, while Docker pulls the images). Lines starting NOTICE are normal."
  e2e/local-supabase.sh up
  ok "running on $LOCAL with the test members"
fi

if [ "$RUN" = 0 ]; then
  # A named stack (E2E_STACK=…) needs the same settings for the commands below.
  ENVS=""
  for v in E2E_STACK E2E_GATEWAY_PORT E2E_AUTH_PORT E2E_REST_PORT PORT; do [ -n "${!v:-}" ] && ENVS+="$v=${!v} "; done
  step "4/4  Skipped (--no-run)"
  cat <<EOF
  Run the app:   cd web && ${ENVS}npm run dev      → http://localhost:${PORT:-3000}
  Sign in as:    maya@forge.test (or josh@, ben@, cara@), password forge-test-pass-1
  Stop the db:   cd web && ${ENVS}e2e/local-supabase.sh down
  Next:          docs/onboarding.md, "Pick and build your issue"
EOF
  exit 0
fi

step "4/4  The app"
exec bash scripts/dev.sh
