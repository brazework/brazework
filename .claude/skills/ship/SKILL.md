---
name: ship
description: Ship the current changes safely through a pull request. Run the checks, commit with the Linear BRA issue ID on the issue's branch, and open a pull request. A person shipping their own work may turn auto-merge on; an agent (Rivet, or a cloud agent) labels it "agent", leaves auto-merge off and hands it to Temper. Protected paths wait for Josh. Use when asked to "ship", "commit this", "open a PR", or "/ship BRA-30".
---

# /ship: from working tree to green main

Steps 1–5 are the same for everyone. Step 6 depends on who is shipping. The rules are `AGENTS.md`; who approves what is `docs/team-playbook.md#roles-and-approvals`.

- **A person shipping their own work** (they read the diff in this session and chose to ship it): follow **People** at step 6.
- **An agent** (Rivet via `/next`, or any cloud agent): follow **Agents** at step 6. Never push to `main`, never force-push, never merge, never turn auto-merge on before Temper approves.

1. **Know the issue.** The ID from the arguments, or the one you're working on (`BRA-30`). No issue and more than a quick fix? Create one first in team Brazework: one Type label, an owner, a "Done when" line.
2. **Look before committing.** `git status` and `git diff --stat`. Never commit `public/js/supabase-config.local.bak`, `scripts/check.mjs`, `.env*` files, or anything under `e2e/.results`, `.lighthouse`, `.zap` or `.load`. Stage files by name.
3. **Branch.** The issue's Linear branch name, `<name>/bra-<number>-<slug>` (in Linear: the issue → "Copy git branch name"), so the pull request links itself to the issue. On `main`? `git switch -c <that name>` (uncommitted changes come along). Bring it up to date: `git fetch origin && git rebase origin/main`. Conflicts: stop and resolve.
4. **Checks** (show the output; stop on any failure), from `web/`: `npx next typegen`, then `npx tsc --noEmit && npm run lint && npm test`; then `npm run e2e` if pages, data, auth or the database changed, and `npm run quality` if layout, headers or performance changed.
5. **Commit.** Subject `BRA-30: what changed, in plain words`. Body: why, `Fixes BRA-30` if it completes the issue, then the trailers: an agent adds `Agent: <its name>` (e.g. `Agent: Rivet`), and the session's co-author line.

## People

6. **Pull request.** `git push -u origin HEAD`, then `gh pr create` with `.github/pull_request_template.md` filled in. If Ship Bot already opened it from the push, fill in the body with `gh pr edit`.
7. **Merge path:**
   - **Founder, safe paths:** `gh pr merge --auto --squash --delete-branch`. CI is the gate.
   - **Protected paths** (the Review gate lists them): Josh's yes first. Ian requests Josh's review; Josh's own pull request is his yes.
   - **Engineer:** `/temper <n>` for Temper's review. Until you have 10 merged pull requests, a person (a CODEOWNER of the area) approves too. Then turn auto-merge on.
8. **Watch CI:** `gh pr checks --watch`, then confirm the merge (`gh pr view --json state,mergeCommit`). `BEHIND`? `gh pr update-branch`. After the merge, the push to `main` runs Web, CodeQL, Linear sync, and Database steps if `supabase/` changed: confirm each is green (`gh run list --branch main --limit 5`). Done means merged and green, not pushed.
9. **Red CI?** Fixing it comes before anything else. Read the failing job's log and its artifact, fix the cause, push to the same branch. Never re-run until green without knowing why it failed.
10. **Report** on the Linear issue: the pull request, the merge commit, the CI result, how it was verified.

## Agents

6. **Pull request, not merging.** At most **4 open agent pull requests per person** (`gh pr list --label agent --author @me --state open`): at 4, stop and report. `git push -u origin HEAD`, then `gh pr create --label agent --body-file <file>` with the template filled in. If Ship Bot opened it already from the push, `gh pr edit <n> --add-label agent --title … --body-file …`. Ship Bot sees the `Agent:` trailer and leaves auto-merge off.
7. **Review.** Run `/temper <n>`. Fix what it asks on the same branch (a new push needs a new Temper verdict). Read the checks; red is fixed first.
8. **After Temper approves:**
   - **Safe paths, CI green:** tell the person it's ready. They turn auto-merge on, or tell you to (`gh pr merge <n> --auto --squash --delete-branch`).
   - **Protected paths:** leave auto-merge off until Josh says yes (his approving review, or the `josh-yes` label he adds himself). Never add that label.
   - **An engineer with fewer than 10 merged pull requests:** a person's approving review too.
9. **Red CI?** Same as People step 9. A new push doesn't turn auto-merge on.
10. **Report** on the Linear issue: the pull request, the CI result, the Temper verdict, how it was verified, and what it waits on. Move the issue to Done only when it has merged and `main` is green.
