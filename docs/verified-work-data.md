# Verified work data: the positioning, whether the product holds it up, and the fix list to a first sale

Written 2026-11-29 for Josh and Ian, after the product audit ([product-audit-2026-12.md](product-audit-2026-12.md)). The question: what if Brazework is positioned as **observability and verification data for the new era of work**? Does the product connect so it can sell to several kinds of buyer? If it's only partway there, what has to be fixed or tuned to get the first sale, and then to grow fast on both sides (schools and companies; students and professionals)?

## The short answer

- **The idea is right, the word isn't.** As the engine story (YC, investors, engineers, partner platforms), "the verification layer for work in the AI era" is strong and true to what's built. But "observability" pointed at *people* reads as surveillance: bossware to a student, a FERPA question to a school. Use it as the analogy, never as the headline. Customers hear **verified work**, and always **owned by the person who did it**.
- **The product connects on paper, not yet in practice.** One record feeds every buyer, and the plumbing is built: capture, signatures, verify links, search, the school export. But production has **6 members, 0 verified results, 0 companies and 0 schools** (`/admin`, 2026-11-29). A data company with no data sells nothing. The first job is data from one real class, not more features.
- **About halfway.** Capturing work and getting it signed are built. Missing: a way to get paid, a procurement pack, a demo a dean can click, the capstone-sponsor flow the landing page already promises, and an open format that lets "verified" be checked without trusting our website.

## 1. The positioning

**For customers:** *Verified work: what you built, signed by the people who saw it, and yours for good.*

**For investors and partners:** *AI made résumés free to fake. Brazework is the verification layer for human work: it captures work where it happens, gets it signed by the people who saw it, and makes it checkable anywhere.*

The observability analogy, which explains the technology to an engineer:

| Observability | Brazework | Built? |
|---|---|---|
| Instrumentation: events from where the work happens | GitHub App (commits and pull requests a reviewer approved: "backed"), AI tools over MCP (Claude, ChatGPT, Cursor log work as drafts), Torch turning one sentence into a milestone, files and 3D models as evidence | Yes (`github.sql`, `backed.sql`, `approved-by.sql`, `mcp*.sql`, `tool-actions.sql`) |
| Traces with context | Projects → milestones → evidence, each teammate's part | Yes; roles in review (BRA-5) |
| An authority that vouches | A professor, officer, coworker or sponsor signs by email with no account. The signature carries a trust label: school, verified company, other work address, personal email | Yes (`vouches.sql`, `work-email-signers.sql`, `personal-email-signers.sql`, `signer-tools.sql`) |
| Dashboards | The school's view and evidence export; Progress and Who looked for members | Yes (`school-portal.sql`) |
| A query API | MCP for companies (`find_builders`), recruiter search | Partly. No public, consent-based read API yet |
| Tamper evidence | Signed results anyone can check without trusting the issuer | **No.** A `/v/<id>` page is only as trustworthy as our website |

**Rules that keep it from turning into surveillance (keep them in every pitch):**
1. The member owns the record. Nothing reaches a school's showcase, a recruiter or an API without the member choosing; private by default (already true for class projects, `redacted-proof.sql`).
2. Never sell it to an employer to watch its own staff. That kills the consumer side, which is the supply.
3. People sign; AI drafts. Torch and connected tools never sign or post on their own (already the rule).

## 2. Does it sell to several kinds of buyer?

| Buyer | Pays for | Price ([strategy.md](strategy.md)) | Built | Missing before they say yes |
|---|---|---|---|---|
| **One school department** (the first sale) | Capstone and class work verified by faculty and sponsors; a showcase; the evidence export | $1,500 semester pilot | Portal, faculty list, rosters, class projects, faculty verification, evidence export | Getting paid (EIN, invoice); a procurement pack; a hosted demo without Courses; BRA-9; the capstone-sponsor flow |
| **Capstone sponsor companies** | Following their team's milestones, signing off results, meeting the students | Free to start (they help sell the school) | Sign-off by email, as anyone signs | A sponsor role on a class project: follows the team, gets milestone emails, signs by link. **Not built**, though the landing page says "Sponsors sign off results by email and meet the team" |
| **Recruiters** | Finding students by signed work | $4,800 Starter, $15,000 hiring plan | Talent search, Who looked, messages | Supply: 0 verified results today. Sell only once one campus has a few hundred |
| **Professionals (B2C)** | A record that moves with them; who looked | Free; Plus $12 a month | Work-email signers, redacted proof, GitHub backing, MCP | Nothing big. They come through signers and LinkedIn |
| **Platforms** (LinkedIn, Handshake, ATS such as Greenhouse, Ashby, Lever) | Checking candidates' work, with consent | Partner access, later | `/v/<id>` pages; LinkedIn add-to-profile (BRA-10) | An open, checkable format and a read API |

**The order that works:** one department pays → its students and sponsors make the data → recruiters pay to search it → platforms license it. Each step needs the one before, so the first sale is the whole game.

## 3. The fix list

Each item is either a **founder action** (only Josh or Ian can do it) or **code**. Sizes: S is a day or less, M a few days, L a week or more.

### Phase 0: the first sale (by mid-January, before the spring semester)

Tracked in Linear as **BRA-27**, with the fixes below as its sub-issues. The sale is one professor and one chair at one school: a spring capstone on Brazework for $1,500. Spring starts in mid-January, so it has to be agreed in December.

| # | Fix | Why | Who | Size |
|---|---|---|---|---|
| 0.1 (BRA-28) | **Name the target:** one capstone professor, ideally at UHart (ME or ECE), plus the chair who signs | Speed beats price ([strategy.md](strategy.md)); one champion beats ten leads | Founders | S |
| 0.2 (BRA-29) | **Be able to get paid:** EIN → bank account → a W-9 and an invoice template. Stripe isn't needed: schools pay invoices and POs | Today a school couldn't pay even if it said yes (the EIN, bank and Stripe were still to do at the end of November; [accounts.md](accounts.md)) | Founders | S once the EIN arrives |
| 0.3 (BRA-30) | **Procurement pack**, one folder: a FERPA data agreement template (Brazework as a "school official"), a one-page security summary (Supabase, row-level security, encryption, backups, who has access), HECVAT Lite answers, an accessibility statement (the VPAT can follow), Terms and Privacy (already live) | Even a $1,500 pilot gets a security and privacy question from IT; having answers the same day saves weeks | Founders, with Claude drafting | M |
| 0.4 (BRA-31) | **A hosted demo school without Courses:** rebuild `demo-university.sql` around a capstone. Teams, milestones signed by the professor and a sponsor, the evidence export and the showcase page. Run it on staging or a demo project, never mixed with production data | The demo school is built on Courses, which BRA-12 removes, and it only runs locally ("hosted once there's a domain") | Code | M |
| 0.5 (BRA-9) | **BRA-9:** the professor signs at the start (the plan) and at the end (the result) | The core of the capstone pitch; already in Todo | Code (Ian) | M |
| 0.6 (BRA-32) | **Capstone sponsors, for real:** a sponsor email on a class project; the sponsor gets the team's milestones and signs off results by link with no account; the school sees which companies are engaged | It's on the landing page and in the school pitch, and there's no sponsor role in the code | Code | M |
| 0.7 (BRA-12, 13, 14, 22) | **Clean the path a dean sees:** ship BRA-12 (Courses), BRA-13 (Home without the social feed), BRA-14 (dock) and BRA-22 (Drafts into Torch) | The demo should show one loop: logged → signed → shown → seen | Code | M |
| 0.8 (BRA-33) | **Real signed work before the meeting:** 20 or more real signed results (the founders' own build of Brazework signed by each other's coworkers and mentors, Emmanuel, the NSBE officers), shown live as `/v/<id>` links on LinkedIn | "0 verified results" is the first thing a skeptical chair would find | Founders | S to M |
| 0.9 (BRA-34) | **Fix the funnel leak:** 5 of 6 members are in a club but only 1 has a project, and none has verified work. Make the first session end with a milestone and an ask to sign (the build-first onboarding exists; measure it with the launch numbers on `/admin`) | The same leak will happen to the pilot's students | Code | S to M |

**Gate to pass:** a signed pilot agreement or PO, and 20 or more real signed results.

### Phase 1: from 1 school to 5 (spring semester)

| # | Fix | Why | Who | Size |
|---|---|---|---|---|
| 1.1 | **The semester report:** a one-page PDF per class and department (verified results, who signed, sponsors engaged, companies that looked), generated from the evidence export | It's what the chair shows the dean, and it's what gets the pilot renewed and expanded | Code | M |
| 1.2 | **Signed results in an open format:** issue each signed milestone as an Open Badges 3.0 / W3C Verifiable Credential, signed with Brazework's key and carrying the signer, their trust label and the evidence link. It goes with the `/v/<id>` link on LinkedIn (BRA-10) | Anyone can check it without trusting our website (tamper evidence); schools already know Open Badges from Credly and Badgr; it's the "real technology" an investor or ATS partner asks about | Code | L |
| 1.3 | **Trust labels everywhere a result shows:** the four signer labels already exist; add "on the school's faculty list" as the top one, and say on `/v/<id>` how to weigh each | Data is only worth what its weakest signature is; buyers need the rule | Code | S |
| 1.4 | **One north-star number:** signed results per week, by school, plus BRA-25's usage per area | The YC story and the renewal story are the same number | Code | S |
| 1.5 | **Referral built into the pilot:** each pilot professor introduces two colleagues; each officer introduces the next club ([strategy.md](strategy.md), go-to-market) | School sales take 6 to 12 months unless someone inside opens the door | Founders | S |
| 1.6 | **Sponsor-to-recruiter path:** a capstone sponsor who signed off a team's work gets a one-click "talk to this team" and the recruiter Starter offer | The sponsor is the warmest company lead we'll ever get | Code + founders | M |

**Gate to pass:** 5 paying departments, 500 signed results, and at least 1 in 5 signers signing up themselves.

### Phase 2: grow fast on both sides

**Consumer side: every signature brings in the next member.**

| # | Fix | Why |
|---|---|---|
| 2.1 | **The signer loop:** every ask to sign is a free, warm acquisition (a professor, a coworker, a sponsor). Measure signer → own record, then tune the signer page and the "start your own" prompt (`witness-invites.sql` exists) | The only loop that's built into the product's core action. Illustrative: at 3 signers per member and 1 in 3 starting a record, each member brings one more (*assumption* to measure) |
| 2.2 | **Zero-effort capture for engineers:** merged pull requests a teammate approved become backed work by themselves (built); add a `/shipped` command for Claude Code and Cursor over MCP, and list the MCP server in the Anthropic and OpenAI app directories and on Product Hunt's MCP list | Logging is the friction; the tools engineers already use can do it. It's also the most honest version of "observability" |
| 2.3 | **The LinkedIn loop:** every `/v/<id>` link on a LinkedIn profile (BRA-10) is a page that ends with "start your own record" | LinkedIn has the audience; we have the proof ([strategy.md](strategy.md)) |
| 2.4 | **Graduation keeps the record:** move a student's account to a personal email at graduation, everything kept ([strategy.md](strategy.md), step 7) | A student becomes a professional user, then a signer for the next class, at no acquisition cost |

**Business side: sell the data, with consent, through channels.**

| # | Fix | Why |
|---|---|---|
| 2.5 | **Campus licenses** with the founding-school price lock, sold with the department pilots' own numbers | The $18,000 to $45,000 contracts ([strategy.md](strategy.md)) |
| 2.6 | **Recruiter seats** once one campus has a few hundred signed results; the first ones come from capstone sponsors (1.6) | Search sells only when there's something to find |
| 2.7 | **A verified-work API** (read-only, the member's consent per company, webhooks), then a partner app in one ATS marketplace (Ashby or Greenhouse): "check this candidate's signed work" | Distribution through tools recruiters already pay for; priced per company |
| 2.8 | **Later, AI-era buyers:** expert marketplaces and AI labs that need verified human experts, only with each member's explicit consent ([strategy.md](strategy.md), "Who pays") | A larger market, once the graph is big and trusted |

## 4. What not to do

- **Don't build the API or the ATS app before there's data.** An empty API is a demo, not a product. Phase 2 starts after the Phase 1 gate.
- **Don't sell monitoring.** No employer dashboards over their own staff, ever.
- **Don't chase consumer revenue yet.** Plus at $12 a month matters later; now every individual is supply for the schools and recruiters who pay.
- **Don't add areas.** The audit cut 13; keep the app to logged → signed → shown → seen.
- **Don't say "observability" to a school or a student.**

## 5. Next actions

1. Founders, this week: BRA-28 (the target), BRA-29 (getting paid) and BRA-33 (20 real signed results). Only you can clear these.
2. Code next: BRA-31 (hosted demo school) and BRA-32 (capstone sponsors), with BRA-9 and the audit's cuts (BRA-12, 13, 14, 22), then BRA-34 (first session). BRA-30 (procurement pack) can be drafted alongside.
3. Book the professor meeting once BRA-31 and BRA-32 work end to end.
4. Phase 1 and 2 items get filed when the Phase 0 gate is passed.
