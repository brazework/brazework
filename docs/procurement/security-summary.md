# Brazework security summary

**Brazework, Inc.** (Delaware) · brazework.com · contact: hello@brazework.com · as of 1 December 2026

Brazework is a record of work students build, signed by the professors, sponsors and club officers who saw it. This page is for a school's IT and security office. It describes what is true today. Lines marked **[Founders: confirm]** are facts the code and repo can't prove; a founder checks them before this page is sent.

## Hosting

- **Web app:** Next.js on **Vercel**, deployed from the `main` branch of the code repository. Production is the Vercel project `forge-app`.
- **Database, sign-in and files:** **Supabase**: Postgres, Supabase Auth and Supabase Storage, on the Supabase Pro plan. Region: **[Founders: confirm]** (Supabase project region and Vercel function region).
- **No servers of our own.** There are no Brazework-run machines, VPNs or office networks that hold member data.

## The database is the security boundary

- **Row-level security on every table.** Every read and write from a member goes to Postgres *as that member*, and Postgres policies decide what they may see or change. A bug in the web app can show the wrong thing; it can't make the database hand over a row its policies refuse. A read-only check (`supabase/maintenance/health-check.sql`) lists any public table without row-level security; the expected answer is none.
- **Column grants** stop members writing fields the database owns (authors, counts, verification status).
- **Functions that run with extra rights are on an allowlist.** A test (`supabase/tests/function-access.test.sql`) fails if a new privileged function becomes callable by a signed-out visitor without being added on purpose.
- **Every rule has a test.** SQL rule tests in `supabase/tests/` run as real members inside a rolled-back transaction, on every pull request.
- **The admin key never serves a member.** The Supabase service-role key lives only in Vercel's server environment and is used by scheduled jobs and webhooks, never for a member's request.

## Encryption

- **In transit:** HTTPS only. Every response carries HSTS (`max-age=63072000; includeSubDomains`), and the app talks to Supabase over HTTPS. Security headers on every response: a Content-Security-Policy, `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, a strict referrer policy and a permissions policy (`web/next.config.ts`).
- **At rest:** provided by Supabase (database and file storage) and Vercel. **[Founders: confirm]** against each provider's current security documentation or SOC 2 report before quoting the algorithm.
- **Secrets:** never in the code. Server keys live in Vercel's environment variables, sign-in provider secrets in Supabase. A secret scan (gitleaks) of the whole git history runs on every pull request and fails the build if a key is committed.
- **Signing links are hashed.** A link that asks someone to sign work stores only a SHA-256 hash of its token, and it expires after 14 days (`supabase/vouches.sql`).

## Backups

- Supabase Pro takes a **daily backup, kept 7 days** (recorded in `docs/accounts.md`, 11 November). **[Founders: confirm]** the plan and retention are unchanged, and whether point-in-time recovery is on (it isn't recorded).
- Uploaded files (photos, videos, project files) are **not** in the database backup.
- The restore runbook is in `docs/accounts.md` ("Restoring the database from a backup"). A restore needs both founders to agree.

## Sign-in

- **Email and password** (8 characters minimum), with the email confirmed before the account works.
- **A one-time code by email** ("Email me a sign-in code").
- **Google and GitHub sign-in** (and LinkedIn) are built and appear only when switched on in Supabase. The repo's record of production (`infra/desired.json`, captured 18 November) shows all three **off**. **[Founders: confirm]** which are on today.
- Sessions are signed with an asymmetric key (ES256) and checked on every request.
- Student accounts need a school email address; members must be 18 or older. Both are enforced by the database at sign-up.
- **Not yet:** multi-factor authentication for members, and single sign-on (SAML) with a school's identity provider.

## Who has production access

Two founders, Josh Menzies and Ian Coleman, and no one else. **[Founders: confirm]** the current list in each place:

- Supabase organization (production project): owners and administrators.
- Vercel team (production project): owner and members.
- GitHub organization `brazework`: owners.
- Brazework's in-app admin role (the `forge_admins` table), which can see admin metrics and resolve reports.
- Automated access: GitHub Actions holds a Supabase access token to apply database changes, and runs read-only nightly checks.

Contributors and AI coding agents work on a local copy with test data and never get production keys (`CONTRIBUTING.md`).

## How changes ship

- **`main` is protected.** Every change goes in through a pull request; force pushes are off, and the rules apply to admins too.
- **Required checks before a merge:** typecheck, lint, unit tests and a production build; the "fast gate" (every SQL rule test plus the must-not-break journeys, on a throwaway database); the end-to-end suite; and a dependency audit plus a secret scan.
- **Security scans:** **CodeQL** on every pull request and push and weekly, failing on a new high or critical alert; **OWASP ZAP** (baseline scan) and **Lighthouse** budgets on pull requests and weekly, with ZAP failing on any High-risk finding. Dependabot opens dependency updates weekly.
- **Database changes** are additive files in `supabase/`, applied by `.github/workflows/db-migrate.yml` after the merge: staging first, production only if staging took them cleanly. Nobody runs SQL against production by hand.
- **After each deploy** the full test suite runs again; if it fails, production rolls back to the last verified version by itself (`docs/verify-after-deploy.md`).
- **Drift checks:** every night, production's Supabase, Vercel and DNS settings are compared with the copy in the repo (`infra/desired.json`), read-only. Every Monday, Supabase's security advisors are checked against a baseline.
- The code repository is public: anyone can read how Brazework handles data. Keys and member data are never in it.

## Incident response

1. **Notice:** a failed health check or error report, a drift or advisor alert, or a report to hello@brazework.com.
2. **Contain:** roll back the deploy (automatic when post-deploy tests fail, or by hand in Vercel); rotate any exposed key at its provider first (`docs/accounts.md`); revoke sessions or tokens if needed.
3. **Tell the school:** for an incident involving its students' data, without undue delay and within the window in the data agreement (draft: 72 hours after we confirm it).
4. **Write it up:** what happened, how we noticed, what stops it happening again, filed as a Linear issue (`docs/slo.md`).

Reliability targets: 99.5% availability over 30 days (`docs/slo.md`). Measurement starts when the uptime monitor is live. **[Founders: confirm]** whether it is.

## Not in place yet (said plainly)

- No SOC 2, ISO 27001 or other certification held by Brazework, Inc.
- No third-party penetration test. (Automated ZAP and CodeQL scans run on every pull request.)
- No member MFA and no school SSO.
- Cyber or errors-and-omissions insurance: **[Founders: confirm]**.

Related: [subprocessors](subprocessors.md) · [HECVAT Lite answers](hecvat-lite.md) · [data agreement](ferpa-data-agreement.md) · Privacy: https://brazework.com/privacy · Terms: https://brazework.com/terms
