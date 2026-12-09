# Brazework build plan: one loop

> Join a club → post what you're building → your club verifies it → it becomes proof on your profile → companies find you.

Based on [current-state.md](current-state.md) (the map of what exists). Work goes phase by phase in small commits, never pushed without asking. ✅ exists, 🟡 partly, ⬜ to build.

## Decisions (founders, 2026-11-09)

1. **Landing:** keep the majors out (no fields section).
2. **Universities:** later. Companies pay first; universities come off the landing's audiences and pricing for now (Phase 8).
3. **Production test data:** `supabase/maintenance/remove-test-data.sql` is ready; someone with SQL Editor access runs the preview, then the delete.

## Phase 1: clean up and simplify

- ✅ Test-data cleanup script (preview + transactional delete) and a local-only demo seed (`web/scripts/seed-demo.cjs`, refuses non-local targets).
- ✅ Five-item navigation: **Home, Clubs, Projects, Messages, Profile** (desktop sidebar and phone tab bar), commit 42f2005. No route was removed, so nothing needs a redirect; secondary pages sit in a "More" group.
  - Events → inside Clubs (tab) and a "Coming up" panel on Home.
  - Notifications → bell on Home; Saved → a Home tab.
  - Network → search (people and clubs) in the top bar (search bar already exists).
  - Dashboard → Profile's private analytics tab.
  - Copilot page → Ember button + command palette (`/` or ⌘K).
  - Redirects: `/dashboard`, `/analytics`, `/network`, `/saved`, `/copilot` (and keep `/events`, `/notifications` reachable).
- ✅ Project at the center (commit 9d3315d): composer asks "Which project?" first, then optionally a club; `supabase/project-posts.sql` (step 16) allows both on one post. Ember palette replacing the Copilot page moves to Phase 6.

## Phase 2: the student flow

- ✅ Sign-up with school email + fields, enforced in the database too (`signup-rules.sql`, step 25).
- ✅ Onboarding checklist on Home until done: club → project → first update → request verification → verified (c6abefa).
- ✅ "Find your club" before the feed: onboarding step 2 (`/onboarding/club`) suggests clubs by field and topics, with search, start-your-club and skip; invite links join you directly.
- ✅ Projects with photos, a specs table (`project-specs.sql`, step 29), a team (owner adds teammates from their clubs) and GitHub import via Ember.
- ✅ Weekly nudge in-app: "Your week" on Home (what's waiting on you first, what happened in your clubs, one next step such as a quiet project); folds like every rail card. Tests: `web/tests/week.test.ts`, e2e step in `c-messages-projects.cjs`.
- ✅ Weekly email digest (`email-digest.sql`, step 30; `/api/cron/digest`): the same items as Your week, skipped when empty, once per week per member, off switch in Settings → Email. Resend sends it once `RESEND_API_KEY` is set; until then it's a dry run. Tests: `digest.test.ts`, `email.test.ts`, SQL, e2e (d).
- ✅ Profile = proof: verified count, clubs, challenge wins, featured project, per-project timeline; public/private per project and per milestone (milestones are private until shown).

## Phase 3: verification (the core)

Exists: officer-only `review_milestone()`, no self-verification, optional single https link, pending → verified/declined.

To build:
- ✅ Statuses `draft | pending | verified | refused | revoked | disputed`; append-only `verification_events` log.
- ✅ Evidence required (photo, video, file, commit link or a club event); no evidence, no badge.
- ✅ Verifier can't be on the project team; 1–2 verifiers per club (config).
- ✅ Badge shows verifier, role, club, date.
- ✅ Per-officer weekly limit (config) and an outlier flag to an admin queue.
- ✅ Revocation with a reason; disputes → club owner → Brazework admin.
- ✅ Verified milestones survive the author leaving the club; officers lose verifying power when the role ends.
- ✅ Verified-club badge on club pages (`club_is_verified()`: a school-email officer and enough members with verified work). Possible duplicate clubs are flagged to `/admin`'s review queue (`club-duplicates.sql`, step 27).
- ✅ Tests for every rule.

## Phase 4: club leader flow

- ✅ Create and claim a club: roles (owner/admin/moderator/helper/member), invite links, and claiming a club someone else started (role + proof, decided by a Brazework admin on `/admin`; the old owner stays a member) (`club-claims.sql`, step 35; SQL and e2e tests).
- ✅ Import events from Google Calendar, Outlook or Apple Calendar (`.ics` file, parsed in the browser with time zones and all-day events; pick which to bring; same checks as a hand-made event). Tests: `web/tests/ics.test.ts`, e2e step in `b-clubs-events.cjs`.
- ⬜ Import members (CSV/email list): needs an email sender for invitations.
- ✅ Club home as a to-do list for officers (verify queue incl. disputes, join requests, held posts, next event).
- ✖️ Discord bridge: removed (FIX-92). Clubs announce on Brazework; work comes in from GitHub and members' AI tools.
- ✅ Weekly club report (Manage → This week) and a shareable semester report for sponsors at `/r/<link>` (`club-reports.sql`, step 28): events, public verified work, challenge wins; public information only; revocable.
- ✅ Officer handoff at end of term: `club-handoff.sql` (step 18), "Hand off" tab, SQL and e2e tests.

## Phase 5: company flow

- ✅ Organizations register by work email; free email domains are refused and the email domain must match the website (`create_organization()` in events.sql).
- ✅ Find builders (`/talent`, verified companies and schools): search by skills and verified work, club, open-to and verified count; public verified milestones only, ranking tested (`web/tests/talent.test.ts`). Graduation year: optional, asked at onboarding and in Settings, shown on profiles, and a class-year filter (`grad-year.sql`, step 34).
- ✅ Messages land in Requests; company and school admins have a weekly request cap (`limit_org_requests_per_week`). Tier limits ⬜.
- ✅ Sponsored challenges end to end (`challenges.sql`, step 21): draft → sponsored (paid or Brazework-approved pilot) → open → judging → winners; SQL tests and e2e `h-challenges.cjs`.
- ✅ `web/src/lib/billing.ts`: provider interface, Stripe Checkout over REST (on only with `STRIPE_SECRET_KEY` + `STRIPE_PRICE_CHALLENGE`/`STRIPE_PRICE_TALENT`), otherwise a pilot request; tests in `web/tests/billing.test.ts`. Stripe webhook `/api/billing/webhook` (signature-checked, idempotent) marks sponsorships paid; needs `STRIPE_WEBHOOK_SECRET` and `SUPABASE_SERVICE_ROLE_KEY`.
- ✅ Company events beside club events, labelled "Verified company" / "Verified school" / "Club event".

## Phase 6: Ember

- ✅ Approve-first cards (`propose_*`), tool calls shown, facts from tools.
- ✅ Ember in the ⌘K command palette and sidebar (type a request, it opens Ember with it); contextual entry points on Events ("Plan it with Ember") and Projects (GitHub import).
- ✅ Tests proving Ember can't write without an Approve tap and can never verify (web/tests, `npm test`).
- 🟡 Torch (the assistant, renamed from Ember) follows a job through ([spec](superpowers/specs/2026-11-26-ember-follow-through-design.md)). ✅ Torch hears what happened to its cards (confirmed, dismissed, refused), the Ask Torch bar keeps its thread and saves it from the second turn, and an answer cut off for length says so (`lib/ember-thread.ts`; tests `ember-thread`, `ember-agent`, `ember-bar`). ⬜ Choice buttons. ⬜ Carrying on after a yes (3 free follow turns per ask, one database step).

## Phase 7: trust and safety

- ✅ School emails: academic domains plus a `school_domains` list Brazework admins extend. "Request my school" from sign-up (`/request-school`, step 26), decided on `/admin`.
- ✅ Minimum age enforced in the database (`min_age` in `app_config`, 18 by default).
- ✅ "Brazework never pulls records from your school" stated next to Download my data and on the privacy page.
- ✅ Data export (JSON with links to your files) and account deletion (`account.sql`, step 20; SQL and e2e tests).
- ✅ Reports: posts, people, projects and challenges from the app (one Report dialog; the reported member never learns who reported); milestones, replies and messages in the database. Brazework admins resolve them on `/admin` (`reports-more.sql`, step 24; SQL tests and e2e).
- ✅ Blocking (block_user): stops messages, notifications and follows, and hides posts and replies both ways, even in a shared club (`blocking-content.sql`, step 32; SQL tests). Club moderators still see everything in their club.
- ✅ Rate limits (`rate-limits.sql`, step 23) on posts, replies, messages, message requests and milestone submissions, tunable in `app_config`; SQL tests. Sign-ups are limited by Supabase Auth's own settings.
- ✅ Plain-language privacy page (`/privacy`).
- ✅ Accessibility: photos without a description get an "Add description" prompt before posting (screen-reader text). Videos take captions (a .vtt or .srt file, shown with a CC button, on by default) and a transcript (shown under the video) (`video-captions.sql`, step 36; SQL, unit and e2e tests).

## Phase 8: landing (after decision 1)

- ✅ Live traction strip from the database, zeros hidden.
- ✅ Founders section: fill `FOUNDERS` in `web/src/components/landing/founders.tsx`; hidden until then.
- ✅ Example data labelled "Example".
- ✅ Re-check every "Why now" source opens and matches (the "3x applications" claim wasn't in its source: replaced with Greenhouse's 91% finding).
- ✅ One primary CTA per audience: Students "Create your profile", Clubs "Bring your club", Companies "Sponsor a challenge".

## Phase 9: metrics

- ✅ `/admin` (Brazework admins, `admin-metrics.sql`, step 22): weekly active, the loop as a funnel, submitted vs verified and median time to verify, active clubs and handoffs, companies, challenges and sponsorships, plus the sponsorship approvals and review queue. ✅ Retention by weekly sign-up cohort and the company reply rate (share of company conversations students answer, and how fast), on `/admin` (`admin-retention.sql`, step 33; SQL tests).

## Phase 10: schools and Brazework Courses (founders, 2026-11-26)

The school is the customer ([strategy.md](strategy.md)); students, clubs and signers never pay.

- ✅ The school portal (`school-portal.sql`): placement by school email, the faculty list, classes and rosters, class projects verified by faculty, the school's numbers and the evidence export.
- ✅ Courses, phase A (`courses.sql`): modules, assignments with ABET-tagged rubrics, hand-ins (including milestones), private grading and release, the gradebook and its CSV, announcements, Due next.
- ✅ Courses, phase B (`courses-b.sql`): quizzes with a hidden key, attendance by check-in code, extensions and accommodations, peer evaluation, ABET attainment for the course and the school. Torch writes quizzes and drafts course work for the professor to confirm.
- ✅ Courses, phase C (`courses-c.sql`): discussions, Common Cartridge import from Canvas and Blackboard, OneRoster roster sync, SAML single sign-on per school, LTI 1.3 tool launches, WCAG 2.1 AA checked on every change.
- ✅ Brazework Demo University ([demo-university.md](demo-university.md)): a seeded school for sales calls, local today; hosted once there's a domain.
- ⬜ LTI grade passback and Deep Linking; importing quizzes; a scheduled OneRoster API sync; an outside VPAT audit; the mobile app.

Everything about Courses, with where each part lives and its tests: [courses.md](courses.md).

## Deliverables at the end

`docs/yc-readiness.md` (built / stubbed / needs the real world) and `docs/demo.md` (3-minute demo of the loop on seed data).
