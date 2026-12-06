// Classes that need attention on Your school (BRA-100), from totals only. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { awaitingTotal, classesNeedingAttention, type ClassTotals } from "@/lib/school-attention";

const c = (o: Partial<ClassTotals>): ClassTotals => ({ id: "c", name: "ME 410", term: "Fall 2026", members: 7, projects: 2, verified: 4, plans_signed: 2, results_signed: 2, ...o });

test("a class whose team results are signed at the end is on track and left out", () => {
  assert.deepEqual(classesNeedingAttention([c({})]), []);
});

test("results not yet signed at the end are awaiting, and lead", () => {
  const rows = classesNeedingAttention([
    c({ id: "a", name: "EE 201", projects: 0, verified: 0, results_signed: 0 }),
    c({ id: "b", name: "ME 410", results_signed: 0 }),
    c({ id: "d", name: "CS 300", verified: 0, results_signed: 3, projects: 3 }),
  ]);
  assert.deepEqual(rows.map((r) => r.id), ["b", "d", "a"]);
  assert.equal(rows[0].awaiting, 2);
  assert.equal(rows[0].reason, "2 team results not signed at the end yet");
  assert.equal(rows[1].reason, "Projects started, nothing signed yet");
  assert.equal(rows[2].reason, "No class project yet");
  assert.equal(awaitingTotal(rows), 2);
});

test("before class sign-offs exist, nothing is counted as awaiting", () => {
  const rows = classesNeedingAttention([c({ results_signed: undefined, verified: 0 })]);
  assert.equal(rows[0].awaiting, 0);
  assert.equal(rows[0].reason, "Projects started, nothing signed yet");
});

test("an empty class with only its professor needs nothing", () => {
  assert.deepEqual(classesNeedingAttention([c({ members: 1, projects: 0, verified: 0, results_signed: 0 })]), []);
});
