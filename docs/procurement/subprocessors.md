# Subprocessors

The outside services that handle Brazework member data, what each gets, and why. As of 1 December 2026. Brazework, Inc. tells a pilot school `[30]` days before adding one that receives student data ([data agreement](ferpa-data-agreement.md), section 6).

**[Founders: confirm]** for every row: the provider's data processing terms are accepted for the account, and its current SOC 2 (or similar) report status. Don't quote a certification for a provider until it's checked on their trust page.

## Always in use

| Service | What it does for Brazework | What data it gets | Why | Certification |
|---|---|---|---|---|
| **Supabase** | Database (Postgres), sign-in, file storage, live updates | Everything members store: profiles, projects, milestones, evidence, files, messages, verifications, sign-in records | It is the database | **[Founders: confirm]** |
| **Vercel** | Hosts and serves the web app; resizes images | All traffic passes through it: requests, IP addresses, the data on each page. Request logs | It runs the app | **[Founders: confirm]** |
| **Resend** | Sends email: confirmation and sign-in codes (through Supabase Auth), signing requests, alerts, the weekly digest | Recipient email address, name, and the email's content | So members and signers get email | **[Founders: confirm]** |
| **GitHub** | Hosts the code and runs CI | **No member data.** Tests run on throwaway databases with made-up members | Building and testing Brazework | n/a |

## In use only when switched on, or when a member uses them

| Service | When | What data it gets | Why | Status today |
|---|---|---|---|---|
| **Anthropic** (Claude API) | When a member asks Torch, the AI assistant | The member's request and the Brazework data needed to answer it | To generate Torch's drafts and answers. Torch drafts only; a member approves everything | Live per `docs/today.md`. **[Founders: confirm]** the key is set in production and Anthropic's API terms (no training on API data, retention) |
| **Vercel Web Analytics** | Page views | Pages visited, referrer, country, device type. No cookies (Vercel's design) | Landing and sign-up numbers | Built into the app. **[Founders: confirm]** it's switched on in the Vercel project |
| **Sentry** | When a page fails | What failed and where in the code, the page path without the query string, the browser, the member's ID. Never email, messages, form input or cookies (`web/src/lib/sentry-scrub.ts`) | To fix errors | **Off** unless `NEXT_PUBLIC_SENTRY_DSN` is set; the Privacy page shows the section only when it is. **[Founders: confirm]** |
| **Google** sign-in | A member chooses "Continue with Google" | Google returns name and email (scopes `openid`, `email`, `profile` only) | Sign-in | Off in production per `infra/desired.json` (18 Nov). **[Founders: confirm]** |
| **GitHub** sign-in and the Brazework GitHub App | A member signs in with GitHub, or connects their repositories | Sign-in: name and email. The App: read-only access to repositories the member picks, to back their work | Sign-in; showing real commits behind a project | Sign-in off in production per `infra/desired.json`. **[Founders: confirm]** both |
| **LinkedIn** sign-in | A member chooses it | Name and email | Sign-in | Off in production per `infra/desired.json`. **[Founders: confirm]** |
| **Stripe** | When a company pays by card | Company billing details; Stripe holds the card, Brazework never does | Payments from companies | **Not live.** No student data. Schools pay by invoice |

## Not subprocessors (named so nobody asks)

- **AI tools a member connects themselves** (Claude, Cursor and others, through Settings → Your tools). The member chooses and authorizes them; they read the member's own data, and can post only if the member turns that on.
- **Sites behind proof links.** When a member adds a link from Google Docs, GitHub, YouTube and similar, Brazework asks that site for the page's title as a stranger would. Only the link is sent.
- **Bitwarden, Linear, Google Workspace:** the founders' own tools for passwords, work tracking and email. No member data is copied into them. *(Exception: in-app feedback a member submits is filed in Linear. **[Founders: confirm]** it's worth listing.)*

## Where data is stored

**[Founders: confirm]** the Supabase project region and the Vercel function region (schools will ask whether data stays in the United States). It isn't recorded in the repo.
