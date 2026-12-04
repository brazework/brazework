<!-- Title: BRA-123: what changed, in plain words. Branch: <name>/bra-123-<slug> (Linear's "Copy git branch name"). -->

**Linear:** BRA-<!-- number --> <!-- https://linear.app/brazework/issue/BRA-… -->

## What a member sees

<!-- One or two sentences: what changes for members, club officers, schools or companies, and why. Or: "Members see no change" (and who does: engineers, CI, admins). -->

## How it was built

<!-- The approach in a few lines: the main files, any new table or function, anything a reviewer should look at first. -->

## Tested

<!-- Paste the commands you ran and their results. Tick what applies. -->
- [ ] `npx next typegen && npx tsc --noEmit && npm run lint && npm test` (web/)
- [ ] `npm run e2e`, or these specs: <!-- e.g. e2e/b-clubs-events.cjs -->
- [ ] `npm run quality` (layout, headers or performance changed)
- [ ] Looked at it in the browser, desktop and phone width (UI changed)

## Not tested

<!-- What you didn't or couldn't test, and why. "Nothing" is an answer. -->

## Screenshots

<!-- UI changes: before and after, desktop and phone. Local test members only (maya@forge.test …); no real student data (FERPA). -->

## Review

- [ ] Safe paths only, or: touches protected paths (database, auth/RLS, `.github/`, pricing/payments, shipping rules) and needs **Josh's yes**
- [ ] An agent made this: `agent` label on, auto-merge off until **Temper** approves the head commit
- [ ] Database change: a new additive `supabase/*.sql`, appended to `supabase/order.txt`, tests in `supabase/tests/`, a row in block 1 of `supabase/maintenance/health-check.sql`, a line in `docs/next-migration.md`
