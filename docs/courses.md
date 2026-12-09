# Brazework Courses

A school's course platform, built around the projects and the verified record. It does what Blackboard
and Canvas do for a course, so a professor can move a course over completely. Then it does what they
can't: teams, project milestones verified as they're graded, ABET evidence collected as faculty grade,
and work that stays with the student after the course. Why we built it, and how it sells, is in
[strategy.md](strategy.md) under "Brazework Courses".

Every class (a community of type `class`) has a Course at `/c/<class>/course`. Staff are the class's
faculty (owner, admin) and teaching assistants (moderator). Students see only what's published.

## What's in it

| | What | Built in |
| --- | --- | --- |
| Modules | Pages, links, files and LTI tools, each module a draft until published | `supabase/courses.sql`, `courses-c.sql` |
| Assignments | Due date, points, a rubric whose rows can carry an ABET outcome, individual or group work, hand-ins as a file, link, text or project milestone | `courses.sql` |
| Grading | By rubric row or one score, feedback, release now or later, a whole group at once; grading a milestone can verify it onto the student's record | `courses.sql` |
| Gradebook | Per student, per assignment, totals of graded work, Missing and late marks, CSV for the registrar | `courses.sql`, `web/src/lib/course-math.ts` |
| Announcements | To the class, with a notification each | `courses.sql` |
| Quizzes | One answer, several answers, a number with a tolerance, short answers; the key is hidden from students; marked on hand-in | `courses-b.sql` |
| Attendance | Sessions with a check-in code only staff can read; present, late, absent, excused | `courses-b.sql` |
| Extensions and accommodations | A later due date for one student, or extra days on everything; lateness and quiz closing use each student's own date | `courses-b.sql` |
| Peer evaluation | Each student rates each teammate on group work; only staff read them | `courses-b.sql` |
| ABET outcomes | Attainment by outcome for the course (staff) and the school (admins), aggregates only, with a CSV | `courses-b.sql` |
| Discussions | Threads per course or module, replies, pinning; the author hears about replies | `courses-c.sql` |
| Import | A Canvas, Blackboard, Moodle or D2L course exported as Common Cartridge (.imscc) comes in as drafts | `web/src/lib/cartridge.ts` |
| Roster sync | The student information system's OneRoster 1.1 CSV makes each class for its teacher with its roster | `courses-c.sql`, `web/src/lib/oneroster.ts` |
| Single sign-on | "Sign in with your school" over SAML, per school | `web/src/app/auth/sso`, [single-sign-on.md](single-sign-on.md) |
| LTI 1.3 | Publisher tools launch from a module, with Brazework as the platform | `courses-c.sql`, `web/src/lib/lti.ts`, [lti.md](lti.md) |
| Torch | Writes quizzes, drafts assignments, announcements, extensions and attendance as cards the professor confirms; never grades | `web/src/lib/copilot-tools.ts` |
| Accessibility | WCAG 2.1 AA, checked on every change | [accessibility.md](accessibility.md) |

## Privacy (FERPA)

- A grade is read by the course's staff, and by the student once it's released. Nobody else.
- The school's admins see counts and ABET aggregates, never a name next to a grade. Outcome rows need
  three or more students assessed.
- Quiz keys, check-in codes, accommodations, extensions and peer ratings are staff-only (the student
  sees their own accommodation and extensions, and the ratings they gave).
- Every table has the "members only" policy; each step has a SQL test in `supabase/tests/`.

## For a professor moving a course

1. Export it from Canvas (Settings, Export Course Content, Course) or Blackboard (Export Package, Common
   Cartridge), then **Import a course** on the Modules tab. Everything arrives as drafts.
2. Quizzes don't import (the formats differ too much); rebuild them with the quiz editor, or ask Torch
   to write one from the week's material.
3. Check each module and publish it. Students are told when an assignment is posted.

## For a school's admin

- **Faculty**: the faculty list on Your school (or let roster sync add every teacher).
- **Roster sync**: each term (and after add/drop), choose the OneRoster CSVs on Your school. Classes are
  made or updated for their teachers; a teacher without an account gets theirs on first sign-in.
- **Single sign-on**: send us your SAML metadata URL ([single-sign-on.md](single-sign-on.md)).
- **Evidence**: Your school has the verified-work export and the ABET outcomes export.

## Tests

- Database: `supabase/tests/courses.test.sql`, `courses-b.test.sql`, `courses-c.test.sql`.
- Unit: `web/tests/course-math.test.ts`, `oneroster.test.ts`, `lti.test.ts`, `torch-courses.test.ts`.
- End to end: `web/e2e/zs-courses.cjs` (the course loop), `zu-courses-b.cjs` (quizzes, attendance,
  peer ratings, accommodations), `zv-courses-c.cjs` (discussions, import, roster sync, single sign-on,
  an LTI launch verified against the published keys), `zw-accessibility.cjs` (axe, WCAG 2.1 AA).

## Not yet

- LTI Deep Linking and grade passback (Assignment and Grade Services): tools launch today, but their
  scores don't flow back into the gradebook.
- Importing quizzes (QTI) and files from a cartridge.
- Roster sync over the OneRoster REST API (CSV today), on a schedule.
- A formal VPAT from an outside auditor ([accessibility.md](accessibility.md) is our own report).
- The mobile app.
