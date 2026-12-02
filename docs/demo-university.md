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

## Host it for sales calls (when we have the domain)

Never production. A demo school lives in its own Supabase project, so nothing in it can reach real
students or real grades.

1. **Domain.** Pick the demo domain (for example `demo.brazework.com`) and point a Vercel project at
   it (a second project, not `forge-app`).
2. **A demo Supabase project.** New project in the Brazework org, named `brazework-demo`. Apply every
   step in `supabase/order.txt` in order (the same way CI builds a fresh database).
3. **Seed it**, from `web/` (the script refuses the production project in `web/.env.local`):

   ```bash
   DEMO_URL=https://<demo-ref>.supabase.co DEMO_ANON=<demo anon key> \
   DEMO_DB_URL=<demo database connection string> DEMO_DOMAIN=demo.example.edu \
   DEMO_PASSWORD=<a new password> e2e/demo-university.sh
   ```

4. **The demo site.** Set the Vercel project's Supabase variables to the demo project's, deploy main.
5. **Before each call**, run step 3 again: it rebuilds the colleges, class, clubs and requests, so every
   demo starts from the same state.

Keep the demo password in the founders' password manager, never in the repo or a doc.
