# Your first day: running the app and opening a pull request in an hour

> **Out of date on what the product is.** For that, read [product.md](product.md) (29 December 2026). This page is kept for setting up and how work flows.

This page is all you need on day one. Follow it top to bottom on a fresh laptop and you'll have Brazework running, a Linear issue picked, and a passing pull request open in under an hour. If a step here breaks, that's a bug in this page: tell the team and we'll fix it.

## What Brazework is

Brazework is the record of what people build, signed by the people who saw it. Members (students and working engineers) post their projects; someone who watched the work happen (a club officer, a professor, a coworker) verifies a milestone, and Brazework records who vouched and when. Clubs run their members, events and chat here; schools pay for the campus view; companies find proven builders by verified work instead of résumés anyone can write. Torch (sometimes Torch), the built-in AI helper, drafts but never acts without a person's approval. More: [today.md](today.md) and [overview.md](overview.md).

## How it's built

```
Browser / iPhone app
      │
      ▼
Next.js 16 app (web/)  ── deployed by Vercel from main (team "brazework")
  React 19, TypeScript, Tailwind 4, App Router
      │  every request runs as the signed-in member
      ▼
Supabase: Postgres with row-level security, Auth, Storage, Realtime
  schema = supabase/*.sql, applied in supabase/order.txt order
      │
      └── Anthropic (Torch), Stripe (payments), Resend (email)
```

- **The database is the security boundary.** Row-level security, column grants and checked functions decide what each member can see and do. The app never gets more access than the member using it.
- **Your laptop runs its own Supabase** in Docker (Postgres, Auth and the API) with four test members. No keys, nothing shared, nothing real.
- **Schema changes are additive files** in `supabase/`, listed in `supabase/order.txt`. After a merge, staging and then production apply new ones by themselves. Nobody runs SQL on production.
- Full picture with a diagram: [architecture.md](architecture.md). Tables: [data-model.md](data-model.md).

## How work flows

```
Linear BRA issue ──► claim it ──► branch <name>/bra-<n>-<slug> ──► pull request ──► Temper reviews ──► merge on green CI
(Type, owner,        (assign +    (Linear's "Copy git              (template,        (+ a person, for    (Review gate passes;
 "Done when")         In Progress)  branch name")                    checks pass)      your first 10)       Vercel deploys)
```

- **Linear** (team Brazework, key `BRA`) is where all work starts. GitHub Issues aren't used.
- **Rivet** is the engineer agent: `/next` in Claude Code claims your next issue and builds it. **Temper** is the reviewer agent: `/temper <n>` reviews a pull request.
- Your first **10 merged pull requests** get Temper's review **and** a person's. After that, Temper alone on safe paths. Who approves what: [team-playbook.md#roles-and-approvals](team-playbook.md#roles-and-approvals).

## The hard rules

The full list is [../AGENTS.md](../AGENTS.md). The ones that matter on day one:

1. **FERPA: no student data anywhere** outside the product: not in issues, pull requests, chats, commits, screenshots or test data. Use the test members (`maya@forge.test`, `josh@`, `ben@`, `cara@`) or Demo University.
2. **No production SQL, no production secrets.** `web/.env.local` (if anyone ever gives you one) is production: never open it or run anything against it. You don't need any keys to build and ship.
3. **Never push to `main`, never force-push.** Everything goes through a pull request.
4. **Josh's yes** for protected paths: the database, auth and row-level security, `.github/` and `infra/`, pricing and payments, and the shipping rules. Your pull request will say so when it touches one.
5. **Never skip or weaken a check** to get green.

---

## Hour one

### 0:00 – 0:15 · Accounts and tools

Before your first day, an owner sends you invites (no shared passwords): **GitHub** (`brazework` organization), **Linear** (team Brazework), the **password manager** (vault "Brazework Engineering"), and later **Vercel** (team `brazework`, to read build logs) and **Supabase** (staging, Developer role). Accept them. You also have one BRA issue assigned to you as your starter.

Install (macOS shown; Linux works the same with your package manager):

```bash
brew install git gh node@22
```

- **Docker:** [OrbStack](https://orbstack.dev) (recommended on a Mac) or Docker Desktop. Start it.
- **Google Chrome**, for the end-to-end tests.
- **Claude Code:** see [claude.com/claude-code](https://claude.com/claude-code). Optional, but `/next`, `/ship` and `/temper` live there.

Then sign in to GitHub from the terminal:

```bash
gh auth login
```

If `node -v` doesn't print `v22.…`, put Node 22 first on your path: `export PATH="$(brew --prefix node@22)/bin:$PATH"` in your shell profile, or `nvm install 22 && nvm use 22`.

### 0:15 – 0:30 · Run Brazework

```bash
gh repo clone brazework/brazework && cd brazework
```

```bash
npm run setup
```

That one command checks your tools, installs the app's packages, starts the local database in Docker with every schema step and the test members, and runs the app. The first run takes a few minutes while Docker pulls the images.

Open http://localhost:3000 and sign in as **maya@forge.test**, password **forge-test-pass-1**. Post something, open a club. Everything here is local and fake.

- `Ctrl-C` stops the app; `npm run setup -- --no-run` sets up without starting it; `cd web && npm run dev` starts it again.
- `npm run setup -- --fresh` starts the local database over. `cd web && e2e/local-supabase.sh down` stops it.
- **Codespaces instead of a laptop:** open the repo in a Codespace (the `.devcontainer/` runs the same setup). Connect to it from VS Code desktop so ports 3000 and 54321 forward to `localhost`, or run `gh codespace ports forward 3000:3000 54321:54321`, then `cd web && npm run dev`. In a browser-only Codespace the app loads but can't reach the local database (the browser needs it on `localhost`).

Check that you can run the tests CI runs:

```bash
cd web && npx next typegen && npx tsc --noEmit && npm run lint && npm test
```

### 0:30 – 0:45 · Pick and build your issue

In Claude Code, from the repo root:

```
/next
```

The first time, Claude Code asks you to sign in to Linear (the connection is in `.mcp.json`; in the terminal, `/mcp` → linear → authenticate). Then `/next`:

1. checks you have fewer than 4 open agent pull requests,
2. picks your starter issue (or the next one assigned to you, or the next unassigned one; never someone else's), **claims it** (assigns you, In Progress, a comment),
3. builds it on the issue's own branch, `<you>/bra-<number>-<slug>`, and runs the checks.

Without Claude Code: open the issue in Linear, assign it to yourself, move it to In Progress, then "Copy git branch name" and `git switch -c <that name>`.

### 0:45 – 1:00 · Open the pull request

`/next` finishes by running `/ship`: the commit (`BRA-<n>: what changed`), the push, and the pull request with the template filled in, then `/temper <n>` for Temper's review. By hand:

```bash
git push -u origin HEAD
```

```bash
gh pr create
```

Fill in every section of the template: what a member sees, how it was built, what you tested and didn't, screenshots, the Linear link. Then:

- **CI** runs (types, lint, unit tests, build, the fast end-to-end gate, security). Watch it with `gh pr checks --watch`.
- **Temper** reviews (`/temper <n>`), and a **person** approves (your first 10 pull requests). The **Review gate** check shows what's still missing.
- When everything is green it squash-merges, Vercel deploys, and the Linear issue moves to Done.

You're done with day one when that pull request is open and its checks are green.

---

## Secrets

**You need none to build, test and ship.** The app and every test run on the local database with fixed local keys (`web/e2e/local-supabase.sh` writes them). The dev server refuses to start against production's database (`web/src/lib/preview-guard.ts`).

When you work on an integration that calls a real service (Torch's AI, email, payments), the keys come from exactly two places:

1. **Vercel's Development environment**, pulled by you in your own terminal (not by an AI session):
   ```bash
   npm i -g vercel && cd web && vercel link --scope brazework --project brazework
   ```
   ```bash
   vercel env pull .env.development.local --environment=development
   ```
   This writes `web/.env.development.local` (git ignores it). The Development environment holds test and sandbox keys only (Stripe test mode, a development AI key), never production's.
2. **The password manager**, vault **"Brazework Engineering"**, for anything not in Vercel (shared test accounts, a sandbox dashboard login).

Never: commit a key (the CI secret scan fails the build), paste one into an issue, a chat or an AI prompt, pull the Production or Preview environments, or open `web/.env.local`. Claude Code's shared settings block reading `.env*` files and running `vercel env`.

## Claude Code here

The shared setup is committed in `.claude/`, so everyone's sessions follow the same rules:

- `settings.json`: allowed everyday commands, denied ones (reading `.env*`, pushing to `main`, force-pushing, `vercel env`, hosted database commands), and a guard hook that blocks them in any permission mode.
- `agents/rivet.md` (builds) and `agents/temper.md` (reviews).
- Commands: `/next`, `/ship`, `/temper <n>`, `/standup`.

Your own preferences (model, extra allowed commands) go in `.claude/settings.local.json`, which git ignores. The rules every AI tool follows are [../AGENTS.md](../AGENTS.md); Cursor reads it too.

---

## Your first week

- [ ] Day 1: app running, starter issue claimed, first pull request open with green CI (this page).
- [ ] Read [../AGENTS.md](../AGENTS.md) and [team-playbook.md](team-playbook.md) (20 minutes). Know the protected paths and the review table.
- [ ] Read [today.md](today.md) and [architecture.md](architecture.md); skim [data-model.md](data-model.md).
- [ ] Walk the product as a member (the test members) and as a school (`cd web && npm run dev -- --school`, then [demo-university.md](demo-university.md)).
- [ ] Run the full end-to-end suite once: `cd web && npm run e2e` (about 8 minutes; Docker and Chrome).
- [ ] Read one SQL rule test in `supabase/tests/` and the step it tests, to see how row-level security is checked.
- [ ] Ship 2–3 small issues with `/next`. Review someone else's pull request with `/temper <n>` and read Temper's verdict next to your own judgment.
- [ ] Ask Josh to add you to `CODEOWNERS` for the area you're working in.
- [ ] Run `/standup` before the weekly sync and check your line is right.
- [ ] Anything in this page that was wrong or slow: fix it in a pull request.

## When something's wrong

| Symptom | Fix |
|---|---|
| `Docker isn't running` | Start OrbStack or Docker Desktop, then rerun. |
| `Node 22 is needed` | `nvm install 22 && nvm use 22`, or put `$(brew --prefix node@22)/bin` first on your `PATH`. |
| Port 3000 or 54321 in use | Another app or stack is running. `PORT=3100 npm run setup`, or give your database its own name and ports: `E2E_STACK=me E2E_GATEWAY_PORT=54331 E2E_AUTH_PORT=19989 E2E_REST_PORT=13010 npm run setup`. |
| The database looks wrong after pulling `main` | `npm run setup -- --fresh` rebuilds it with every step. |
| `npx tsc` complains about missing route types | Run `npx next typegen` first (CI does too). |
| A required check is red on your pull request | Open the failing job's log; `docs/ci.md` explains each check. Fix it on the same branch. |
| Review gate is red | Its summary lists what's missing (Temper's verdict for the latest commit, a person's review, Josh's yes). |
