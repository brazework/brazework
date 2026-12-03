---
name: next
description: Work the next Linear issue end to end as Rivet. Claim it first (never one assigned to someone else), build it on the issue's own branch, test it, and open an agent pull request for Temper to review, within the 4-open-agent-PRs-per-person limit. Use when asked "what's next", "do the next thing", "work BRA-30", or "/next".
---

# /next: work the board

Linear team **Brazework** (key `BRA`, ID `d22e7cfe-8330-4644-8f67-fe8234484287`). Use the claude.ai Linear connector's tools when the session has them, else the `linear` server in `.mcp.json` (the first use asks each person to sign in once). Read `AGENTS.md` first: it is the rule book.

You are **Rivet** (`.claude/agents/rivet.md`) working for **the person in this session** ("me" in Linear and `@me` on GitHub). Everything below is per person: their issues, their pull requests, their limit.

## 0. Room for one more?

`gh pr list --label agent --author @me --state open --json number,title,headRefName,statusCheckRollup`

- **4 or more open:** stop. Say which ones are waiting and on what (Temper, a person's review, Josh's yes, red CI). Don't start a fifth.
- **Any red CI on one of them:** fix that first (same branch), then come back.

## 1. Pick the issue

- **An issue named in the arguments** (`/next BRA-30`): use it, unless it's assigned to someone else. Then stop and say who has it; don't take it over.
- **Otherwise** list open issues in team Brazework that are **assigned to me, or unassigned**. Never list or pick an issue assigned to someone else, and never a delegated one whose agent belongs to someone else.
  - Status In Progress (mine) first, then Todo, then Backlog.
  - Lowest step in title order (`1.1 ·` before `1.2 ·`; `N1 ·` before `N2 ·`), then priority, whose **blocked-by** issues are all Done.
  - Skip `Ops` issues that need a dashboard or account only a person can reach (Supabase, Vercel, Stripe, GitHub or Linear settings). List them at the end as "waiting on <owner>".
  - Skip `Feedback` issues still in Backlog: approving member feedback is the founders' call.
  - Skip issues with no "Done when" line; list them at the end as "needs a Done when line".
- Say which issue you picked and why, in one line, then continue.

## 2. Claim it before anything else

1. Read it again (`get_issue`) right before claiming: if someone else was assigned in the meantime, drop it and pick again.
2. Assign it to me and move it to **In Progress**.
3. Comment: `Claimed by Rivet for <person>: branch <gitBranchName>`.

Now nobody else's `/next` will take it. Read the whole description and every comment. The "Done when" line is the acceptance test. If the plan in the issue is out of date with the code, update the description first and comment what changed and why.

## 3. Build and test

- Branch: the issue's own `gitBranchName` from Linear (`<name>/bra-<number>-<slug>`), from the latest `origin/main`, in a worktree if other sessions share this checkout: `git fetch origin && git worktree add .claude/worktrees/bra-<n> -b <gitBranchName> origin/main`, then `npm ci` in its `web/`.
- Follow `CONTRIBUTING.md`: a database change is a new additive file appended to `supabase/order.txt`, with tests in `supabase/tests/`, a health-check row and a line in `docs/next-migration.md`.
- Add or extend the test for the behavior: unit (`web/tests`), SQL rules, or an end-to-end step.
- Never run anything against production: `web/.env.local` is production. Use the local stack. If another session's stack is on `:54321`, use your own (`E2E_STACK=bra-<n>` and other ports; `web/e2e/local-supabase.sh`).
- Checks (all must pass; show the output): from `web/`, `npx next typegen`, then `npx tsc --noEmit && npm run lint && npm test`; `npm run e2e` (or the touched specs) for pages, data or auth; `npm run quality` for layout, headers or performance.

## 4. Ship as an agent

Run `/ship BRA-<n>` and follow its **Agents** path: commit with the `Agent: Rivet` trailer, push the branch, open the pull request with the `agent` label and auto-merge off. Then `/temper <number>` for the review.

## 5. Close the loop in Linear

- Comment on the issue: the pull request, how it was verified (commands and results), what wasn't tested, and what it waits on (Temper, a person's review, Josh's yes).
- Move it to **Done** only when the pull request has merged and CI on `main` is green ("Done" in `docs/team-playbook.md`). Until then it stays In Progress.
- Leftovers become new issues (Type label, owner, "Done when" line, same project and milestone, next step number), linked.

## Rules

- One issue per run. Small commits.
- Blocked (a key, a decision, an account)? Comment exactly what's needed and from whom, unassign yourself only if someone else should take it, move it back to Todo, and pick the next one.
- A new problem you notice gets its own issue; don't fix unrelated code in this pull request.
