#!/usr/bin/env bash
# Brazework Demo University: a whole school to show on a sales call (docs/demo-university.md).
# The provost's office (campus admin), an associate dean who runs the College of Engineering, a professor,
# a teaching assistant and six students; colleges and departments; a capstone class with work signed by
# the professor and TA; a verified club, and two clubs waiting to be verified. Made-up people and work.
#
# Local (default): the private test stack (e2e/local-supabase.sh up), domain demo.example.edu (example.edu
# is reserved, so no real school or inbox is ever on it; a club's school must be an academic domain).
#   e2e/demo-university.sh
# A hosted demo project (never production or staging): a separate Supabase project made for demos
# (.github/workflows/demo-reset.yml runs this every night).
#   DEMO_URL=https://<ref>.supabase.co DEMO_ANON=<anon key> DEMO_SERVICE_KEY=<service-role key> \
#   DEMO_DB_URL=<Session pooler connection string> DEMO_DOMAIN=demo.example.edu \
#   DEMO_PASSWORD=<the demo password> e2e/demo-university.sh
# DEMO_URL, DEMO_DB_URL or GITHUB_ACTIONS makes it a hosted run (not plain CI, which some cloud agent
# sandboxes set for local work), which needs all six DEMO_ values. It adds the demo
# people with Auth's admin API (confirmed, no email sent) and sets their password again when they're
# already there. It refuses production and staging by project ref, in any letter case, and the project
# web/.env.local points at (production).
set -euo pipefail
cd "$(dirname "$0")/.."
STACK="${E2E_STACK:-forge-e2e}"; GW="${E2E_GATEWAY_PORT:-54321}"
PROD_REF=uwiwkjoonculpxjmzsfj; STAGING_REF=tmrbdrygwyprzwnyhyjg
lc() { printf '%s' "$1" | tr '[:upper:]' '[:lower:]'; }
refuse() { echo "Refusing: $1" >&2; exit 1; }
HOSTED=""; [ -n "${DEMO_URL:-}${DEMO_DB_URL:-}${GITHUB_ACTIONS:-}" ] && HOSTED=1
URL="${DEMO_URL:-http://localhost:$GW}"; URL="${URL%/}"
ANON="${DEMO_ANON:-$(cat e2e/.anon-key 2>/dev/null || true)}"
DOMAIN="${DEMO_DOMAIN:-demo.example.edu}"
PASS="${DEMO_PASSWORD:-forge-test-pass-1}"

# Never production or staging: refuse their project refs anywhere in the API or database URL.
for ref in "$PROD_REF" "$STAGING_REF"; do
  case "$(lc "$URL ${DEMO_DB_URL:-}")" in *"$ref"*) refuse "that's the production or staging project ($ref). Use the separate demo project.";; esac
done
if [ -n "$HOSTED" ]; then
  missing=""
  for v in DEMO_URL DEMO_ANON DEMO_SERVICE_KEY DEMO_DB_URL DEMO_DOMAIN DEMO_PASSWORD; do [ -n "${!v:-}" ] || missing="$missing $v"; done
  [ -z "$missing" ] || refuse "a hosted run (DEMO_URL, DEMO_DB_URL or GITHUB_ACTIONS is set) needs every DEMO_ value. Missing:$missing"
fi
# And the project web/.env.local points at (this checkout's, or the main checkout's when this is a git
# worktree), whatever it is.
PROD=""
MAIN="$(cd "$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null)/.." 2>/dev/null && pwd || true)"
for f in .env.local "$MAIN/web/.env.local"; do
  [ -f "$f" ] && PROD="$(grep -E '^NEXT_PUBLIC_SUPABASE_URL=' "$f" | cut -d= -f2- | tr -d '"' || true)" && [ -n "$PROD" ] && break
done
if [ -n "$PROD" ] && [ "$(lc "$URL")" = "$(lc "${PROD%/}")" ]; then refuse "that's the production project. Use a separate demo project."; fi
if [ -n "$HOSTED" ]; then
  # The API and the database have to be the same project, or the people and their school land apart.
  ref="$(lc "$URL" | sed -nE 's#^https://([a-z0-9]{20})\.supabase\.co$#\1#p')"
  [ -n "$ref" ] || refuse "DEMO_URL should be the demo project's API URL, https://<ref>.supabase.co."
  case "$(lc "$DEMO_DB_URL")" in *"$ref"*) ;; *) refuse "DEMO_DB_URL isn't the same project as DEMO_URL ($ref isn't in it). Use its Session pooler string.";; esac
  [ "$PASS" != "forge-test-pass-1" ] || refuse "set DEMO_PASSWORD to a new password for a hosted demo."
fi
if [ -z "$ANON" ]; then echo "No anon key: start the local stack (e2e/local-supabase.sh up) or set DEMO_ANON." >&2; exit 1; fi

# psql for a hosted project: the local one, or Postgres's own image.
remote_psql() { if command -v psql >/dev/null; then psql -X "$@"; else docker run --rm -i postgres:17-alpine psql -X "$@"; fi; }
sql() { if [ -n "$HOSTED" ]; then remote_psql "$DEMO_DB_URL" -v ON_ERROR_STOP=1 -q "$@"; else docker exec -i "$STACK-db" psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -q "$@"; fi; }

# The school is listed before anyone signs up, so their emails place them there.
echo "insert into public.school_domains (domain, school) values ('$DOMAIN', 'Brazework Demo University') on conflict (domain) do update set school = excluded.school;" | sql

PEOPLE="campus:Jordan:Lee dean:Dana:Alvarez prof:Elena:Ruiz ta:Sam:Okafor ava:Ava:Chen ben:Ben:Osei cleo:Cleo:Park dev:Dev:Shah eli:Eli:Moreno fay:Fay:Nguyen"
if [ -z "$HOSTED" ]; then
  # Local: the real sign-up API (the local stack confirms by itself; someone already there is left as is).
  for u in $PEOPLE; do IFS=: read -r e f l <<< "$u"
    curl -s -o /dev/null -X POST "$URL/auth/v1/signup" -H "apikey: $ANON" -H "Content-Type: application/json" \
      -d "{\"email\":\"$e@$DOMAIN\",\"password\":\"$PASS\",\"data\":{\"accountType\":\"student\",\"firstName\":\"$f\",\"lastName\":\"$l\",\"birthday\":\"2003-04-04\"}}"; done
else
  # Hosted: Auth's admin API, so nobody waits on a confirmation email (sign-up there would send one and
  # leave them unconfirmed). Someone already there gets the password again, so a new DEMO_PASSWORD
  # takes. JSON is built with jq, so no character in the password can break it; the key goes in a
  # header file, not on curl's command line; nothing here prints the password or a key.
  TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
  { printf 'apikey: %s\n' "$DEMO_SERVICE_KEY"; case "$DEMO_SERVICE_KEY" in eyJ*) printf 'Authorization: Bearer %s\n' "$DEMO_SERVICE_KEY";; esac; } > "$TMP/headers"
  # admin <method> <path>, the JSON body on stdin: prints the HTTP status; Auth's reply is in $TMP/reply.
  admin() { curl -sS -o "$TMP/reply" -w '%{http_code}' -X "$1" "$URL/auth/v1/admin$2" -H @"$TMP/headers" -H "Content-Type: application/json" --data-binary @-; }
  auth_failed() { echo "Auth answered $1 to $2:" >&2; cat "$TMP/reply" >&2 2>/dev/null || true; echo >&2; exit 1; }
  for u in $PEOPLE; do IFS=: read -r e f l <<< "$u"; email="$e@$DOMAIN"
    id="$(echo "select id from auth.users where email = lower(:'email');" | sql -tA -v email="$email")"
    if [ -z "$id" ]; then
      code="$(jq -n --arg email "$email" --arg password "$PASS" --arg f "$f" --arg l "$l" \
        '{email: $email, password: $password, email_confirm: true, user_metadata: {accountType: "student", firstName: $f, lastName: $l, birthday: "2003-04-04"}}' \
        | admin POST /users)" || code="${code:-000}"
      case "$code" in 2??) echo "Added $email";; *) auth_failed "$code" "adding $email";; esac
    else
      code="$(jq -n --arg password "$PASS" '{password: $password, email_confirm: true}' | admin PUT "/users/$id")" || code="${code:-000}"
      case "$code" in 2??) echo "$email was there: password set";; *) auth_failed "$code" "setting $email's password";; esac
    fi
  done
fi

sql -v domain="$DOMAIN" < e2e/demo-university.sql
if [ -n "$HOSTED" ]; then
  # Prove it the way a visitor would: sign in as the provost's office with the anon key and the password.
  code="$(jq -n --arg email "campus@$DOMAIN" --arg password "$PASS" '{email: $email, password: $password}' \
    | curl -sS -o "$TMP/reply" -w '%{http_code}' -X POST "$URL/auth/v1/token?grant_type=password" -H "apikey: $ANON" -H "Content-Type: application/json" --data-binary @-)" || code="${code:-000}"
  [ "$code" = 200 ] || auth_failed "$code" "signing in as campus@$DOMAIN"
  rm -f "$TMP/reply"
fi
echo "Brazework Demo University ($DOMAIN) is ready."
echo "  Campus admin (provost's office): campus@$DOMAIN · Dean, College of Engineering: dean@$DOMAIN"
echo "  Professor: prof@$DOMAIN · TA: ta@$DOMAIN"
echo "  Students: ava, ben, cleo, dev, eli, fay @$DOMAIN"
# An if, not "test && echo": as the last line, a false test would make a hosted run exit 1.
if [ "$PASS" = "forge-test-pass-1" ]; then echo "  Password: forge-test-pass-1 (local only)"; fi
