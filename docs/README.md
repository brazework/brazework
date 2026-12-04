# Docs

## Start here

- [onboarding.md](onboarding.md): **new engineer? Start here.** Your first hour: what Brazework is, how it's built, how work flows, the hard rules, `npm run setup`, your first issue with `/next` and a passing pull request, and a first-week checklist.
- [today.md](today.md): **Brazework today (26 Nov).** What it is, everything that's live, who pays, how it runs, and what's next, on one page. Start here.
- [overview.md](overview.md): **Brazework in plain language.** What it is, how it works, how we know it's working, where everything lives. For anyone.
- [architecture.md](architecture.md): **the technical version.** System diagram, tech stack, code map, security model, environments, delivery. For engineers.
- [plan.md](plan.md): what's built, phase by phase (✅ / 🟡 / ⬜), and the decisions behind it.
- [mcp-workflows.md](mcp-workflows.md): **your tools fill in your record.** Set up an AI assistant with Brazework in 2 minutes, the slash commands, drafts and GitHub Actions, signatures, and a section for each of the 20 fields.

## The company

- [strategy.md](strategy.md): who pays, go-to-market (starting with NSBE at UHart), what YC wants to see, and (30 Nov) how the record fills itself from the tools where work happens.
- [product-audit-2026-12.md](product-audit-2026-12.md): every member-facing area held to one test (does it get work verified, shown or seen?), with keep, merge or cut, and the Linear issue for each change (BRA-12 to BRA-25).
- [verified-work-data.md](verified-work-data.md): Brazework as the verification layer for work in the AI era: whether the product holds up the positioning for each buyer, and the fix list to a first sale, then growth on the school, company and individual sides.
- [procurement/](procurement/README.md): **the procurement pack** (BRA-30) for a school's IT, privacy and purchasing offices: a FERPA data agreement template, a one-page security summary, HECVAT Lite answers, an accessibility statement, the subprocessor list, and the W-9 and invoice checklist. Founders clear its [Founders: confirm] items before sending.
- [pilot-adopt-a-project.md](pilot-adopt-a-project.md): the four-week, no-code pilot that decides whether "adopt a project" gets built.
- [positioning.md](positioning.md): market research, with sources.
- [naming.md](naming.md): the new name, Brazework (pending a trademark check), with what was checked and the fallbacks.
- [accounts.md](accounts.md): every account and service we run on, who owns it, what it costs, and what's missing (including the company itself).
- [yc-readiness.md](yc-readiness.md): built and tested, not built yet, and what needs the real world.
- [demo.md](demo.md): the 3-minute demo of the loop, on local demo data.

## Running it

- [operating.md](operating.md): **running the company week to week.** Shipping, testing the school side, demos and the Reel, the weekly rhythm, and what to watch.
- [team-playbook.md](team-playbook.md): **how the team ships, people and agents.** Roles, who approves which paths, the Review gate, moving from "Temper + a person" to "Temper only" after 10 merged pull requests, adding an engineer, limits, done, and the weekly ship log.
- [demo-university.md](demo-university.md): a whole demo school (dean, professor, students, a capstone course) for sales calls, locally today and hosted once there's a domain.
- [launch.md](launch.md): the launch runbook for Sunday, November 22 (past; kept for the checklists). What's live, what only a founder can do, the days before and after, go/no-go checks, rollback, and every launch link in one list.
- [product-hunt.md](product-hunt.md): the Product Hunt launch kit (tagline, first comment, gallery, demo script, answers, launch-day checklist).
- [explainer/](explainer/): the launch pages behind the videos and posts (test script, social plan, explainers) and the social account kit ([explainer/social/](explainer/social/)).
- [next-migration.md](next-migration.md): every database step with a one-line description. The order itself is [`supabase/order.txt`](../supabase/order.txt).
- [github-org-move.md](github-org-move.md): moving the repo into the `brazework` GitHub organization (before, the move, the check script, undo).
- [../infra/README.md](../infra/README.md): production's settings (Supabase, Vercel, DNS) written down in the repo, and `infra/check.mjs`, which reports any drift (read-only).
- [slo.md](slo.md): reliability targets (available and responsive), their error budgets, and what we do when one is spent.
- [ci.md](ci.md): **CI at a glance.** Every check on a pull request, which are required, how long each takes, what runs after a merge, and what to do when one is red.
- [automation.md](automation.md): what runs by itself (CI, scans, deploys, Linear sync), what needs a person, and what to add next.
- [data-model.md](data-model.md): the tables and how they relate.
- [../CONTRIBUTING.md](../CONTRIBUTING.md): how we ship (checks, tests, migrations, secrets, Linear), and the switch to pull requests when the team grows.
- [../AGENTS.md](../AGENTS.md): **the rule book** for every person and AI tool (hard rules, Linear, branches, reviews, limits, the shared Claude Code setup). `CLAUDE.md` points to it.
- Database checks: [`supabase/maintenance/health-check.sql`](../supabase/maintenance/health-check.sql) (read-only) and [`remove-test-data.sql`](../supabase/maintenance/remove-test-data.sql).

## History

- [history.md](history.md): how Brazework got here, week by week from 7 to 26 November, and the decisions that shaped it.
- [current-state.md](current-state.md): the codebase map from 2026-11-09, before the nine-phase build. Kept for reference; plan.md is current.
