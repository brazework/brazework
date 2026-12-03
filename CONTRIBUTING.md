# Working on Brazework

How we ship today (two people, moving fast) and what changes when the team grows.

## Your first day

Follow **[docs/onboarding.md](docs/onboarding.md)**: accounts, `npm run setup` (one command from a fresh clone to the app running on a local database with test members), your first Linear issue with `/next`, and a passing pull request, in about an hour. The rules every person and agent follows are [AGENTS.md](AGENTS.md); who approves what is [docs/team-playbook.md](docs/team-playbook.md#roles-and-approvals).

## Where your code runs

| Where | How it gets there | Which database | Who it can hurt |
|---|---|---|---|
| **Your laptop** | `npm run dev` | A private one in Docker, rebuilt from `supabase/order.txt` with test members (`npm run dev -- --fresh` starts it over) | Nobody |
| **A pull request** | CI tests it on a throwaway database (no preview site: they're off for speed, `web/vercel.json`) | A fresh one in Docker, built from `supabase/order.txt` | Nobody |
| **Production** | Merge: Vercel deploys `main`, and new database steps apply themselves | Production | Members, which is why everything above comes first |

Two guards keep untested code off production's database, whatever anyone's settings say: a **preview** build pointed at it stops (if previews are ever switched back on), and a **dev server** pointed at it refuses to start (`web/src/lib/preview-guard.ts`). You never need production's keys to work on Brazework.

## A pull request for every change

`main` is protected: every change goes in through a pull request, and it merges itself once the required checks pass and the **Review gate** is met. A founder's own work on safe paths needs only CI; an agent's needs Temper; an engineer's needs Temper, plus a person until their 10th merged pull request; protected paths need Josh ([docs/team-playbook.md](docs/team-playbook.md#roles-and-approvals)). The steps below are the same for everyone.

1. Claim the Linear issue (assign yourself, In Progress), then branch from the latest main with its Linear branch name: `git fetch origin && git switch -c <name>/bra-30-short-topic origin/main` (Linear → the issue → "Copy git branch name"; the pull request then links itself to the issue).
2. Make the change. Run the checks locally before you push:
   ```sh
   cd web
   npx tsc --noEmit && npm run lint && npm test   # types, lint, unit tests (~30 s)
   npm run e2e                                    # the full suite: database rules + browser journeys (~8 min, needs Docker and Chrome)
   ```
3. Push the branch. **Ship Bot** opens the pull request with auto-merge on ([docs/ship-bot.md](docs/ship-bot.md)), except for an agent's (an `Agent:` commit trailer or the `agent` label), which waits for Temper; name a branch `wip/…` to push without shipping, or add the `hold` label to stop one. Fill in the template either way. Until the bot is set up, open it yourself:
   ```sh
   git push -u origin HEAD
   gh pr create --fill && gh pr merge --auto --squash
   ```
   GitHub Actions then runs, and `main` requires these to pass before it merges:
   - **checks**: typecheck, lint, unit tests, production build, smoke test
   - **Fast gate**: every SQL rule test plus the must-not-break journeys (sign up and post, clubs and events, messages and projects, verifying a milestone) on a throwaway Supabase, ~4 min. Locally: `npm run e2e:fast`
   - **e2e**: the full suite (`npm run e2e`), split across parallel jobs. On a pull request it runs only when the change touches `web/e2e/`, `package.json` or `.github/`, or has the `full-e2e` label; otherwise it skips (which counts as passing). It always runs after the merge on `main`, and if it fails there production is rolled back by itself ([docs/verify-after-deploy.md](docs/verify-after-deploy.md))
   - **security**: production dependency audit and a secret scan of the history

   A pull request that touches no app or database file (docs, other workflows) skips checks and e2e, which counts as passing. Also on pull requests, every Monday, and on demand (Actions → Run workflow), not required (the whole picture is in [docs/ci.md](docs/ci.md)):
   - **quality**: Lighthouse budgets on public and logged-in pages (accessibility ≥ 90, best practices ≥ 90, no layout shift; speed is reported) and an OWASP ZAP scan of the running app that fails on any High-risk finding. Run it locally with `npm run quality` before a change to layout, scripts or headers.
   - **CodeQL**: code security analysis, results in the Security tab; it fails on a new high or critical alert. Swift (`ios/`) is analyzed only when it changes, and weekly.
4. Green: it squash-merges into `main`, Vercel deploys production, and any new database step is applied to production (below). Red: fixing it comes before anything else; push the fix to the same branch and it merges once green. Failure screenshots are attached to the run.
5. Want someone's eyes on something risky? Request their review on the pull request (`CODEOWNERS` suggests who). The Review gate's summary says which reviews are required.

Also on hand:
- `npm run load`: a k6 load test (200 members browsing at once, plus a sign-up burst) against the local stack. On GitHub: Actions → **Load test** → Run workflow.
- **Working with Claude Code:** `/next` claims and builds your next Linear issue as Rivet, `/ship` runs the checks and opens the pull request, `/temper <n>` has Temper review one, and `/standup` reports per person and per agent. The shared config is `.claude/` ([AGENTS.md](AGENTS.md#ai-tools)); the Linear connection is in `.mcp.json`.

Small, focused commits with plain messages ("Events: week strip and host menu"), one feature each.

## Tracking work (Linear)

Everything lives in the Linear team **Brazework**. Its key, `BRA`, is the prefix on every issue: `BRA-30` is issue 30. (Older commits and docs say `FIX-…`, from the earlier team Forge.) Every issue has one Type label, an owner, and a "Done when" line. GitHub Issues aren't used for work.

- **Projects** are the big goals: *Launch* (switching production on), *Brand & growth* (the rename and the landing page), *Quality* (speed and security in CI) and *Product* (features and member feedback). Each project has numbered milestones, so reading top to bottom gives the order of work.
- **Labels** come in groups:
  - **Type**: pick exactly one. Feature, Bug, Improvement or Chore.
  - **Area**: where a member would notice it. Clubs, Projects, Profiles, Feed & Events, Messages, Notifications, Companies, AI, iPhone.
  - **Focus**: cross-cutting work. Ops, Security, Performance, Docs, Growth.
  - **Source**: Feedback or Roadmap. The in-app feedback sync sets Feedback itself.
- **Commits mention the issue.** Write `BRA-30: Lighthouse budget in CI` to link the commit. Add `Fixes BRA-30` on its own line to close the issue when the commit lands on `main`.
- **Nothing ships untracked.** On every push to `main`, `.github/workflows/linear-sync.yml` updates Linear. A commit that names an issue gets a "shipped in" comment on it, and `Fixes` closes it. A commit that names no issue is logged as a **Done** issue (Source: Commit) in the project its files point to. That way Linear shows everything that shipped, including work done in Claude Code without an issue first. It needs the `LINEAR_API_KEY` repository secret (a Linear personal API key); until that's set, the job passes and does nothing. Add `[skip linear]` to a commit message to leave it out.
- **Statuses:** Backlog (not yet decided), Todo (decided, has an owner), In Progress, Done or Canceled. Canceled always gets a one-line reason in a comment.

## Changing the database

- Add a new file in `supabase/`, additive only (new tables, columns, functions; never drop what the live app uses).
- Append its name to [`supabase/order.txt`](supabase/order.txt). That one list drives CI, the local test stack and production setup.
- Add rule tests in `supabase/tests/<name>.test.sql` (run as real members inside a rolled-back transaction; see the existing ones).
- Add a row for it in block 1 of `supabase/maintenance/health-check.sql` (it checks for one object the step creates, usually its `<name>_ready()` function), and a line in `docs/next-migration.md`.
- **Staging, then production, apply it by themselves.** After the merge, `.github/workflows/db-migrate.yml` gives it to staging first and to production only if staging took it cleanly. Each one is asked which steps it has (that same health-check block, read-only), applies the missing ones in order, and checks again. Nobody pastes SQL. If it fails, the run's log shows which step and why; fix it in a new pull request, and the next merge (or Actions → Database steps → Run workflow) picks up where it stopped. It needs the `SUPABASE_ACCESS_TOKEN` repository secret. The workflow refuses to run if the newest step in `order.txt` has no health-check row, so a step can't be forgotten.
- Your laptop and the tests use the local stack: `npm run dev` and `npm run e2e` build it from `order.txt`, so a new step shows up locally as soon as you add it (`npm run dev -- --fresh`).

## Secrets

Never commit keys. Server keys live in Vercel's environment variables. Local development needs none; when an integration needs one, it comes from `vercel env pull` (Development environment only) or the team password manager ([docs/onboarding.md#secrets](docs/onboarding.md#secrets)). The CI secret scan fails the build if one slips into a commit.

## As the team grows

Reviews, ownership and limits scale with the team: `CODEOWNERS` (an area line per engineer), the Review gate (`.github/review-rules.json`), and the steps for adding an engineer are in [docs/team-playbook.md](docs/team-playbook.md#adding-an-engineer).

## Where things are

- Plan and status: `docs/plan.md`. Production setup: `docs/launch.md`. Migration steps: `docs/next-migration.md`.
- Work tracking: Linear, team Brazework (see "Tracking work" above). Onboarding: `docs/onboarding.md`.
