# Student data agreement (FERPA): template

> **Draft: have counsel review before signing.** This is a starting point written by the founders with AI help, not legal advice. Many schools will send their own data privacy agreement instead; if so, use theirs and check it against the commitments here. Before signing, clear every **[Founders: confirm]** and fill every `[bracket]`.

**Between** `[School legal name]` ("the School") **and** Brazework, Inc., a Delaware corporation ("Brazework").
**For** the `[course or department]` pilot, `[term, e.g. Spring 2027]`, under order or PO `[number]`.
**Effective** `[date]` until the end of the pilot term plus the wind-down in section 7.

## 1. Brazework acts as a school official

The School designates Brazework as a **school official with a legitimate educational interest** under FERPA (34 CFR 99.31(a)(1)(i)(B)). Brazework performs a service the School would otherwise do with its own staff: keeping a record of students' project work and of the faculty, sponsors and club officers who verify it. Brazework:

- is under the School's direct control for its use and maintenance of education records it receives under this agreement;
- uses them only for the purposes in section 2;
- doesn't disclose them to anyone except as this agreement allows (section 6) or as the law requires, and then tells the School first where the law allows.

## 2. What data, and why

| Data | Where it comes from | Why Brazework needs it |
|---|---|---|
| Faculty names, titles and school emails | The School's admins (the faculty list) | So only faculty can start a class and sign work in it |
| Class roster: student school emails | Faculty (a CSV of emails) | So students on the roster join the class when they sign up, and nobody else can |
| Student profile: name, school email, birthday (to check 18+), graduation year, and what they choose to add | The student | To run their account |
| Projects, milestones, evidence links and files, updates, messages | The student and their team | The record of the work, which is the service |
| Verifications: who signed, their role, when, and what they say they saw | Faculty, sponsors, club officers | So the work is verified by the people who saw it |
| Sign-in and security data: sessions, sign-in times | Created by use | To keep accounts secure |

Brazework does **not** take grades, transcripts or anything from the School's student information system, registrar or LMS. Nothing about a student comes from a school system except the roster email in this table.

## 3. No sale, no advertising, no profiling

Brazework will not:

- **sell** student data, or rent, trade or license it;
- use it for **targeted advertising**, or show ads to students;
- build a profile of a student for any purpose other than the service the student and School asked for;
- use it to **monitor or rate staff**. Brazework does not sell monitoring of faculty or staff;
- use it to train AI models. *(When a student uses Torch, Brazework's AI assistant, their request and the data needed to answer it are sent to Anthropic to generate the reply: see the [subprocessor list](subprocessors.md). **[Founders: confirm]** Anthropic's commercial API terms don't allow training on that data, and cite them here.)*

Companies on Brazework see a student's work only if the student made it public, and messages from companies land in the student's Requests, where the student chooses whether to reply.

## 4. The student owns their record

- **Students own what they create:** projects, milestones, evidence, updates and messages (Terms: "Your work stays yours").
- **Students choose what's public.** New milestones are private by default.
- **After graduation the record stays with the student.** A student can move their sign-in from the school email to a personal email (Settings → Account); their profile, projects and verified work are tied to their account, not their email, so they keep all of it.
- **Students can download** everything they've put on Brazework as a JSON file (Settings) and **delete their account** at any time.
- **What the School sees:** the School's admins see counts and an evidence export of verified milestones in the School's classes and verified clubs: the student, project, milestone, verifier and evidence. **[Founders: confirm]** PR #350 is merged before this agreement is signed: it lists a milestone the student marked private as "Private milestone", with no title, details or evidence. Until it merges, the export includes private milestones' content.

## 5. Deletion

- **On a student's request:** a student deletes their own account in Settings. That removes their profile and everything they authored (posts, projects, milestones, messages, memberships) and their photo and video uploads. The verification log keeps its entries for actions the student took, with their ID removed, so clubs' history stays consistent (`supabase/account.sql`). **[Founders: confirm]** files in the project-files store are also removed (the account deletion code clears the student's photo and video folder only).
- **On the School's request**, within `[30]` days: Brazework deletes the roster, faculty list and class data the School supplied, and removes the School's admin access.
- **At the end of the term**, unless the School renews: Brazework deletes the class rosters (including emails of students who never joined) and the faculty list, and ends the School admins' access, within `[30]` days after the wind-down in section 7. This is done by hand by a founder today, not automatically. **[Founders: confirm]** the window.
- **What deletion doesn't touch:** a student's own account and record, which belong to the student (section 4). The School can ask the student; it can't delete them.
- **Backups:** deleted data leaves the daily database backups as they expire (kept 7 days on Supabase Pro; **[Founders: confirm]**).
- Brazework confirms each deletion in writing on request.

## 6. Who else handles the data

Brazework uses the subprocessors in the [subprocessor list](subprocessors.md) (hosting, database, email, and AI only when a student uses it). Each gets only what its job needs. Brazework:

- binds each one to confidentiality and security terms at least as protective as this agreement (**[Founders: confirm]** each provider's data processing terms are accepted);
- tells the School `[30]` days before adding a subprocessor that receives student data, so the School can object.

## 7. Wind-down

At the end of the term the School has `[30]` days to download its evidence export. Brazework then follows section 5.

## 8. Security

Brazework keeps reasonable administrative, technical and physical safeguards, described in the [security summary](security-summary.md): row-level security on every table, HTTPS only, encryption at rest by its hosting providers, production access limited to the two founders, and every change tested before it ships.

## 9. Breach notice

If Brazework confirms unauthorized access to the School's student data, it will:

- tell the School's contact below **without undue delay, and within 72 hours** of confirming it (**[Founders and counsel: confirm]** the window; some states set their own);
- say what happened, what data and which students, what Brazework has done, and who to talk to;
- cooperate with the School's investigation and any notices the law requires, and cover the cost of notices caused by Brazework's breach (**[counsel: confirm]**).

## 10. Other terms

- Brazework's [Terms](https://brazework.com/terms) and [Privacy](https://brazework.com/privacy) pages apply to members. Where they conflict with this agreement for the School's student data, this agreement wins.
- Pricing is per school, never per club or student: this pilot is **$1,500** for the term (order `[number]`).
- Governing law: `[the School's state; public schools usually require their own]`.

## Contacts and signatures

| | Brazework, Inc. | `[School]` |
|---|---|---|
| Name, title | `[Founder name]`, `[title]` **[Founders: confirm who signs]** | |
| Privacy and security contact | hello@brazework.com **[Founders: confirm or create security@]** | |
| Address | `[Business address]` **[Founders: confirm]** | |
| Signature and date | | |
