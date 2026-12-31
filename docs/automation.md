# Automation

What runs by itself, what still needs a person, and what to add next. The goal: the team ships fast without breaking things, and the board always matches reality. Updated 2026-12-03. Reliability targets and error budgets are in [slo.md](slo.md).

Brazework has two kinds of automation:

- **The product pipeline** (this repo): CI, deploys, database steps, watches, and the engineering agents Rivet and Temper. This page.
- **The business agents** (the private `brazework/brazework-ops` repo): prospecting, the sales desk, the pilot coach, proof posts, renewals, the Sunday ops review and funding. They write drafts and Linear Sales cards only; founders send. Their schedule, rules and setup are in that repo's README.

## Needs attention now ⚠️

| What | State | Fix (who) |
|---|---|---|
| **Linear sync** | Failing on every push to `main` since 2 Dec: the `LINEAR_API_KEY` secret belongs to the old Forge workspace ("Authentication required"). The scripts now point at team Brazework (BRA). | Josh: a new personal API key from the Brazework Linear workspace → repo secret `LINEAR_API_KEY`. Database watch and Infra drift file their issues with the same key. |
| **Ship Bot** | Off on purpose (decided 3 Dec): its GitHub App was never set up, and `/ship` plus the Review gate already open and guard every pull request. | Nothing for now. Turn it on later with [ship-bot.md](ship-bot.md) (5 minutes) if pushing a branch should open its PR by itself. |
| **Review gate** | Built (BRA-74), not yet required. | Josh: add it to `main`'s required checks once it has run on a pull request. |
| **Business agents' schedule** | Installed 3 Dec on Josh's Mac (launchd): sales-desk (weekdays 7:39am), proof (Tue 5:37pm), pilot-coach (Fri 4:43pm), renewals (1st and 15th, 9:13am). **Held:** prospect, ops-review and funding. Older versions of those three already run elsewhere (claude.ai), and running both would double every draft. Runs only while the Mac is awake; logs in `~/Library/Logs/brazework-ops/`. | Josh: turn off the old Prospect scout, Sunday ops review and Funding scout where they run, then run `scripts/schedule-mac.sh --install` in `brazework-ops` (all 7). Each run uses the Brazework Team login and falls back to the Personal (Pro) login when the Team is out of usage. Later, move everything to cloud scheduled tasks so it runs with laptops closed. |

## Runs by itself today ✅

| What | When | Where it lives |
|---|---|---|
| **Typecheck, lint, unit tests (`web/tests`), production build, smoke test.** Required to merge | Every push to `main`, every PR, and weekly | `.github/workflows/web.yml` → checks |
| **End-to-end suite:** a throwaway Supabase with every database step, all SQL rule tests (`supabase/tests`), every browser journey in `web/e2e`, failing on any blocked resource. Required to merge | Same | web.yml → e2e (`npm run e2e`) |
| **Speed and accessibility budgets** (Lighthouse, public and logged-in pages) | Every PR, weekly and on demand (not every push, to save Actions minutes); locally `npm run quality` | web.yml → quality |
| **Security scan of the running app** (OWASP ZAP, fails on High) | Same as above | web.yml → quality |
| **Dependency audit and secret scan** (npm audit, gitleaks over all history). Required to merge | Same | web.yml → security |
| **Code security analysis** (CodeQL, fails on severity ≥ 7) | Every PR, weekly and on demand | `.github/workflows/codeql.yml` |
| **No preview deployments** (for speed): Vercel builds `main` only (`web/vercel.json` → `ignoreCommand`): it skips a build only when it knows it is a preview or another branch, and builds whenever it can't tell (`web/tests/vercel-ignore.test.ts`). Every pull request is tested by CI on a throwaway database instead | Every pull request | `web/vercel.json` |
| **Pull requests merge themselves** once the required checks pass (and, when it's required, the Review gate). `main` is protected, and merged branches are deleted. Who approves what: [team-playbook.md](team-playbook.md#roles-and-approvals) | Every PR with auto-merge on | GitHub branch protection; how we ship: [CONTRIBUTING.md](../CONTRIBUTING.md) |
| **Dependency updates** as grouped PRs; risky major upgrades pinned on purpose | Weekly (Mondays) | `.github/dependabot.yml` |
| **Production deploy** of `main` | Every push to `main` | Vercel's GitHub app |
| **Preview guard:** a preview build whose Supabase URL is production's stops with an explanation, so untested code never touches members' records. Until previews get their own database (FIX-83), every preview stops here on purpose; the "Vercel" check on a PR is red but not required | Every Vercel build | `web/src/lib/preview-guard.ts`, called from `web/next.config.ts` |
| **Database steps, staging first:** after a merge that touches `supabase/`, applies the missing steps to staging, then to production only if staging took them cleanly. Each asks the project which steps it has, applies the missing ones in `supabase/order.txt` order, stops at the first error, then checks again. One run at a time. Never paste SQL into production by hand. Nightly, staging alone is woken if paused (only in a free organization: waking it in a paid one costs money) and brought up to date | Every merge to `main` touching `supabase/`, nightly at 07:20 UTC (staging only), and Actions → Database steps (production) → Run workflow | `.github/workflows/db-migrate.yml` → `db-steps.yml`, `.github/scripts/supabase-wake.mjs` |
| **Verify after deploy:** after every Web run for a push to `main` (the full check of that commit), a green commit is marked `production/verified`; a red one takes production back to the newest verified commit (or cancels its deployment if it's still building), opens a revert PR labelled `hold`, files a Linear issue and fails so GitHub emails us. Needs `VERCEL_TOKEN` to touch production ([verify-after-deploy.md](verify-after-deploy.md)) | After every Web run on `main` | `.github/workflows/verify.yml`, `.github/scripts/verify-deploy.mjs` |
| **Ship Bot:** push a branch and it opens the pull request with auto-merge on. Skips `wip/…`, Dependabot and agent branches, drafts, the `hold` label, changes to `.github/` or `infra/` (a person merges those), and an agent's work (`Agent:` trailer or `agent` label), which waits for Temper. Off until its GitHub App secrets are set ([ship-bot.md](ship-bot.md)) | Every push to a branch | `.github/workflows/ship-bot.yml`, `.github/scripts/ship-bot.mjs` |
| **Review gate:** fails until a pull request has its approvals: Josh for protected paths, Temper for agents and engineers, a person for an engineer's first 10. Read-only; runs main's copy of the rules | Every pull request change and review | `.github/workflows/review-gate.yml`, `.github/review-rules.json` |
| **Linear sync:** every commit on `main` linked to its BRA issue, `Fixes BRA-n` closes it, commits with no issue logged on that week's "Shipped without an issue" issue. **Failing until the key is replaced (above)** | Every push to `main` | `.github/workflows/linear-sync.yml` |
| **Member feedback → Linear:** themes, grades, a weekly review issue | As feedback arrives | In the database (pg_cron), `supabase/feedback*.sql` |
| **The app adapts to the database:** features whose step hasn't run stay hidden instead of breaking | Every request | `web/src/lib/db-features.ts` |
| **Weekly digest email** ("Your week") to every member who hasn't turned it off; never twice in a week (`digest_sends`). Check a run: Vercel → forge-app → Cron Jobs → logs, and Resend → Emails | Mondays 14:00 UTC | `web/vercel.json` → `/api/cron/digest` (needs `CRON_SECRET`, Linear FIX-86) |
| **Friday alert for recruiters**: for each saved /talent search with its email on, the people who match it and had work signed in the last 7 days; no one new, no email; never twice a week per search (`talent_alert_sends`). Check a run as above | Fridays 14:00 UTC | `web/vercel.json` → `/api/cron/talent-alerts` (needs `CRON_SECRET`) |
| **Email alerts** for new messages, connection requests and comments on your posts, batched: at most one email a run per member, only for what's still unread 10 minutes after it arrived; a switch per kind in Settings → Email. Check a run: Vercel → forge-app → Cron Jobs → logs, and Resend → Emails | Every hour at :07 | `web/vercel.json` → `/api/cron/alerts` (needs `CRON_SECRET`, Linear FIX-18) |
| **Daily drafts reminder** ("Your tools noticed N new things"), only for members who turned it on in Settings → Email: at most once a day, only when a draft arrived since the last one, counts and tool names only. Check a run: Vercel → forge-app → Cron Jobs → logs | Every day at 13:30 UTC | `web/vercel.json` → `/api/cron/drafts` (needs `CRON_SECRET`; `supabase/daily-triage.sql`) |
| **Signature reminder**: one email to someone asked to sign, 3 days after the ask if it's still open, then never again. It carries its own link to the same single-use ask. Check a run: Vercel → forge-app → Cron Jobs → logs | Every day at 15:00 UTC | `web/vercel.json` → `/api/cron/signers` (needs `CRON_SECRET`; `supabase/signer-tools.sql`) |
| **Database watch** (read-only): Supabase's Security and Performance advisors plus the health check (missing steps, tables without row-level security, biggest tables). Anything not on the accepted list (`supabase/maintenance/advisor-baseline.json`) fails the run and opens or updates one "Database watch" issue in Linear. Fixes go in as a new step by PR; accept a warning with `node .github/scripts/db-watch.mjs --write-baseline` and say why | Mondays 13:30 UTC, and Actions → Database watch → Run workflow | `.github/workflows/db-watch.yml`, `.github/scripts/db-watch.mjs` |
| **Database backups**, kept 7 days (Storage files aren't included). How to restore: [sign-in-and-restore.md](sign-in-and-restore.md#restoring-the-database-from-a-backup-supabase-pro) | Daily | Supabase Pro → Database → Backups |

## Runs by itself once a key or setting is in ⏳

| What | Needs | Linear |
|---|---|---|
| **Infra drift, nightly** (read-only): `infra/check.mjs` compares production's Supabase, Vercel and DNS settings with `infra/desired.json`. Drift fails the run and opens or updates one "Infra drift" issue in Linear; a change made on purpose is blessed with `node infra/check.mjs --capture` and a PR. Every night at 07:40 UTC, and Actions → Infra drift → Run workflow (`.github/workflows/infra-drift.yml`) | The `VERCEL_TOKEN` repo secret (a Vercel token for the team; `SUPABASE_ACCESS_TOKEN` is already set). Until then the run says so and passes | FIX-131 |
| **Linear ↔ GitHub:** PRs and commits shown on issues; weekly cycles; auto-close stale Backlog; **auto-archive closed issues** (keeps us under the Free plan's 250-issue limit) | Linear settings, a workspace admin, ~10 minutes | FIX-5 |
| **Uptime alerts:** a text or email if the site or its database goes down | A free UptimeRobot monitor on `https://brazework.com/api/health` (200 = app and database up, 503 = not), every 5 minutes, alerting both founders | FIX-55 |
| **Error reports:** every server and browser error, with the commit it happened on, scrubbed of personal data (`web/src/lib/sentry-scrub.ts`). Built and off until the DSN is set | A free Sentry project (platform: Next.js). In Vercel, Production: `NEXT_PUBLIC_SENTRY_DSN` turns it on (and adds the privacy page's "When something breaks" section); `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` add readable stack traces (source maps, uploaded then deleted). Then redeploy | FIX-55 |

## Done by a person, on purpose 👤

| What | Why it isn't automatic (yet) | How |
|---|---|---|
| **Merging Dependabot PRs** | A person confirms green checks before main changes | `gh pr merge <n> --squash --auto` |
| **Approving or denying member feedback** | It's a product decision | The weekly Feedback review issue in Linear |
| **The load test** | It's heavy, and useful before a big launch, not on every push | Actions → Load test, or `npm run load` |

## Working with Claude Code

The shared setup is in `.claude/` ([AGENTS.md](../AGENTS.md#ai-tools)): `/next` claims and builds your next BRA issue as **Rivet**, `/ship` runs the checks and opens the pull request, `/temper <n>` has **Temper** review one, and `/standup` reports per person and per agent. A guard hook blocks pushes to `main`, force-pushes, `.env` reads and production database commands in every session.

## What to add next

In order of value. Each is filed in Linear when started.

1. **Previews on staging (FIX-83):** see the ⏳ table. Turns every PR's red "Vercel" check green and lets us click through a change before it merges.
2. **Uptime alerts and error reports (FIX-55):** built; they need the accounts above. Today we'd learn about a production error from a member.
3. **`VERCEL_TOKEN` for the nightly drift check (FIX-131):** one repo secret.
4. **Auto-merge green Dependabot patch updates:** the repo already allows auto-merge; this needs a small workflow that turns it on for patch updates. Minor and major updates stay manual.
5. **Apply infra settings from the repo (FIX-82):** a reviewed change to `infra/desired.json` applied after merge, as `db-migrate.yml` does for SQL.

## Tests on a laptop, same as CI

```sh
cd web
npx tsc --noEmit && npm run lint && npm test   # ~30 s
npm run e2e        # ~8 min: the full suite on a local Supabase (Docker + Chrome)
npm run quality    # ~6 min: Lighthouse budgets + the security scan
npm run load       # ~3 min: 200 members at once + a sign-up burst
```
