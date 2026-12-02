# Brazework Demo University

A whole school to show on a sales call: log in as the dean, the professor or a student and walk the loop.
Made-up people and work, built by `web/e2e/demo-university.sh` (people) and `web/e2e/demo-university.sql`
(everything else).

## What's in it

A school set up the way Brazework works today: it keeps the verified record of student work, alongside the
school's own learning system. No courses, grades, quizzes or attendance (decided 2026-11-29).

| Who | Email | What to show |
| --- | --- | --- |
| Campus admin (provost's office) | `campus@<domain>` | Your school: every college and department (**Admins and structure**), who runs each, and adding a dean. **Clubs asking to be verified**: the Entrepreneurship Society, waiting to be placed in a college. The department-chair setting. |
| Dean, College of Engineering | `dean@<domain>` | The same page, scoped: only Engineering and its departments, never the School of Business. Formula SAE waiting for the dean to verify (a week old, so its reminder is due). Engineering's numbers: the capstone class, the verified Robotics club, students and verified work; signed work week by week (pick a week to see what was signed), the sponsors engaged, and the evidence export (Eli's private milestone comes as "Private milestone" with no details). |
| Professor | `prof@<domain>` | ME 410 · Capstone Design: two sponsored projects with a term of signed work, results she and the TA signed, and two results waiting for her signature, signed right on the class page. |
| Teaching assistant | `ta@<domain>` | The same class as staff; a result he signed. |
| Students | `ava`, `ben`, `cleo`, `dev`, `eli`, `fay` `@<domain>` | Verified class and club work on their record. Fay runs Robotics (a verified "Brazework Demo University club"), Ben runs Formula SAE and Cleo the Entrepreneurship Society (both waiting). |

The class is mid-semester, with ten weeks of signed work behind it (proposals, reviews, tests): the
greenhouse team has a sensor calibration waiting and the stair-climber team has Dev's 12-stair climb
waiting.

The public showcase is `/showcase/<domain>`, signed out (the campus admin's School page links it, top
right): what students made public and someone signed, for admissions, families and donors. It leaves out
Eli's hub inspection, which he keeps private.

Each team has a capstone sponsor (BRA-32): Hartwell Growers sponsors the greenhouse vent and signed off
its walk-through by email, with no account (the signature reads "Maria Hartwell, Operations Manager ·
hartwellgrowers.example (company not verified)", and the class page shows it as signed by the sponsor);
Kinetic Mobility follows the stair-climber team. The project page shows the sponsor; the class page and
the school page show "Sponsors engaged" (company names and counts only, never the work). The sponsors'
addresses are `.example`, so nothing is ever emailed.

**A good order for a call:** sign in as the dean first (what a college sees, and verifying Formula SAE),
then the campus admin (the whole school, placing the Entrepreneurship Society in the School of Business),
then a student's record (what employers and admissions see).

## Run it locally

Needs Docker (Docker Desktop or OrbStack). From `web/`:

```bash
npm run dev -- --school
```

That starts the private local database, builds Demo University and opens Brazework at
http://localhost:3000. The domain is `demo.example.edu` (`example.edu` is reserved, so no real school or
inbox is ever on it) and the password is the local test one. Emails go to the local outbox at
http://localhost:3000/dev/outbox. Running it again rebuilds the colleges, class, clubs and requests.

## Host it for sales calls (Linear BRA-31)

Never production, never staging. A demo school lives in its own Supabase project, so nothing in it can
reach real students. `.github/workflows/demo-reset.yml` keeps it ready: every night (and from Run
workflow before a call) it checks its settings point at the demo project and nothing else, applies any
new database steps, and rebuilds Demo University. Until `DEMO_PROJECT_REF` is set, the nightly run skips
itself; Run workflow says what's missing.

**What a reset puts back, and what it leaves.** It rebuilds the school's colleges, departments and
admins, the capstone class with its projects and signed work, the three clubs and their requests to be
verified, the demo people's headlines, and their password (`DEMO_PASSWORD`). Everything else a visitor
did stays until the project is made again: posts and comments outside the class and clubs, messages,
follows, notifications, projects or clubs they made, and other profile changes. Run it again before a
call if the demo was used since last night.

1. **A demo Supabase project.** In the Supabase organization **Forge DEV** (production's, on Pro; see
   [accounts.md](accounts.md)), a new project named `brazework-demo` (about $10 a month of compute).
   Leave its database empty: the first run builds it. Note its ref, its anon and service-role keys,
   and its **Session pooler** connection string (Connect → Session pooler):
   `postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres`. Not the
   direct connection: that one is IPv6 only, and GitHub's runners have no IPv6.
2. **A token for it.** A Supabase access token scoped to the demo project only (Account → Access
   Tokens), so the nightly run never holds the token that can change production.
3. **GitHub settings** (Settings → Secrets and variables → Actions):
   - variables `DEMO_PROJECT_REF` (the ref) and `DEMO_DOMAIN` (`demo.example.edu`)
   - secrets `DEMO_URL` (exactly `https://<ref>.supabase.co`), `DEMO_ANON` (anon key),
     `DEMO_SERVICE_KEY` (service-role key), `DEMO_DB_URL` (the Session pooler string), `DEMO_PASSWORD`
     (a new password for the demo people) and `SUPABASE_DEMO_TOKEN` (the scoped token)

   The run refuses to start if the ref is production's or staging's, if `DEMO_URL` isn't that ref's
   address, if `DEMO_DB_URL` doesn't contain the ref, or if any of these is empty.
4. **Run "Demo University (hosted)"** from the Actions tab. On an empty project it applies every step
   in `supabase/order.txt` in order, as CI builds a fresh database (the health check behind Database
   steps doesn't track the oldest steps, so that alone can't build one from nothing); after that,
   Database steps keeps it current. Then it adds the demo people through Auth's admin API (confirmed,
   so no email goes out), seeds the school, and signs in as `campus@` to prove the password works. If
   the first build stops on a step, the log says which and why. Each step runs in its own transaction,
   so nothing is half-applied: after the fix, the next run carries on through Database steps, unless it
   stopped before `reports` (line 24 of `order.txt`, the last step with no health-check row): once
   `profiles` exists the build is skipped, and Database steps can't add those. Then make the demo
   project again (it holds nothing yet).
5. **The demo site.** A second Vercel project (not `forge-app`) on main, with its Supabase variables set
   to the demo project's and no email key, so the app itself sends nothing. Point the demo domain (for
   example `demo.brazework.com`) at it.
6. **Supabase's own emails.** Sign-up confirmations, password resets and sign-in codes come from the
   demo project's Auth, not the app. Leave custom SMTP off there (never copy production's): Supabase's
   built-in sender only delivers to the project's team members, and the demo addresses are on
   `example.edu`, so nothing reaches anyone. That also means "Forgot password?" and sign-in codes don't
   work on the demo; use the password.

To seed it by hand instead, from `web/` (the script refuses production and staging by project ref in
any letter case, and the project `web/.env.local` points at). `DEMO_URL`, `DEMO_DB_URL` or `GITHUB_ACTIONS` makes it
a hosted run, which needs all six values:

```bash
DEMO_URL=https://<demo-ref>.supabase.co DEMO_ANON=<demo anon key> DEMO_SERVICE_KEY=<demo service-role key> \
DEMO_DB_URL=<demo Session pooler string> DEMO_DOMAIN=demo.example.edu \
DEMO_PASSWORD=<the demo password> e2e/demo-university.sh
```

Keep the demo password and keys in the founders' password manager, never in the repo or a doc.
