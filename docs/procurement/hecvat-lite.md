# HECVAT Lite answers

The questions a school's security office asks most often in the HECVAT Lite (EDUCAUSE's Higher Education Community Vendor Assessment Toolkit), paraphrased, with Brazework's answers as of 1 December 2026. When a school sends its own copy of the HECVAT, paste these answers into the matching rows; its numbering and wording vary by version.

**Answers:** Yes · No · Partial · N/A. **[Founders: confirm]** marks an answer the repo can't prove; a founder checks it before sending. Details behind most answers are in the [security summary](security-summary.md).

## Company

| # | Question | Answer | Notes |
|---|---|---|---|
| 1 | Legal name and type of entity | Brazework, Inc. | Delaware corporation, incorporated November 2026 |
| 2 | How many employees? | 2 | The two founders. No contractors with production access |
| 3 | Have you had a data breach in the last 3 years? | No | **[Founders: confirm]** |
| 4 | Do you have cyber liability insurance? | **[Founders: confirm]** | |
| 5 | Do you have a dedicated security or privacy officer? | No | The founders share it. Contact: hello@brazework.com |
| 6 | Do you hold SOC 2, ISO 27001, or similar? | No | Not held. Hosting providers' reports: see [subprocessors](subprocessors.md) |
| 7 | Have you had a third-party penetration test? | No | Automated OWASP ZAP scans and CodeQL run on every pull request |

## Documentation and policies

| # | Question | Answer | Notes |
|---|---|---|---|
| 8 | Do you have a written information security policy? | Partial | How code, keys, access and database changes are handled is written down (`CONTRIBUTING.md`, `docs/accounts.md`, `docs/team-playbook.md`). No single formal policy document |
| 9 | Do you have an incident response plan? | Partial | Steps in the [security summary](security-summary.md#incident-response); automatic rollback and key rotation runbooks exist. Not tested in a drill |
| 10 | Do you have a business continuity or disaster recovery plan? | Partial | Daily database backups and a written restore runbook. No formal BC/DR plan or tested recovery time |
| 11 | Will you sign the school's data privacy agreement? | Yes | Or use Brazework's [FERPA data agreement template](ferpa-data-agreement.md); after counsel review |
| 12 | Do staff take security or privacy training? | No | **[Founders: confirm]** |
| 13 | Do you run background checks on staff? | N/A | Two founders |

## Application security

| # | Question | Answer | Notes |
|---|---|---|---|
| 14 | Is the application web-based? | Yes | brazework.com. An iPhone app exists on the same backend but isn't released |
| 15 | Do you follow a secure development process? | Yes | Every change is a pull request to a protected `main` with required checks: typecheck, lint, unit tests, build, SQL rule tests, end-to-end tests, dependency audit, secret scan |
| 16 | Do you scan code for vulnerabilities? | Yes | CodeQL on every pull request, push and weekly; fails on a new high or critical alert |
| 17 | Do you scan the running application? | Yes | OWASP ZAP baseline scan on pull requests and weekly; fails on any High-risk finding |
| 18 | Do you manage vulnerable dependencies? | Yes | `npm audit` is a required check (high and critical fail, except dated, reviewed exceptions); Dependabot updates weekly |
| 19 | Are code changes reviewed by a second person? | Partial | Required checks gate every merge; a human review is optional between the founders. AI-agent changes wait for a QA review before merge |
| 20 | Are separate environments used for development and testing? | Yes | Development and CI use local, throwaway databases with made-up members. Production data is never used for testing |
| 21 | Is input validated? | Yes | Server actions validate input (`zod`); the database enforces its own rules (row-level security, column grants, check constraints, rate limits) |
| 22 | Are security headers set? | Yes | Content-Security-Policy, HSTS, `X-Frame-Options: DENY`, nosniff, referrer and permissions policies |

## Authentication and access

| # | Question | Answer | Notes |
|---|---|---|---|
| 23 | Does the application support SSO (SAML or OIDC with our identity provider)? | No | Not with a school's identity provider. Google and GitHub sign-in are built; **[Founders: confirm]** which are on in production |
| 24 | Does it support multi-factor authentication? | No | Not for members yet. Email one-time codes are offered as a sign-in method |
| 25 | Password rules? | Yes | 8 characters minimum, email confirmed before use. Passwords are held and checked by Supabase Auth; Brazework's own tables never store them |
| 26 | Is access role-based? | Yes | Student, faculty (from the school's own list), school admin, club officer, and Brazework admin. Each is enforced in the database |
| 27 | Who at the vendor can access our data? | The two founders | **[Founders: confirm]** the current list in Supabase, Vercel, GitHub and the in-app admin role |
| 28 | Is administrative access to production protected with MFA? | **[Founders: confirm]** | Founders' Supabase, Vercel and GitHub accounts |
| 29 | Are access logs kept? | Partial | Supabase and Vercel keep request and auth logs (retention per their plans, **[Founders: confirm]**). Verifications have an append-only log |

## Data

| # | Question | Answer | Notes |
|---|---|---|---|
| 30 | What institutional data will you hold? | Faculty list, class rosters (student emails), and the student work and verifications in the pilot | Full table in the [data agreement](ferpa-data-agreement.md#2-what-data-and-why). No grades, transcripts or SIS data |
| 31 | Is data encrypted in transit? | Yes | HTTPS only, HSTS for two years including subdomains |
| 32 | Is data encrypted at rest? | Yes | By Supabase and Vercel. **[Founders: confirm]** against their current documentation |
| 33 | Where is data stored? | **[Founders: confirm]** | Supabase project region and Vercel function region |
| 34 | Is our data separated from other customers' data? | Yes, logically | One shared database; row-level security on every table decides who can read each row |
| 35 | Is data backed up? | Yes | Daily, kept 7 days (Supabase Pro). **[Founders: confirm]** |
| 36 | Can we export our data? | Yes | School admins: the evidence export. Students: a JSON download of everything they've posted |
| 37 | Will you delete our data at the end of the contract? | Yes | Rosters, faculty list and school access, within the agreed window. A student's own record stays with the student ([data agreement](ferpa-data-agreement.md#5-deletion)) |
| 38 | Is data sold or used for advertising? | No | Never |
| 39 | Is data used to train AI models? | No | **[Founders: confirm]** Anthropic's API terms for Torch |
| 40 | Do you use subprocessors? | Yes | [Subprocessor list](subprocessors.md) |

## Privacy

| # | Question | Answer | Notes |
|---|---|---|---|
| 41 | Will you act as a school official under FERPA? | Yes | Section 1 of the [data agreement](ferpa-data-agreement.md) |
| 42 | Is there a public privacy notice? | Yes | https://brazework.com/privacy |
| 43 | Do you collect data from children under 13 (COPPA)? | No | Members must be 18 or older, enforced at sign-up |
| 44 | Can students control what is shared? | Yes | Milestones are private by default; students choose what's public, can download their data and delete their account |
| 45 | Will you notify us of a breach? | Yes | Within 72 hours of confirming it (draft; [data agreement](ferpa-data-agreement.md#9-breach-notice) section 9) |

## Accessibility

| # | Question | Answer | Notes |
|---|---|---|---|
| 46 | Does the product conform to WCAG 2.1 AA? | Partial | It's the target; automated checks run on every change. No full audit yet ([accessibility statement](accessibility.md)) |
| 47 | Do you have a VPAT? | No | One can follow after a manual audit |
