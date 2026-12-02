// A new member's first session (lib/first-session.ts, Linear BRA-34). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { biggestLeak, firstSessionStep, funnelRows, starterMilestones, type FirstSessionMilestone, type FunnelCohort } from "@/lib/first-session";

const p1 = { id: "p1", title: "A line-following robot" };
const p2 = { id: "p2", title: "Older project" };
const ms = (over: Partial<FirstSessionMilestone>): FirstSessionMilestone => ({ id: "m1", title: "First prototype built", status: "draft", project_id: "p1", evidence: "", items: 0, ...over });

test("no project: start a build, even after skipping a later step", () => {
  assert.deepEqual(firstSessionStep({ projects: [], milestones: [], dismissed: false }), { step: "build" });
  assert.deepEqual(firstSessionStep({ projects: [], milestones: [], dismissed: true }), { step: "build" });
});

test("a project and no milestone: log the first one on the newest project", () => {
  assert.deepEqual(firstSessionStep({ projects: [p1, p2], milestones: [], dismissed: false }), { step: "milestone", project: p1 });
});

test("a saved draft: ask about it, saying whether it has proof yet", () => {
  assert.deepEqual(firstSessionStep({ projects: [p2, p1], milestones: [ms({})], dismissed: false }),
    { step: "ask", project: p1, milestone: { id: "m1", title: "First prototype built", hasProof: false } });
  const withLink = firstSessionStep({ projects: [p1], milestones: [ms({ evidence: "https://github.com/a/b" })], dismissed: false });
  assert.equal(withLink?.step === "ask" && withLink.milestone.hasProof, true);
  const withItem = firstSessionStep({ projects: [p1], milestones: [ms({ items: 1 })], dismissed: false });
  assert.equal(withItem?.step === "ask" && withItem.milestone.hasProof, true);
});

test("done once anything was asked, signed or backed; skipping hides the later steps", () => {
  for (const status of ["pending", "verified", "declined", "logged"])
    assert.equal(firstSessionStep({ projects: [p1], milestones: [ms({}), ms({ id: "m2", status })], dismissed: false }), null, status);
  assert.equal(firstSessionStep({ projects: [p1], milestones: [], dismissed: true }), null);
  assert.equal(firstSessionStep({ projects: [p1], milestones: [ms({})], dismissed: true }), null);
});

test("starter milestones follow the build's field, then the member's, then a plain default", () => {
  assert.equal(starterMilestones("A line-following robot", null, true)[0], "First prototype built");
  assert.equal(starterMilestones("Something for the fall", "Data & AI", true)[1], "Trained the first model");
  assert.deepEqual(starterMilestones("Something for the fall", null, true), ["Sketched the plan", "First version working", "Showed it to my class"]);
  assert.equal(starterMilestones("Something", "Not a field", false)[1], "Shipped the first version");
  for (const t of [...starterMilestones("robot", null, true), ...starterMilestones("x", null, false)]) assert.ok(t.length <= 120);
});

const cohort: FunnelCohort = { signed_up: 6, project: 1, milestone: 1, asked: 0, signed: 0, project_1d: 1, milestone_1d: 0, asked_1d: 0 };

test("the funnel: each step's share of sign-ups, day one, and how many of the step before it kept", () => {
  const rows = funnelRows(cohort);
  assert.deepEqual(rows.map((r) => r.label), ["Signed up", "Started a project", "Logged a milestone", "Asked someone to sign", "Got it signed"]);
  assert.deepEqual(rows.map((r) => r.n), [6, 1, 1, 0, 0]);
  assert.equal(rows[1].share, "17%");
  assert.equal(rows[1].kept, "17%");
  assert.equal(rows[2].kept, "100%");
  assert.equal(rows[4].kept, "–");
  assert.equal(rows[0].dayOne, null);
  assert.equal(rows[1].dayOne, 1);
  assert.equal(rows[4].dayOne, null);
});

test("the biggest leak is the step that keeps the smallest share of the one before", () => {
  assert.equal(biggestLeak(funnelRows(cohort))?.label, "Asked someone to sign");
  assert.equal(biggestLeak(funnelRows({ ...cohort, asked: 1, signed: 1 }))?.label, "Started a project");
  assert.equal(biggestLeak(funnelRows({ signed_up: 0, project: 0, milestone: 0, asked: 0, signed: 0, project_1d: 0, milestone_1d: 0, asked_1d: 0 })), null);
});
