---
name: temper
description: Have Temper (the reviewer agent) review a pull request and post its verdict for the exact head commit. Use for "/temper 123", "review PR 123", or after Rivet opens an agent pull request.
---

# /temper: review a pull request

The argument is the pull request number (or its URL). Without one, use the open pull request for the current branch (`gh pr view --json number`).

Run the **temper** agent (`.claude/agents/temper.md`) on that pull request with the Agent tool, so the review starts with a fresh context rather than the builder's. Pass it only the number and the repository; it reads the rest itself.

When it finishes, relay its verdict line and the reasons. Then:

- **Approved, safe paths, agent pull request:** the person turns auto-merge on, or tells you to (`gh pr merge <n> --auto --squash`). The Review gate check passes once Temper's verdict names the head commit.
- **Approved, protected paths:** it still waits for Josh's yes (his approving review, or on his own account the `josh-yes` label he adds himself).
- **Approved, an engineer with fewer than 10 merged pull requests:** it still needs a person's approving review.
- **Changes requested:** Rivet (or the author) fixes the points on the same branch; run `/temper` again after the push.

Never approve with `gh pr review --approve`, never merge, and never add `josh-yes`.
