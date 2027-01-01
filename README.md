# Brazework

**Build it. Prove it. Own it.** Your work, signed by the people who saw it. Torch, your career engine, takes it to the opportunities looking for it.

You put in what you built. Someone who saw it happen signs it: a professor, a coworker, a client, a club officer. Torch puts that signed work next to what an opportunity asks for, and you send it.

> **Brazework** was called Forge until November 2026 ([why the new name](docs/naming.md); the trademark check is still open). Internal names keep the old one: the repo `forge-app`, tables like `forge_admins`, env vars like `FORGE_EMAIL_FROM` and the Linear team "Forge".

What the product is now, on one page that wins over every other description: **[docs/product.md](docs/product.md)**.

## For everyone

**Who it's for**
- **Anyone who builds, in any field:** students, professionals and founders. The record is free, always. Plus is optional, for anyone.
- **The people who sign:** a professor, coworker, club officer or mentor confirms what they saw, in about a minute. Free, always.
- **Companies:** list an opening and get signed work back instead of résumés; ask any record a question and see who signed the answer. This is where revenue starts.

**How it works**
1. Put work in: a link, a photo or one sentence. Torch writes it up.
2. Someone who saw it signs it, by name.
3. Anyone can ask the record a question. Every answer points at the signed work behind it.
4. Torch reads that work against what opportunities ask for, writes the note, and it goes when you say so.
5. What a record couldn't answer, or an opportunity still needs, is the next thing to get signed.

**Torch**, your AI agent, does the work in between. Nothing is saved or sent on its own: a person always presses the button.

**Why it matters now:** AI made résumés free to generate. 91% of recruiters have caught candidate deception (Greenhouse, 2025). Work that someone accountable saw happen still carries signal, and today it's buried in group chats and lab notebooks. Research and sources: [docs/positioning.md](docs/positioning.md).

**Read more**
- [Brazework in plain language](docs/overview.md): how it works, how we know it's working, where everything lives
- [Strategy](docs/strategy.md): who pays, go-to-market (starting with NSBE at UHart), the case for YC
- [Accounts and services](docs/accounts.md): everything the company runs on, and what's missing

## Status (November 2026)

- **Built and tested:** the full loop above, plus clubs, events, messages, challenges and sponsorships, Torch, an admin dashboard with retention, and trust and safety. The details are in [docs/plan.md](docs/plan.md).
- **Next:** switch production on (database upgrades, email, AI and payment keys: the *Launch* project in Linear), confirm the name, then pilot with clubs.
- **Site:** https://brazework.com

---

## For engineers

**Stack:** Next.js 16 (App Router, partial prerendering) · React 19 · TypeScript · Tailwind 4 · Supabase (Postgres with row-level security, Auth, Storage, Realtime) · Anthropic (Torch) · Stripe · Resend · Vercel. The iPhone app is SwiftUI on the same backend. Full picture, with a diagram: **[docs/architecture.md](docs/architecture.md)**.

**The one rule:** the database is the security boundary. Every request runs as the signed-in member, and row-level security, column grants and checked functions decide what's allowed.

### Run it locally

New engineer? Follow [docs/onboarding.md](docs/onboarding.md): from a fresh clone to a passing pull request in an hour. You need Node 22 and Docker (OrbStack or Docker Desktop). No keys, no `.env.local`.

```sh
npm run setup                  # one command: checks tools, installs, local database + test members, runs the app
```

Or step by step:

```sh
cd web
npm install
npm run dev                    # a private database in Docker with test members, then http://localhost:3000
                               # sign in as josh@, maya@, ben@ or cara@forge.test, password forge-test-pass-1
e2e/local-supabase.sh down     # when you're done
```

`npm run dev` always uses the local database, whatever `web/.env.local` says, and a dev server pointed at production's database refuses to start. Where else your code runs (a preview per pull request, then production) is in [CONTRIBUTING.md](CONTRIBUTING.md#where-your-code-runs).

### Test it (the same commands CI runs)

```sh
cd web
npx tsc --noEmit && npm run lint && npm test   # types, lint, unit tests (~30 s)
npm run e2e        # every database rule + 8 browser journeys on a local Supabase (~8 min; Docker + Chrome)
npm run quality    # Lighthouse speed/accessibility budgets + an OWASP ZAP security scan (~6 min)
npm run load       # k6: 200 members at once + a sign-up burst (~3 min)
```

### Repository

```
web/                    The Next.js app: src/app (routes), src/lib (server logic), src/components
web/tests/              Unit tests
web/e2e/                End-to-end, quality and load tests, plus the local Supabase stack
supabase/*.sql          The database, one additive file per step, run in supabase/order.txt order
supabase/tests/         SQL rule tests (run as real members, rolled back)
supabase/maintenance/   health-check.sql (read-only) and remove-test-data.sql
ios/                    The iPhone app (SwiftUI; paused)
public/                 The original app, kept until production is confirmed on web/
docs/                   Everything else: start at docs/README.md
.github/workflows/      CI, CodeQL, preview deploy, Linear sync, load test
.claude/                Shared Claude Code setup: settings + guard hook, agents (Rivet, Temper), /next /ship /temper /standup
.devcontainer/          Codespaces / dev container (same setup as a laptop)
scripts/setup.sh        npm run setup: fresh clone to the app running locally
AGENTS.md               The rule book for every person and AI tool (CLAUDE.md points here)
.cursor/                Cursor: rules point to AGENTS.md; task skills
```

### Database

The SQL files are additive and run in the order in [`supabase/order.txt`](supabase/order.txt), the single list that CI, the local test stack and production setup all follow. The app checks which steps have run and hides features whose tables don't exist yet (`web/src/lib/db-features.ts`). What each step does: [docs/next-migration.md](docs/next-migration.md). Tables and who can touch them: [docs/data-model.md](docs/data-model.md). To check a database: [`supabase/maintenance/health-check.sql`](supabase/maintenance/health-check.sql) (read-only).

### How we work

Every change is a pull request from a Linear-named branch (`<name>/bra-30-…`), merged on green CI once the Review gate is met; a red check is fixed before anything else. Commits start with their Linear issue ID (`BRA-30: …`), and the Linear sync keeps the board current. The rules for people and agents: [AGENTS.md](AGENTS.md). Who approves what: [docs/team-playbook.md](docs/team-playbook.md). Day to day: [CONTRIBUTING.md](CONTRIBUTING.md). What runs automatically: [docs/automation.md](docs/automation.md).
