---
name: standup
description: Status of the Brazework Linear board as a short stand-up, per person and per agent. What shipped, what's in progress, what's next, what's blocked and on whom, open pull requests against each person's limit, plus CI health. Optionally posts each project's weekly update. Use for "standup", "status", "where are we", "what's left", or "/standup" (add "post" to write the project updates).
---

# /standup: where are we

Linear team **Brazework** (key `BRA`, ID `d22e7cfe-8330-4644-8f67-fe8234484287`). Read-only, except "post". Facts from Linear, GitHub and git only; never invent progress. No student data, ever (FERPA).

## Gather

1. **People:** the team's members in Linear (`list_users`), and the GitHub logins in `.github/review-rules.json` and `.github/CODEOWNERS`.
2. **Issues** for each project: status, assignee, delegate, milestone, title. Completed since the last project update (or 7 days).
3. **Pull requests:** `gh pr list --state open --json number,title,author,labels,headRefName,reviewDecision,statusCheckRollup,isDraft` and `gh pr list --state merged --search "merged:>=<date>" --json number,title,author,labels,mergedAt`.
   - An **agent** pull request has the `agent` label (or an `Agent: <name>` trailer in its commits: `gh pr view <n> --json commits`). Its person is the pull request's author; its agent is the trailer's name (Rivet unless it says otherwise).
   - Its state: Temper's verdict (a review whose first line is `Temper: approved <sha>` for the head commit, or `Temper: changes requested`), the Review gate check, and CI.
4. `git log --oneline origin/main` since the same date, and CI on main (`gh run list --branch main --limit 5`).
5. Member feedback awaiting a decision (label `Feedback`, status Backlog).

## Report (one line per item)

**Per person** (one block each, founders first, then engineers by name):

- **Shipped:** issue ID, title, pull request.
- **In progress:** issue, its pull request, what's left (from the latest comment).
- **Agent pull requests: n / 4 open.** Each with what it waits on: Temper, a person's review, Josh's yes, red CI. At 4, say "at the limit".
- **Review progress** (engineers only): merged pull requests so far, of the 10 that move them to Temper-only review on safe paths.
- **Next:** their next assigned issue whose blockers are done.

**Per agent** (Rivet, Temper, and any cloud agent seen in a trailer or delegate field):

- **Rivet:** pull requests opened, merged, open (by person).
- **Temper:** verdicts posted (approved / changes requested), and open agent pull requests still waiting for a Temper verdict on their head commit.

**Team:**

- **Unclaimed next:** the next 3 unassigned steps in title order whose blockers are done.
- **Blocked or waiting:** each item and the person it's waiting on.
- **Josh's queue:** pull requests waiting for Josh's yes (protected paths).
- **CI:** green or red on the latest main commit; if red, which job.
- **Decisions needed:** feedback to approve or deny, open questions in comments.

## "post": the weekly project updates

For each project, post a status update in its Updates tab:
- **Health:** on track, at risk (a deadline or quota is in danger) or off track.
- **Done:** what finished since the last update, and who did it.
- **Next:** the next steps in order, with owners.
- **Blocked on:** anything waiting, and on whom.
