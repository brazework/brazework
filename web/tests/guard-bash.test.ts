import { test } from "node:test";
import assert from "node:assert/strict";
import { refuse } from "../../.claude/hooks/guard-bash.mjs";

test("the Claude Code guard blocks what AGENTS.md forbids (BRA-74)", () => {
  for (const cmd of [
    "git push origin main",
    "git push origin HEAD:main",
    "git push -u origin refs/heads/main",
    "git push --force origin josh/bra-1-x",
    "git push -f",
    "git push --force-with-lease",
    "git push origin +josh/bra-1-x",
    "cd web && cat .env.local",
    "grep KEY web/.env.development.local",
    "source .env",
    "vercel env pull",
    "supabase db push",
    "psql postgres://u:p@db.abcd.supabase.co:5432/postgres -c 'select 1'",
    "gh pr edit 12 --add-label josh-yes",
    "gh pr edit 12 --add-label agent,josh-yes",
    "gh pr edit 12 --remove-label josh-yes",
    "gh pr create --label josh-yes --fill",
    "gh api repos/brazework/brazework/issues/12/labels -f labels[]=josh-yes",
    "gh label create josh-yes",
    "gh pr create -l josh-yes --fill",
    "gh issue create -l agent -l josh-yes -t x -b y",
    "gh pr edit 12 --add-label \"agent, josh-yes\"",
    "gh pr edit 12 --add-label=josh-yes",
    "gh pr create --label agent --title x --body 'and josh-yes'",
    "gh pr edit 12 --remove-label agent",
    "gh pr merge 12 --admin --squash",
    "gh pr review 12 --approve",
    "git commit --no-verify -m x",
    "git add scripts/check.mjs",
  ]) {
    assert.ok(refuse(cmd), cmd);
  }
});

test("everyday commands pass", () => {
  for (const cmd of [
    "git push -u origin HEAD",
    "git push origin josh/bra-74-team-scaling",
    "git push origin maintenance-page",
    "cd web && npx tsc --noEmit && npm run lint && npm test",
    "npm run e2e",
    "gh pr create --title 'BRA-7: x' --label agent --body-file /tmp/body.md",
    "gh pr review 12 --comment --body 'Temper: approved abc1234'",
    "gh pr merge 12 --auto --squash",
    "cat web/.env.example",
    "node -e 'console.log(process.env.HOME)'",
    "docker exec forge-e2e-db psql -U postgres -c 'select 1'",
    "git log --oneline origin/main..HEAD",
    "git commit -m 'Protected paths need the josh-yes label, added by Josh'",
    "gh pr create --label agent --title 'x' --body-file /tmp/body.md",
    "gh pr comment 12 --body 'Waiting on Josh to add josh-yes himself'",
  ]) {
    assert.equal(refuse(cmd), null, cmd);
  }
});
