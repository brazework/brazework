# Team playbook

How Brazework ships as the team grows: people (Josh, Ian, and the engineers who join) and agents (**Rivet** builds, **Temper** reviews). The rules themselves are [../AGENTS.md](../AGENTS.md); this page is who does what and who approves what. New here? [onboarding.md](onboarding.md) first.

The goals this work serves are a first **$1,500** school pilot and a live **University of Hartford** pilot ([strategy.md](strategy.md)).

## Intake

Work arrives as a Linear issue on team **Brazework** (key `BRA`), or as a message in the team chat. Anything bigger than a quick fix becomes a BRA issue before any code: **one Type label** (Feature, Bug, Improvement or Chore), **an owner**, and a **"Done when"** line. GitHub Issues aren't used for work.

Feedback still in Backlog waits for a founder to approve or deny it. If Linear refuses a new issue, say so; don't invent an ID.

## Flow

1. **Claim.** Assign the issue to yourself and move it to In Progress (`/next` does this first). Never take one assigned to someone else.
2. **Build** on the issue's Linear branch, `<name>/bra-<number>-<slug>`. Rivet builds for the person whose session it is.
3. **Pull request** with the template filled in. An agent's carries the `agent` label and an `Agent: <name>` commit trailer.
4. **Review.** Temper reviews (`/temper <n>`) and posts `Temper: approved <head-sha>` or `Temper: changes requested`. A person reviews too when the table below says so.
5. **Merge** on green CI once the **Review gate** check passes. GitHub squash-merges; Vercel deploys; database steps apply themselves.

Preview deploys are off today ([../CONTRIBUTING.md](../CONTRIBUTING.md), [automation.md](automation.md)).

## Roles and approvals

| Role | Who today | Builds | Reviews |
|---|---|---|---|
| **Owner** | Josh (`@jmenzies722`) | anything | approves protected paths; adds engineers; changes these rules |
| **Founder** | Josh, Ian (`@ixcoleman123`) | anything | any safe path, as a CODEOWNER |
| **Engineer** | (none yet; add yourself on your first day) | anything, through a pull request | safe paths in the areas they own in `CODEOWNERS`, once graduated |
| **Rivet** (agent) | runs in anyone's Claude Code (`/next`) | one issue per pull request, for that person | never |
| **Temper** (agent) | runs in anyone's Claude Code (`/temper`) | never | every agent and engineer pull request |

**What a pull request needs before it merges.** CI green, always. Then:

| Who opened it | Safe paths | Protected paths |
|---|---|---|
| A founder, their own work | nothing more (CI is the gate) | Josh's yes |
| An agent (`agent` label), for anyone | Temper's approval of the head commit | Temper + Josh's yes |
| An engineer, **fewer than 10 merged pull requests** | Temper + a person's approving review (a CODEOWNER of the area) | Temper + Josh's yes |
| An engineer, **10 or more merged pull requests** | Temper only | Temper + Josh's yes |

An agent working for an engineer follows both rows: Temper always, and a person's review until that engineer has graduated.

**Protected paths** always need Josh, whoever wrote the change: the database (`supabase/`), auth and row-level security (`web/src/proxy.ts`, the auth, OAuth and Supabase client code), the pipeline (`.github/`, `infra/`), pricing and payments (`web/src/lib/pricing.ts`, `billing.ts`, `stripe-webhook.ts`, `/api/billing`, `/pricing`), and the shipping rules (`AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, this page, `.claude/`, `.cursor/`). The exact list is `.github/review-rules.json`; `CODEOWNERS` matches it (a unit test checks).

**Josh's yes** is his approving review. On a pull request under his own GitHub account: his own work is his yes; an agent's (Rivet in his session) needs the `josh-yes` label, which only he adds, by hand. No agent ever adds it.

**Temper's approval** is a comment review whose first line is `Temper: approved <head-sha>`. It counts for that commit only: a new push needs a new review. Temper never uses GitHub's Approve button, because its session may run under the author's account.

**How it's enforced.** The **Review gate** check (`.github/workflows/review-gate.yml`, rules in `.github/review-rules.json`) reads the author, labels, files and reviews and fails until the table above is met. It runs from `main`'s copy, so a pull request can't loosen its own gate. `CODEOWNERS` asks the right people to review. Ship Bot never turns auto-merge on for an agent's pull request. Claude Code's shared settings and guard hook stop pushes to `main`, force-pushes, `.env` reads and production database commands in every session.

## Moving from "Temper + a person" to "Temper only"

A new engineer starts with every pull request reviewed by Temper **and** a person. After **10 merged pull requests**, safe paths need Temper only. The Review gate counts merged pull requests itself, so nothing needs to change by hand; the threshold is `graduateAfterMergedPRs` in `.github/review-rules.json`.

- Josh can hold someone at "Temper + a person" for longer by raising the threshold, or move an area to Temper-only sooner, with a pull request to `review-rules.json` (protected, so it needs his yes).
- Protected paths never graduate: they need Josh's yes for everyone.
- Graduating also adds the engineer to `CODEOWNERS` for the areas they work in, so they review others' pull requests there.

## Adding an engineer

1. GitHub: invite them to the `brazework` organization, in the `engineers` team (write access, no admin).
2. `CODEOWNERS`: add their `@handle` to the area lines they'll own (never the protected lines). A pull request, Josh's yes.
3. Linear: invite them to team Brazework. Vercel: a seat on team `brazework` (read logs). Supabase: Developer on the staging organization. The password manager: the "Brazework Engineering" vault.
4. They follow [onboarding.md](onboarding.md) and open their first pull request the same day.

## Many at once

- **Claim before building**, and never take an issue assigned to someone else.
- **At most 4 open agent pull requests per person** (`gh pr list --label agent --author @me --state open`). At 4, finish or close one first.
- **A red check** on your pull request is fixed before anything new is started.
- **Worktrees and separate local stacks** when sessions share a laptop (`E2E_STACK=…`, `web/e2e/local-supabase.sh`).

## Done

A change is done when all of these are true:

- The pull request body says what a member sees, how it was built, what was tested and what was not.
- From `web/`: `npx next typegen`, then `npx tsc --noEmit && npm run lint && npm test`, passed, and so did the end-to-end specs the change touches (or `npm run e2e` when the change is broad). Nothing was skipped or weakened.
- The Review gate passed (the approvals in the table above), it merged on green CI, and CI on `main` is green.
- The Linear issue has a comment with the pull request and the check results, and it is moved to Done.

## Weekly ship log

Before the weekly founder sync, run `/standup` (per person and per agent). Facts only; don't add numbers that aren't already in [strategy.md](strategy.md) or [today.md](today.md).

- **Shipped** since the last sync, by person: issue and pull request.
- **In progress**, by person, with each one's open agent pull requests against the limit of 4.
- **Next:** the next issue whose blockers are done.
- **Blocked,** and on whom (Josh's queue of protected pull requests included).
- **The two goals:** what this week did for a first $1,500 school pilot and for a live UHart pilot. If a line did neither, say so.
