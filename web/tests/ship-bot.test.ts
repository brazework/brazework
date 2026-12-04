import { test } from "node:test";
import assert from "node:assert/strict";
import { agentTrailer, decide, matches, prText, skipReason, DEFAULT_SKIP } from "../../.github/scripts/ship-bot.mjs";

test("wip, dependency and agent branches are never shipped; feature branches are", () => {
  for (const b of ["wip/try-thing", "dependabot/npm_and_yarn/web/x", "cursor/e2e-parallel-shards-4481", "codex/owner-only"]) {
    assert.ok(skipReason(b), b);
  }
  for (const b of ["fix-30-short-topic", "Shua/landing-prices", "landing-elite"]) assert.equal(skipReason(b), null, b);
  assert.ok(skipReason("main"));
  assert.ok(skipReason(""));
});

test("SHIP_BOT_SKIP replaces the defaults", () => {
  assert.equal(skipReason("cursor/x", ["wip/*"]), null);
  assert.ok(skipReason("exp/x", ["exp/*"]));
  assert.ok(DEFAULT_SKIP.includes("wip/*"));
});

test("globs match whole names and treat dots literally", () => {
  assert.ok(matches("wip/a/b", "wip/*"));
  assert.ok(!matches("not-wip/a", "wip/*"));
  assert.ok(!matches("fixa30", "fix.30"));
});

test("auto-merge only for ready pull requests that leave the pipeline alone", () => {
  assert.deepEqual(decide({ isDraft: false, files: ["web/src/app/page.tsx", "supabase/x.sql"] }), { auto: true });
  assert.equal(decide({ isDraft: true }).auto, false);
  assert.equal(decide({ isDraft: false, labels: ["hold"] }).auto, false);
  const p = decide({ isDraft: false, files: ["web/a.ts", ".github/workflows/web.yml", "infra/desired.json"] });
  assert.equal(p.why, "pipeline");
  assert.deepEqual(p.pipeline, [".github/workflows/web.yml", "infra/desired.json"]);
});

test("a new pull request is titled from the branch's first commit", () => {
  const t = prText("fix-30", [{ subject: "FIX-30: Lighthouse budget in CI" }, { subject: "Tighten the budget" }]);
  assert.equal(t.title, "FIX-30: Lighthouse budget in CI");
  assert.match(t.body, /- Tighten the budget/);
  assert.match(t.body, /hold/);
  assert.equal(prText("fix-30", []).title, "fix-30");
});

test("an agent's pull request is never auto-merged by the bot, and the bot leaves a person's choice alone (BRA-74)", () => {
  const byLabel = decide({ isDraft: false, labels: ["agent"], files: ["web/src/app/page.tsx"] });
  assert.equal(byLabel.auto, false);
  assert.equal(byLabel.leave, true);
  assert.equal(decide({ isDraft: false, agent: true, files: ["web/a.ts"] }).leave, true);
  // Draft, hold and pipeline still win: those turn auto-merge off even on an agent's pull request.
  assert.equal(decide({ isDraft: true, agent: true }).leave, undefined);
  assert.equal(decide({ isDraft: false, agent: true, labels: ["hold"] }).leave, undefined);
  assert.equal(decide({ isDraft: false, agent: true, files: [".github/x.yml"] }).why, "pipeline");
});

test("an Agent: trailer marks a commit as an agent's", () => {
  assert.ok(agentTrailer(["BRA-7: Fix the feed\n\nWhy it changed.\n\nAgent: Rivet\nCo-Authored-By: Claude <noreply@anthropic.com>"]));
  assert.ok(agentTrailer(["x", "agent: rivet"]));
  assert.ok(!agentTrailer(["BRA-7: Fix the feed\n\nCo-Authored-By: Claude <noreply@anthropic.com>"]));
  assert.ok(!agentTrailer(["The agent: a note in prose mid-line"]));
  assert.ok(!agentTrailer([]));
});
