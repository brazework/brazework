# CI at a glance

What runs on GitHub, when, and what to do when it's red. The repo is public, so Actions minutes
on standard runners are free; the limit that matters is **waiting**: about 20 jobs run at once
across every open pull request, and the rest queue.

## On a pull request

| Check | Required | Typical time | What it is | Locally |
|---|---|---|---|---|
| Typecheck, lint, unit tests, build | yes | ~2–3 min | `tsc`, ESLint, `npm test`, `next build`, a smoke test | `npx tsc --noEmit && npm run lint && npm test` |
| Fast gate | yes | ~3–4 min | every SQL rule test plus the must-not-break journeys, on a throwaway Supabase | `npm run e2e:fast` |
| End-to-end (database rules + browser journeys) | yes | ~5 min (8 shards in parallel) | the full suite. On a pull request only when `web/e2e/`, `package.json` or `.github/` changed, or with the `full-e2e` label | `npm run e2e` |
| Dependency audit and secret scan | yes | <1 min | `npm audit` past dated exceptions (`web/audit-exceptions.json`), gitleaks over history | `node web/scripts/audit.mjs` |
| Review gate | not yet (Josh makes it required) | <1 min | the approvals a pull request needs: Josh for protected paths, Temper for agents and engineers, a person for an engineer's first 10 ([team-playbook.md](team-playbook.md#roles-and-approvals)). Reruns on every review | n/a |
| Speed, accessibility and security scan | no | ~6 min | Lighthouse budgets and an OWASP ZAP scan (fails on High) | `npm run quality` |
| CodeQL | no (fails on a new high/critical alert) | ~2 min | code security analysis; Swift only when `ios/` changed | n/a |

A pull request that touches no app or database file (docs, scripts) skips the app checks, which counts as passing.

## After the merge, on `main`

1. Vercel deploys production.
2. **Web** runs checks and the full end-to-end suite again; **Verify after deploy** marks the commit verified, or rolls production back and opens a revert pull request if it's red ([verify-after-deploy.md](verify-after-deploy.md)).
3. **Database steps** applies new `supabase/` steps to staging, then production ([CONTRIBUTING.md](../CONTRIBUTING.md#changing-the-database)).
4. **Linear sync** links or logs each commit. **CodeQL** refreshes the Security tab's baseline.

## Scheduled

Nightly: **Infra drift** compares production's Supabase, Vercel and DNS settings with `infra/desired.json`. Mondays: **Web** (everything, to catch new advisories), **CodeQL** with Swift, **Database watch** (production's advisors, read-only), and Dependabot's grouped update. A red run emails us; Infra drift and Database watch also file or update one Linear issue.

## When something's red

- **A required check:** open the run, the failing step's log is the answer. e2e failures attach screenshots (`e2e-results-*`).
- **CodeQL:** Security → Code scanning shows the alert and the line. Fix it, or if it's a false positive, dismiss it there with the reason (keep the reason specific: what makes the input safe).
- **ZAP or Lighthouse:** the `quality-reports` artifact has the full report.
- **Flaky?** Re-run failed jobs once. Twice is a bug: file it.
