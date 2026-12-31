# Procurement pack

What a school's IT, privacy and purchasing offices ask for before a Brazework pilot, ready to send the same day they ask. Linear **BRA-30**, part of the first sale (BRA-27: a **$1,500** spring capstone pilot; [verified-work-data.md](../verified-work-data.md), item 0.3).

Drafted 1 December 2026 from the code and the repo as they are. **Not ready to send until a founder clears every [Founders: confirm] item below.**

## What's in it

| File | Who asks for it | What it is |
|---|---|---|
| [ferpa-data-agreement.md](ferpa-data-agreement.md) | Privacy office, counsel | A data agreement template: Brazework, Inc. as a FERPA "school official". **Draft: have counsel review before signing** |
| [security-summary.md](security-summary.md) | IT security | One page: hosting, row-level security, encryption, backups, sign-in, who has access, how changes ship, incident response |
| [hecvat-lite.md](hecvat-lite.md) | IT security | Answers to the common HECVAT Lite questions, to paste into the school's sheet |
| [accessibility.md](accessibility.md) | Accessibility office, purchasing | WCAG 2.1 AA as the target, how it's tested, known gaps; a VPAT can follow |
| [subprocessors.md](subprocessors.md) | Privacy office, IT | Every outside service that handles member data, what it gets and why |
| [w9-and-invoice.md](w9-and-invoice.md) | Purchasing, accounts payable | The steps to get paid and what's missing (the EIN). No numbers in the repo |

Also send the live pages: [Terms](https://brazework.com/terms) and [Privacy](https://brazework.com/privacy).

## How to use it

1. When a school asks, send the security summary and the subprocessor list first; they answer most questions on one read.
2. If the school sends a HECVAT, copy from `hecvat-lite.md`. If it sends its own data agreement, check it against the commitments in `ferpa-data-agreement.md` (no sale, no ads, student owns the record, deletion, breach notice) instead of insisting on ours.
3. Export a file as PDF (any Markdown viewer, or GitHub's page) and put the school's name and the date on it.

## Rules for keeping it true

- **Every line must be true of the product today.** When the code changes (sign-in methods, subprocessors, the school export, backups), change this pack in the same pull request.
- **Never claim a certification Brazework doesn't hold.** Brazework, Inc. holds none today.
- **Never put the EIN, bank details or any account number here.** The repo is public.
- Pricing is per school, never per club or student.

## [Founders: confirm] before sending

Grouped by where to look. Each is marked where it appears.

**Production settings** (Supabase and Vercel dashboards)
1. The Supabase project region and the Vercel function region (where data is stored).
2. Still on Supabase Pro with daily backups kept 7 days; whether point-in-time recovery is on.
3. Which sign-in providers are on in production. `infra/desired.json` (18 Nov) records Google, GitHub and LinkedIn as **off**; email and password, and email codes, are on.
4. Torch: `ANTHROPIC_API_KEY` is set in production (`docs/today.md` describes Torch as live; `infra/desired.json` doesn't list the key).
5. Sentry: whether `NEXT_PUBLIC_SENTRY_DSN` is set (it's off without it).
6. Vercel Web Analytics: whether it's switched on for the project.
7. The Brazework GitHub App's variables are set in production (repository backing).
8. Whether the uptime monitor (FIX-55) is live, so the 99.5% target is measured.
9. Log retention at Supabase and Vercel on the current plans.

**People and access**
10. Who holds production access today: Supabase organization owners and administrators, Vercel team members, GitHub `brazework` owners, and the rows in the in-app `forge_admins` table.
11. MFA is on for every founder account with production access (Supabase, Vercel, GitHub).
12. No breach in the last 3 years; no security or privacy training (or what there is).

**Providers' own terms** (their trust pages; don't quote until checked)
13. Encryption at rest for Supabase and Vercel, as their documentation states it today.
14. SOC 2 or similar report status for Supabase, Vercel, Resend and Anthropic, and that each one's data processing terms are accepted.
15. Anthropic's commercial API terms: no training on API data, and retention.
16. Whether in-app feedback filed into Linear should be listed as a subprocessor.

**Product facts to settle**
17. **PR #350 is merged** before a school relies on the evidence export. Today `school_evidence()` returns the title, details and proof of milestones a student marked private; #350 lists them as "Private milestone". The agreement and HECVAT say so until then.
18. Account deletion clears the student's photo and video folder, but not files in the `project-files` store (`web/src/lib/settings.ts`). Fix it, or say so in the agreement.
19. The end-of-term deletion (rosters, faculty list, school access) is done by hand today: agree the window (the draft says 30 days).
20. Whether any manual screen-reader or keyboard accessibility check has been done; the VPAT date to offer; the response time for accessibility reports.

**Company and legal**
21. Insurance: cyber liability or errors and omissions (likely none; some schools ask for a certificate).
22. Who signs for Brazework, Inc., their title, and the business mailing address.
23. A security contact: keep hello@brazework.com or create security@ (and billing@ for invoices).
24. The breach notice window (draft: 72 hours) and who pays for notices: counsel.
25. The W-9 tax classification Stripe Atlas set up, and whether sales tax applies to a pilot (an accountant).

## Not done in this pack (follow-ups)

- **The Terms page says "Card payments are handled by Stripe"**, but Stripe isn't live. True of the code path, not of today's operations; worth a wording change in `web/src/app/terms/page.tsx`.
- `docs/architecture.md` (last checked 10 November) still says changes push straight to `main` and database steps are pasted into the SQL Editor. Both changed: pull requests to a protected `main`, and `db-migrate.yml`. This pack follows `CONTRIBUTING.md` and the workflows.
