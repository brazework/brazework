# Product audit, December 2026: keep, merge or cut

> **Out of date on what the product is.** For that, read [product.md](product.md) (29 December 2026). This page is kept for December's keep, merge and cut decisions.

Written 2026-11-29 for Josh and Ian to decide on. **Nothing here has been removed.** Each cut or merge is a Linear issue in Backlog (team Brazework, project Brand & growth, assigned to Josh): BRA-12 to BRA-25.

## The test

On 2026-11-29 the founders decided two things ([strategy.md](strategy.md)). Brazework is not a learning platform: schools pay for a showcase of verified class and club work, for recruiting, and for capstone-sponsor connections (BRA-8). And it works with LinkedIn, not against it: verified work goes into the right LinkedIn section and links back to its `/v/<id>` page (BRA-10).

So each area is held to one question. Does it help:

- **(a) get work verified** by someone who saw it,
- **(b) show it off** (the school's showcase, the profile, LinkedIn), or
- **(c) get it seen** by schools, recruiters and capstone sponsors?

Social features LinkedIn already does well (a feed, follows, connections) are questioned first. Courses were already decided as going away.

## Usage: what /admin showed (2026-11-29, evening)

Read from `/admin` on brazework.com, signed in as a Brazework admin, without changing anything (`admin_metrics()`, `admin_launch_metrics()`, `admin_retention()`, `admin_torch_metrics()`). Nobody ran SQL against production.

| Number | Value |
|---|---|
| Members (all finished onboarding) | **6**: 2 joined the week of Oct 5, 1 of Oct 12, 1 of Nov 16, 2 of Nov 23 |
| Weekly active (posted, commented, messaged or added a milestone in 7 days) | **2** (33%) |
| In a club / has a project / has verified work | 5 / **1** / **0** |
| Clubs / active this week / handoffs | **1** / 0 / 0 |
| Milestones submitted / verified, last 30 days | 9 / 4 (median 0.3 h to verify). The funnel still shows 0 members with verified work and 0 signed results in each of the last 8 weeks, so those 4 were probably later revoked or removed test data. |
| Asks to sign (email or club), 30 days | 0 |
| Verified companies / companies that looked / wrote | **0** / 0 / 0 (90 days) |
| Students replying to companies | 0 conversations (90 days) |
| Challenges live / entries / sponsorships paid or pilot | **0** / **0** / **0** / **0** |
| Torch, last 7 days | **2** members, 6 questions (all on one day), 0 cards prepared or confirmed |
| Queues (sponsorships, school clubs, claims, school requests, reports, review) | all empty |

**What this means:** before the UHart pilot ([strategy.md](strategy.md), "Where we are"), production is the founders and a handful of early accounts. **No area has users to lose.** That makes every cut below cheap now and dearer later, and it means no verdict can rest on usage; they're judged against the test and the strategy. It also confirms two pre-checks: Challenges has nothing live or paid (BRA-17 can go ahead), and no school or company account exists yet, so no school's course data is at stake (BRA-12; still check the course tables are empty before the drop step).

`/admin` doesn't count use **per area** (posts on Home vs in clubs, follows, saves, chapters, study groups, goals, Pro reviews, courses). **BRA-25** adds a read-only `admin_area_usage()` for that, which matters once the pilot brings real members. The Usage column below gives today's number where `/admin` has one.

## Verdicts

Verdicts: **keep**, **merge into X**, **hide** (off the navigation, the page still answers old links), **cut**.

| Area | Usage (where to read it) | Test | Verdict | Why | What cutting or merging touches | Issue |
|---|---|---|---|---|---|---|
| **Projects** (`/projects`, `/projects/[id]`, milestones, verification) | 1 member with a project; 0 with verified work; 4 of 9 submitted verified in 30 days | a, b | **Keep** | The record itself. Every other area hangs off a project and its signed milestones. | n/a | |
| **Profile / record** (`/u/[id]`, `/profile`) | 0 members with verified work; 0 companies looked | b, c | **Keep** | The showcase a recruiter, school or LinkedIn link lands on. | n/a | |
| **Signed** (`/signed`, what you've signed) | not counted | a | **Keep** | Makes signing worth a professor's or coworker's time (recommendation letters, reviews). | n/a | |
| **School** (`/school`, the student portal) | No school set up; 0 school requests | a, b, c | **Keep** | It's what schools pay for: classes, faculty verification, the showcase, the evidence export. Its `outcomes` route goes with Courses. | `school/outcomes/route.ts` → BRA-12 | |
| **Org** (`/org`, official school and company accounts) | 0 verified companies or schools | c | **Keep** | Schools approve their clubs here; companies get set up for recruiting and sponsoring. Loses its Challenges links. | Challenge links → BRA-17 | |
| **Talent** (`/talent`, recruiter search) | 0 verified companies; 0 looked, 0 wrote | c | **Keep** | Recruiting is one of the three things a school pays for. | n/a | |
| **Clubs** (`/communities`, `/c/[id]` club page and Manage) | 1 club, 5 members in it; 0 active this week | a, c | **Keep** | Officers verify members' work; schools verify clubs. **Note:** `app/(app)/c` is the club page, and classes use it too (a class is a community of type `class`). Only its course layer goes. | n/a | |
| **Courses** (`/c/[id]/course/**`, `course-strip.tsx`, Torch's course tools) | Not on `/admin`; no school is set up, so likely empty. Check the tables before the drop step | none | **Cut** (decided 2026-11-29) | Learning-platform work. Classes, rosters, faculty and class projects stay: BRA-9 builds on them. | Routes `c/[id]/course/**`, `school/outcomes`; `lib/courses.ts`, `lib/course-math.ts`, `db-features` flag; Torch tools and prompt; course notification kinds; e2e `zs-courses`, `zu-courses-b`; SQL `courses.sql`, `courses-b.sql` stay in `order.txt`, then a new `courses-drop.sql` (Josh's yes; export any grades first, since they're FERPA data) | BRA-12 |
| **Home / feed** (`/feed`) | Not counted per area; 2 members active this week in any way | partly a | **Merge**: keep "what needs you" and signed work; cut the social stream | The verify inbox, drafts triage, next step and signed-work cards help (a). The ranked For you / Latest / Following stream, Discover strips and Trending and news are LinkedIn's game, and [strategy.md](strategy.md) names a feed without proof as the Polywork risk. | `feed/header.tsx` tabs, `stream.tsx` post list, `feed-list.tsx`, `post-card.tsx` on Home, `discover.tsx`, `trending-news.tsx`, the composer's Post mode, `lib/feed-rank.ts`; `feed-pages.sql` goes unused; e2e **`a-signup-post` (fast gate)**, `k-feed-budget`, `m-layout`, `zf-tour`, `lighthouserc` | BRA-13 |
| **Post** (`/post/[id]`) | not counted | b | **Keep** as the permalink for club posts and project updates | Club announcements and project updates still need a page to link to. | n/a | |
| **Dock** (message dock on Home) | not counted | none | **Cut** | A second inbox on the feed; Chats is one click away with the same badge. | `components/messages/dock.tsx`, `lib/dock.ts`, `feed/page.tsx`, `feed/rail.tsx`; e2e `f-dock` | BRA-14 |
| **Network** (`/network`: connections and follows) | not counted | none | **Cut** | A second connection graph competes with LinkedIn (BRA-10) and verifies nothing. | `network/**`, `components/network/connect-*`, Connect and Follow buttons on profiles, search and Messages; MCP `follow_person`; row-level security in messages and events reads `connections` and `follows` (`schema.sql`), so it needs a new policy step first (Josh's yes); e2e `zl-chats-look`, `lighthouserc` | BRA-15 |
| **Saved** (`/saved`) | not counted | none | **Cut** | Bookmarks for feed posts; off the navigation since 2026-11-26. | `saved/page.tsx`, the save button in `lib/posts.ts`, `places.ts`, `proxy.ts`; e2e `l-tools` | BRA-16 |
| **Challenges** (`/challenges`, sponsored prize challenges) | 0 live, 0 entries, 0 sponsorships paid or pilot | c, weakly | **Cut** (`/admin` checked: nothing live or paid) | Companies now come in as capstone sponsors and recruiters. A third way in splits a two-person team, and it's been off the navigation since 2026-11-26. | `challenges/**`, `lib/challenges.ts`, the `/admin` sponsorship panel, `/org` and profile links, a Torch tool; e2e `h-challenges`; `billing_requests` (same SQL file) **stays** for money requests | BRA-17 |
| **Chapters** (`/chapters/new`, `/n/[slug]`, the My chapter tab) | 1 club in all, so at most 1 chapter | weak | **Merge into Clubs** | Built to sell to national organizations; the school is the customer now. A chapter is a club with a national parent. | `chapters/new/**`, `start-chapter.tsx`, the My chapter tab, `places.ts`; `my_school()` in `chapters.sql` **stays** (the portal uses it); e2e `i-chapters` | BRA-18 |
| **Pro** (`/pro`, review queue for engineers) | not counted (`pro_reviews`) | a | **Merge into signing by email** | Signing by email (vouches) now covers coworkers, mentors and capstone sponsors with one link and no account. Two ways for a professional to sign is one too many. | `pro/**`, `lib/pro.ts`, `places.ts`, `nav-match.ts`, `proxy.ts`; e2e `j-pro`; existing sign-offs stay on profiles and in `/signed` | BRA-19 |
| **Study groups** (a club type, `study-leads.tsx`) | not counted (`study_leads`) | weak | **Cut** new ones; keep existing lines | Learning-platform territory, and a class is now the real thing. "Led a study group" is weak proof next to a professor's signature. | Create-form option, `study-leads.tsx`, `study-actions.ts`, Torch's study-group card, landing line; e2e `q-study`; tables stay | BRA-20 |
| **Goals** (path, next step, goal card) | not counted (`member_goals`) | c, one field of it | **Merge into the profile** as one "Looking for" line | Recruiters need to know someone wants an internship this summer. The path and coaching machinery doesn't verify or show anything. | `goal-card.tsx`, `feed-goal.ts`, goal parts of `week.ts`, `next-step.ts`, `progress.tsx`, Torch and MCP goal tools; e2e `p-goals` (trim), `zt-progress`, `za-triage` | BRA-21 |
| **Drafts** (`/drafts`) | not counted | a | **Merge into Torch's page** | The same drafts show in three places (here, Torch's page, Home's triage). Keep two. | `drafts/page.tsx` → redirect, links in triage, Torch, Settings → Your tools; e2e `l-tools`, `la-mcp-oauth`, `lb-mcp-card`, `za-triage`, `zd-review` | BRA-22 |
| **Dashboard** (`/dashboard`: Progress, Reach, Who looked) | not counted | b, c | **Merge**: keep Progress and Who looked, drop Reach | Who looked is recruiting signal. Reach (likes, followers, top posts) measures the social feed. | `dashboard/view.tsx`, `charts.tsx`; e2e `zt-progress`, `d-search-settings`, `ac-money` | BRA-23 |
| **Analytics** (`/analytics`) | n/a | n/a | **Keep** (a 12-line redirect to `/dashboard`) | Old links and emails. | n/a | |
| **Events** (`/events`, `/events/[id]`) | not counted (`events`, `event_rsvps`) | c, weakly | **Merge into Clubs**: events live on their club or class; drop the Events tab | A demo night or design review is where sponsors see work, and the club report counts events. A campus calendar competes with Presence and Engage, which schools already pay for. | `places.ts` tab and phone menu; `/events/[id]` and `.ics` stay; e2e **`b-clubs-events` (fast gate)** starts from the club page | BRA-24 |
| **Messages** (`/messages`: DMs, club and team chats) | 0 company conversations (90 days); 2 weekly active members in all | c | **Keep DMs; freeze group chats** | Recruiters and sponsors write to students: that's (c), and `/admin` measures it. Club and team chats are Discord's and GroupMe's ground; no new chat features until usage says otherwise. | Nothing now. Revisit group chats with BRA-25's numbers | |
| **Notifications** (`/notifications`) | not counted | a | **Keep** | Asks to sign, signatures that came in, and Who looked drive the loop. Loses course, follow and connection kinds with BRA-12 and BRA-15. | Via BRA-12, BRA-15 | |
| **Search** (`/search`) | not counted | c | **Keep**, narrowed | Finding a club, a classmate or a project. Loses its Connect and Follow buttons (BRA-15). | Via BRA-15 | |
| **Torch** (`/copilot`, the Ask bar, `lib/copilot*.ts`, `lib/ember-*.ts`) | 2 members, 6 questions in 7 days; 0 cards prepared | a | **Keep**, narrowed | Turns one sentence into a milestone and finds who should sign it: the fastest path to (a). Its course, study-group, goal and follow tools go with those areas. | Via BRA-12, 15, 20, 21, 22 | |
| **Settings** (`/settings`, Your tools) | n/a | b | **Keep** | LinkedIn on the profile, school email, AI tools (MCP). | n/a | |
| **GitHub backing** (`github.sql`, `backed.sql`, `approved-by.sql`, `projects/[id]/github-connect.tsx`, `api/github/*`) | not counted (`github_installations`, backed milestones) | a, c | **Keep** | Backed is the middle level of proof for software work, and `/talent` filters by it ("signed or backed"). | n/a | |
| **Admin** (`/admin`) | n/a | internal | **Keep** | Where usage is read; BRA-25 adds per-area numbers. | n/a | |

## Where each area lives

Main files under `web/src/` and the `supabase/` steps each area's tables and rules came from. Line counts are for the area's own route folder.

| Area | Main files | `supabase/` steps | e2e journeys |
|---|---|---|---|
| admin | `app/(app)/admin/page.tsx` (357 lines), `lib/launch-metrics.ts`, `lib/torch-metrics.ts` | `admin-metrics`, `admin-retention`, `launch-metrics`, `ember-card-counts` (`admin_torch_metrics`) | `h-challenges` (approval) |
| analytics | `app/(app)/analytics/page.tsx` (redirect) | n/a | n/a |
| c (club page; courses inside) | `app/(app)/c/[id]/**` (30 files, 3,534 lines): `page.tsx`, `community-client.tsx`, `manage/**`, `setup.tsx`, `class-board.tsx`, `club-projects.tsx`; courses: `course/**`, `course-strip.tsx`, `lib/courses.ts`, `lib/course-math.ts` | Clubs: `schema`, `club-profile`, `club-handoff`, `club-claims`, `club-duplicates`, `club-reports`, `club-deletion`, `owner-club-deletion`, `club-projects`, `school-links`, `school-link-email`, `members-only`, `invites`. Courses: `courses`, `courses-b` | `b-clubs-events`, `r-officer-setup`, `zq-club-projects`, `zg-school-link`; courses `zs-courses`, `zu-courses-b` |
| challenges | `app/(app)/challenges/**` (433 lines), `lib/challenges.ts` | `challenges`, `money` | `h-challenges` |
| chapters | `app/(app)/chapters/new/**`, `app/(app)/c/[id]/chapter.tsx`, `app/n/[slug]`, `components/app/start-chapter.tsx`, `lib/chapters.ts` | `chapters` | `i-chapters` |
| communities | `app/(app)/communities/**` (985 lines) | `schema`, `club-profile`, `study-groups` (type) | `b-clubs-events` |
| copilot (Torch) | `app/(app)/copilot/**` (540 lines), `components/copilot/**`, `components/ember/**`, `lib/copilot*.ts`, `lib/ember-*.ts`, `app/api/copilot` | `copilot`, `copilot-chats`, `ember-memory`, `ember-allowances`, `ember-credits`, `ember-follow`, `ember-card-counts`, `tool-*` | `d-search-settings`, `u-build`, `lb-mcp-card` |
| dashboard | `app/(app)/dashboard/**` (541 lines), `lib/progress.ts` | `activity` (`profile_views`), `who-looked`, `weekly-loop`, `plus-teaser` | `zt-progress` |
| drafts | `app/(app)/drafts/**` (151 lines) | `tool-actions`, `daily-triage`, `waiting-cards` | `za-triage`, `zd-review`, `l-tools` |
| events | `app/(app)/events/**` (740 lines) | `events`, `club-events`, `tool-rsvp` | `b-clubs-events` |
| feed (Home) | `app/(app)/feed/**` (24 files, 2,914 lines), `lib/feed-rank.ts`, `lib/posts.ts` | `schema` (`posts`, `likes`, `comments`), `post-edits`, `mentions`, `feed-pages`, `comment-threads`, `feed-comment-threads`, `post-files`, `post-files-only`, `daily-triage` | `a-signup-post`, `k-feed-budget`, `za-triage`, `zm-photo-viewer`, `zp-post-files` |
| messages (and the dock) | `app/(app)/messages/**` (1,254 lines), `components/messages/dock.tsx`, `lib/dock.ts` | `messages`, `group-chats`, `chat-extras`, `chat-delete`, `group-chat-controls`, `brazework-messages`, `tool-clubs-messages` | `c-messages-projects`, `e-chat`, `f-dock`, `zj-team-chats`, `zl-chats-look`, `zo-chat-delete` |
| network | `app/(app)/network/**` (245 lines), `components/network/**`, `lib/network.ts` | `schema` (`connections`, `follows`) | `zl-chats-look` |
| notifications | `app/(app)/notifications/**` (139 lines), `lib/activity.ts`, `lib/alerts.ts` | `activity`, `email-alerts`, `email-digest`, `who-looked`, `witness-invites` | n/a |
| org | `app/(app)/org/**` (441 lines) | `events` (`organizations`), `school-requests`, `school-links` | `zg-school-link` |
| post | `app/(app)/post/[id]/**` (205 lines) | `schema`, `comment-threads` | n/a |
| pro | `app/(app)/pro/**` (150 lines), `lib/pro.ts` | `pro-verification` | `j-pro` |
| profile, u | `app/(app)/profile/page.tsx` (redirect), `app/(app)/u/[id]/**` (1,805 lines) | `profile-extras`, `grad-year`, `linkedin-*`, `proof-cards`, `redacted-proof`, `verify-links`, `account-type` | `zj-milestone-log`, `zk-linkedin`, `x-proof`, `ze-redacted` |
| projects | `app/(app)/projects/**` (1,857 lines), `lib/projects.ts`, `lib/project-*.ts` | `projects`, `milestones`, `verification`, `project-*`, `vouches`, `witness-invites`, `signer-tools`, `milestone-late-evidence` | `c-messages-projects`, `u-build`, `zb-verify` (fast gate), `o-vouch`, `zv-project-steps`, `zh-attach-later`, `zn-view-only` |
| saved | `app/(app)/saved/page.tsx` (50 lines), `lib/posts.ts` | `schema` (`saved`) | `l-tools` |
| school | `app/(app)/school/**` (491 lines), `lib/school-portal.ts`, `lib/class-board.ts` | `school-portal`, `school-links`, `chapters` (`my_school()`) | `zr-school-portal` |
| search | `app/(app)/search/page.tsx` (125 lines), `components/search/**`, `components/palette/**` | n/a (reads) | `d-search-settings` |
| settings | `app/(app)/settings/**` (1,090 lines) | `account`, `linkedin-*`, `mcp*`, `email-digest`, `email-alerts`, `ember-memory` | `d-search-settings`, `g-account`, `l-tools` |
| signed | `app/(app)/signed/**` (74 lines) | `signer-tools` | `zc-signers` |
| talent | `app/(app)/talent/**` (235 lines) | `tool-talent`, `backed`, `goals` (visibility), `who-looked` | n/a |
| study groups | `app/(app)/c/[id]/study-leads.tsx`, `lib/study.ts`, `lib/study-actions.ts` | `study-groups` | `q-study` |
| goals | `components/app/goal-card.tsx`, `lib/goals.ts`, `lib/goal-*.ts`, `lib/feed-goal.ts`, `lib/mcp-goal.ts` | `goals`, `tool-goals` | `p-goals` |
| GitHub backing | `app/(app)/projects/[id]/github-connect.tsx`, `app/api/github/*`, `lib/github-*.ts`, `lib/backing*.ts` | `github`, `backed`, `approved-by` | `n-github`, `w-backed` |

## Order of work

Smallest and safest first; each is its own pull request, and none needs another:

1. **BRA-14** dock, **BRA-16** saved, **BRA-22** drafts → Torch: app code only, no database.
2. **BRA-12** Courses (app code first, the database drop later with Josh's yes), **BRA-20** study groups, **BRA-19** Pro.
3. **BRA-13** Home and **BRA-23** Dashboard Reach, together with **BRA-18** chapters (its Home tab goes with the feed tabs).
4. **BRA-15** connections and follows: it changes row-level security, so it waits for Josh's yes.
5. **BRA-17** Challenges (nothing live or paid on `/admin`) and **BRA-24** Events.
6. **BRA-25** per-area usage on `/admin`, any time (a database step, so Josh's yes).

Database changes follow [CONTRIBUTING.md](../CONTRIBUTING.md): old steps are never edited or taken out of `supabase/order.txt`; a drop is a new step at the end, after the app has stopped reading the table, and only with Josh's yes.

## What the app looks like after

The same places, each doing one job (School shows only to members placed at a school):

- **Home**: what needs you (asks to sign, drafts, your next step) and signed work from your clubs and classes.
- **School**: your classes and your school's showcase.
- **Projects**: your work and its milestones.
- **Clubs**: your clubs, their verification, their events.
- **Record**: your profile, Progress and Who looked, and what you've signed.
- **Chats**: recruiters, sponsors, teammates.

Plus Torch, which writes it up and finds who should sign. Across the issues, about 6,000 lines of app code are touched (most of it deleted; Courses alone is about 1,850) and about 1,000 lines of course SQL are dropped later. No feature that verifies, shows or surfaces work is lost.
