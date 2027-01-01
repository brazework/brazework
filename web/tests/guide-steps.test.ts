// The first steps on Today (lib/guide-steps.ts): the work first, then whoever saw it. In a
// club, that's the club; with none, a person. Nobody is told to join a club first. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { clubPath, describeMember, loopSteps, type LoopFacts } from "@/lib/guide-steps";

const fresh: LoopFacts = { student: true, inClub: false, hasProject: false, hasUpdate: false, asked: false, verified: false, milestones: true };
const ids = (f: Partial<LoopFacts>) => loopSteps({ ...fresh, ...f }).map((s) => s.id);
const next = (f: Partial<LoopFacts>) => loopSteps({ ...fresh, ...f }).find((s) => !s.done)?.label;

test("a student starts with the work, and asks their club once they're in one", () => {
  assert.deepEqual(ids({}), ["project", "update", "ask-verify", "verified"]);
  assert.equal(next({}), "Add what you're building");
  assert.equal(next({ hasProject: true, hasUpdate: true }), "Ask someone who saw it to verify a milestone");
  assert.equal(next({ inClub: true }), "Add what you're building");
  assert.equal(next({ inClub: true, hasProject: true, hasUpdate: true }), "Ask your club to verify a milestone");
});

test("someone working with no club starts with the work and asks a person", () => {
  const pro = { student: false };
  assert.deepEqual(ids(pro), ["project", "update", "ask-verify", "verified"]);
  assert.equal(next(pro), "Add what you're building");
  assert.equal(next({ ...pro, hasProject: true, hasUpdate: true }), "Ask someone who saw it to verify a milestone");
  for (const s of loopSteps({ ...fresh, ...pro })) assert.ok(!/club/i.test(s.label + s.why), s.id);
});

test("a professional who joined a club gets the club's steps", () => {
  const steps = loopSteps({ ...fresh, student: false, inClub: true });
  assert.deepEqual(steps.map((s) => s.id), ["project", "update", "ask-verify", "verified"]);
  assert.equal(steps[2].label, "Ask your club to verify a milestone");
  assert.equal(clubPath({ inClub: true }), true);
  assert.equal(clubPath({ inClub: false }), false);
});

test("without milestones in the database, the steps stop at the update", () => {
  assert.deepEqual(ids({ milestones: false }), ["project", "update"]);
  assert.deepEqual(ids({ student: false, milestones: false }), ["project", "update"]);
});

test("everything done leaves nothing next", () => {
  assert.equal(next({ student: false, hasProject: true, hasUpdate: true, asked: true, verified: true }), undefined);
});

test("Torch is told who it's drafting for", () => {
  assert.equal(describeMember("Physics", true), "a Physics student");
  assert.equal(describeMember("Design & Arts", false), "a Design & Arts professional");
  assert.equal(describeMember("", false), "a professional");
  assert.equal(describeMember(null, true), "a student");
});
