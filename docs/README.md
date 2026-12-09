# Docs

## Start here

- [overview.md](overview.md): **Brazework in plain language.** What it is, how it works, how we know it's working, where everything lives. For anyone.
- [architecture.md](architecture.md): **the technical version.** System diagram, tech stack, code map, security model, environments, delivery. For engineers.
- [plan.md](plan.md): what's built, phase by phase (✅ / 🟡 / ⬜), and the decisions behind it.
- [mcp-workflows.md](mcp-workflows.md): **your tools fill in your record.** Set up an AI assistant with Brazework in 2 minutes, the slash commands, drafts and GitHub Actions, signatures, and a section for each of the 20 fields.

## The company

- [strategy.md](strategy.md): who pays, go-to-market (starting with NSBE at UHart), what YC wants to see.
- [courses.md](courses.md): **Brazework Courses**, the school's course platform: what's in it, privacy, how a professor moves a course over and how a school's admin runs it.
- [demo-university.md](demo-university.md): a seeded demo school for sales calls, and how to host it once there's a domain.
- [pilot-adopt-a-project.md](pilot-adopt-a-project.md): the four-week, no-code pilot that decides whether "adopt a project" gets built.
- [positioning.md](positioning.md): market research, with sources.
- [naming.md](naming.md): the new name, Brazework (pending a trademark check), with what was checked and the fallbacks.
- [accounts.md](accounts.md): every account and service we run on, who owns it, what it costs, and what's missing (including the company itself).
- [yc-readiness.md](yc-readiness.md): built and tested, not built yet, and what needs the real world.
- [demo.md](demo.md): the 3-minute demo of the loop, on local demo data.

## Running it

- [launch.md](launch.md): **the launch runbook for Sunday, November 22.** What's live, what only a founder can do, the days before and after, go/no-go checks, rollback, and every launch link in one list.
- [product-hunt.md](product-hunt.md): the Product Hunt launch kit (tagline, first comment, gallery, demo script, answers, launch-day checklist).
- [explainer/](explainer/): the launch pages behind the videos and posts (test script, social plan, explainers) and the social account kit ([explainer/social/](explainer/social/)).
- [next-migration.md](next-migration.md): every database step with a one-line description. The order itself is [`supabase/order.txt`](../supabase/order.txt).
- [github-org-move.md](github-org-move.md): moving the repo into the `brazework` GitHub organization (before, the move, the check script, undo).
- [../infra/README.md](../infra/README.md): production's settings (Supabase, Vercel, DNS) written down in the repo, and `infra/check.mjs`, which reports any drift (read-only).
- [slo.md](slo.md): reliability targets (available and responsive), their error budgets, and what we do when one is spent.
- [automation.md](automation.md): what runs by itself (CI, scans, deploys, Linear sync), what needs a person, and what to add next.
- [data-model.md](data-model.md): the tables and how they relate.
- [lti.md](lti.md): LTI 1.3 with Brazework as the platform: the key, what publishers need, how a launch works.
- [single-sign-on.md](single-sign-on.md): turning on a school's SAML single sign-on.
- [accessibility.md](accessibility.md): WCAG 2.1 AA, how it's checked on every change, and our conformance report.
- [../CONTRIBUTING.md](../CONTRIBUTING.md): how we ship (checks, tests, migrations, secrets, Linear), and the switch to pull requests when the team grows.
- [../CLAUDE.md](../CLAUDE.md): working from the Linear board in Claude Code (`/next`, `/ship`, `/standup`).
- Database checks: [`supabase/maintenance/health-check.sql`](../supabase/maintenance/health-check.sql) (read-only) and [`remove-test-data.sql`](../supabase/maintenance/remove-test-data.sql).

## History

- [current-state.md](current-state.md): the codebase map from 2026-11-09, before the nine-phase build. Kept for reference; plan.md is current.
