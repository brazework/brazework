# Brazework Demo University

A whole school to show on a sales call: log in as the dean, the professor or a student and walk the loop.
Made-up people and work, built by `web/e2e/demo-university.sh` (people) and `web/e2e/demo-university.sql`
(everything else).

## What's in it

| Who | Email | What to show |
| --- | --- | --- |
| Dean (the school's admin) | `dean@<domain>` | School: the school's numbers, then its analytics (signed work week by week, where pick a week to see what was signed, classes with signed work, where work gets signed, who signs), the sponsors engaged, every class, the evidence export (what was signed, by whom, with the proof; Eli's private milestone comes as "Private milestone" with no details), the public showcase (Public showcase, top right), clubs asking to be verified, faculty and the school's structure |
| Professor | `prof@<domain>` | ME 410 · Capstone Design: two milestones waiting to sign, signed right on the class page; the class pulse (the term week by week, students with signed work, time to sign, each student's work); both project groups with what's signed and waiting; who isn't on a project yet; the roster |
| Teaching assistant | `ta@<domain>` | The same class as staff: signs milestones too |
| Students | `ava`, `ben`, `cleo`, `dev`, `eli`, `fay` `@<domain>` | Their group's project, its milestones (signed, or waiting for the professor), the one next step, their own analytics (Your record on School, Your progress on the class), signed work on their record, the robotics club |

The class is mid-semester, with ten weeks of signed work behind it (proposals, reviews, tests): the
greenhouse team has a sensor calibration waiting and the stair-climber team has Dev's 12-stair climb
waiting. The robotics club has three milestones its officer signed; it counts as a verified club only
on a real school domain (`.edu`), so on `demo.brazework.test` it stays unverified. To see the club side
locally, run it with `DEMO_DOMAIN=demo.brazework.edu` too (local only; nothing is emailed). No grades,
quizzes or attendance: Brazework sits beside the school's LMS (BRA-12).

The public showcase is `/showcase/<domain>`, signed out: what students made public and someone signed,
for admissions, families and donors. It leaves out Eli's hub inspection, which he keeps private.

Each team has a capstone sponsor (BRA-32): Hartwell Growers sponsors the greenhouse vent and signed off
its walk-through by email, with no account (the signature reads "Maria Hartwell, Operations Manager ·
hartwellgrowers.example (company not verified)"); Kinetic Mobility follows the stair-climber team. The
project page shows the sponsor, the class page and the dean's school page show "Sponsors engaged" (company
names and counts only, never the work). The sponsors' addresses are `.example`, so nothing is ever emailed.

The demo loop: log in as Dev, see the climb waiting for Professor Ruiz; log in as the professor, sign it
on the class page; back as Dev, it's signed and on his record; as the dean, it counts on the school page
and is in the evidence export.

## Run it locally (today)

```bash
cd web && e2e/local-supabase.sh up && e2e/demo-university.sh
```

The domain is `demo.brazework.test` and the password is the local test one. Point `npm run dev` at the
local stack to click through it. Running it again rebuilds the class and club.

## Host it for sales calls (when we have the domain)

Never production. A demo school lives in its own Supabase project, so nothing in it can reach real
students or their work.

1. **Domain.** Pick the demo domain (for example `demo.brazework.com`) and point a Vercel project at
   it (a second project, not `forge-app`).
2. **A demo Supabase project.** New project in the Brazework org, named `brazework-demo`. Apply every
   step in `supabase/order.txt` in order (the same way CI builds a fresh database).
3. **Seed it**, from `web/` (the script refuses the production project in `web/.env.local`):

   ```bash
   DEMO_URL=https://<demo-ref>.supabase.co DEMO_ANON=<demo anon key> \
   DEMO_DB_URL=<demo database connection string> DEMO_DOMAIN=demo.brazework.com \
   DEMO_PASSWORD=<a new password> e2e/demo-university.sh
   ```

4. **The demo site.** Set the Vercel project's Supabase variables to the demo project's, deploy main.
5. **Before each call**, run step 3 again: it rebuilds the course, so every demo starts from the same
   mid-semester state.

Keep the demo password in the founders' password manager, never in the repo or a doc.
