import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evaluate, protectedFiles, temperApproved } from "../../.github/scripts/review-gate.mjs";

const rules = JSON.parse(readFileSync(new URL("../../.github/review-rules.json", import.meta.url), "utf8"));
const SHA = "a1b2c3d4e5f6a7b8c9d0a1b2c3d4e5f6a7b8c9d0";
const JOSH = rules.owner;
const IAN = rules.founders.find((f: string) => f !== JOSH);
const base = { labels: [] as string[], files: ["web/src/app/page.tsx"], reviews: [] as { author: string; state: string }[], texts: [] as string[], headSha: SHA, mergedCount: 0, ownerYesBy: null as string | null };
const temper = `Looks right.\n\n${rules.temperMarker} ${SHA.slice(0, 7)}`;

test("a founder's own pull request on safe paths needs nothing beyond CI", () => {
  assert.equal(evaluate({ ...base, author: JOSH }, rules).ok, true);
  assert.equal(evaluate({ ...base, author: IAN }, rules).ok, true);
});

test("protected paths need Josh: his authorship, his approval, or his josh-yes label on an agent's pull request", () => {
  const db = { ...base, files: ["supabase/120_x.sql"] };
  assert.equal(evaluate({ ...db, author: JOSH }, rules).ok, true);
  const ian = evaluate({ ...db, author: IAN }, rules);
  assert.equal(ian.ok, false);
  assert.match(ian.needs[0], /Josh's yes/);
  assert.equal(evaluate({ ...db, author: IAN, reviews: [{ author: JOSH, state: "APPROVED" }] }, rules).ok, true);
  // An agent working under Josh's account: authorship isn't his yes, Temper isn't enough, the label is.
  const agentDb = { ...db, author: JOSH, labels: ["agent"], texts: [temper] };
  assert.equal(evaluate(agentDb, rules).ok, false);
  assert.equal(evaluate({ ...agentDb, labels: ["agent", "josh-yes"], ownerYesBy: IAN }, rules).ok, false);
  assert.equal(evaluate({ ...agentDb, labels: ["agent", "josh-yes"], ownerYesBy: JOSH }, rules).ok, true);
});

test("an agent's pull request needs Temper's approval of the exact head commit", () => {
  const pr = { ...base, author: IAN, labels: ["agent"] };
  assert.equal(evaluate(pr, rules).ok, false);
  assert.equal(evaluate({ ...pr, texts: [temper] }, rules).ok, true);
  assert.equal(evaluate({ ...pr, texts: [`${rules.temperMarker} 0000000`] }, rules).ok, false, "an older commit's approval doesn't count");
  assert.equal(evaluate({ ...pr, texts: ["Temper: changes requested"] }, rules).ok, false);
});

test("a new engineer needs Temper and a person until 10 merged pull requests, then Temper alone on safe paths", () => {
  const pr = { ...base, author: "new-engineer", texts: [temper] };
  assert.equal(evaluate(pr, rules).ok, false);
  assert.equal(evaluate({ ...pr, reviews: [{ author: "new-engineer", state: "APPROVED" }] }, rules).ok, false, "not their own approval");
  assert.equal(evaluate({ ...pr, reviews: [{ author: IAN, state: "APPROVED" }] }, rules).ok, true);
  assert.equal(evaluate({ ...pr, mergedCount: rules.graduateAfterMergedPRs - 1 }, rules).ok, false);
  assert.equal(evaluate({ ...pr, mergedCount: rules.graduateAfterMergedPRs }, rules).ok, true);
  assert.equal(evaluate({ ...pr, mergedCount: 50, texts: [] }, rules).ok, false, "Temper always reviews an engineer's pull request");
  assert.equal(evaluate({ ...pr, mergedCount: 50, files: ["supabase/x.sql"] }, rules).ok, false, "protected still needs Josh");
});

test("an outstanding request for changes holds the pull request", () => {
  const r = evaluate({ ...base, author: JOSH, reviews: [{ author: IAN, state: "CHANGES_REQUESTED" }] }, rules);
  assert.equal(r.ok, false);
  assert.equal(evaluate({ ...base, author: JOSH, reviews: [{ author: IAN, state: "CHANGES_REQUESTED" }, { author: IAN, state: "APPROVED" }] }, rules).ok, true);
});

test("protected paths match by prefix and by exact file", () => {
  assert.deepEqual(protectedFiles(["supabase/a.sql", "docs/team-playbook.md", "docs/onboarding.md", "web/src/lib/billing.ts", "web/src/lib/billing-ui.ts"], rules), ["supabase/a.sql", "docs/team-playbook.md", "web/src/lib/billing.ts"]);
  assert.ok(temperApproved([`x\n${rules.temperMarker} ${SHA}`], SHA, rules));
  assert.ok(!temperApproved([], SHA, rules));
});

test("CODEOWNERS gives every protected path to Josh alone", () => {
  const lines = readFileSync(new URL("../../.github/CODEOWNERS", import.meta.url), "utf8").split("\n").filter((l) => l.trim() && !l.startsWith("#"));
  const owners = new Map(lines.map((l) => { const [path, ...who] = l.trim().split(/\s+/); return [path.replace(/^\//, "").replace(/\*$/, ""), who]; }));
  for (const p of rules.protected) {
    assert.deepEqual(owners.get(p), [`@${JOSH}`], `CODEOWNERS line for ${p}`);
  }
});
