---
name: linear-issue-to-pr
description: Turn one Linear issue on team Brazework (key BRA) into one agent pull request. Branches from main, runs verify, and leaves auto-merge off until Temper approves. After that, auto-merge only a safe pull request with green CI. Database, auth or row-level security, workflow, or pricing changes also wait for Josh's yes. Use when asked to implement a BRA issue or open its pull request.
---

# Linear issue to pull request

One issue, one pull request. Read `AGENTS.md` and `docs/team-playbook.md` first. You are Rivet: you open the pull request. Temper reviews it. Kiln checks the preview.

## 1. Read the issue

- Team **Brazework**, key `BRA`. Claim it first: assign it to yourself and move it to In Progress; never take one assigned to someone else. Read the description, the comments, and the "Done when" line.
- A `Source: Feedback` issue still in Backlog waits for a founder. Use `bug-triage-from-feedback`. Don't build it yet.
- If Rivet already has two issues in progress or two open pull requests, don't start a third. A red check on an open pull request comes first (`fix-failing-ci`).

## 2. Branch

From the latest `main`:

```sh
git switch main && git pull --rebase origin main && git switch -c <the issue's Linear branch name: <name>/bra-<number>-<slug>>
```

Never commit on `main`. Never push to `main`. Never force-push.

If the free-plan cap refuses a new issue, stop and say so. Don't invent an id, and don't archive issues to make room.

## 3. Change

Stay inside the issue. A database change is a new additive file in `supabase/`, appended to `supabase/order.txt`, with tests, a health-check row, and a line in `docs/next-migration.md`, as `CONTRIBUTING.md` describes. No SQL against production.

## 4. Verify

Run the `verify` skill. Stop if it fails.

## 5. Commit and open the pull request

- Subject: `BRA-<id>: what changed, in plain words`, with the trailer `Agent: <your name>` in the body.
- Body: why, and `Fixes BRA-<id>` on its own line only when this commit finishes the issue.
- Push the branch: `git push -u origin HEAD`.
- Title: `BRA-<id>: …`
- Body, in this order: what changes for a member (or that members see no change); how it was done; what `verify` ran and what it did not run. Fill in `.github/pull_request_template.md`.

## 6. Merge

Open it with the `agent` label (`gh pr create --label agent`) and auto-merge off. At most 4 open agent pull requests per person. Never enable it before Temper approves, and don't merge it yourself.

After Temper approves, leave auto-merge off when the diff touches any of these until Josh says yes:

- `supabase/` or other database work
- auth or row-level security
- workflow (`.github/workflows/`, or the shipping rules in `AGENTS.md`, `docs/team-playbook.md`, `.cursor/`, `.claude/skills/`)
- payments or pricing (`web/src/lib/pricing.ts` and the payment code)

If Temper has approved, CI is green, and the diff touches none of those, turn auto-merge on (squash). Don't merge while a check is red.

Comment on the issue with the pull request link and the verify report. Move it to Done only when `docs/team-playbook.md` says the change is done.
