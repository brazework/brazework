// What came out of a talk with Torch (lib/torch/brief.ts). The suggested questions old talks kept never reach the person. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { answersOf, forCandidate, type Brief, type BriefQuestion } from "@/lib/torch/brief";
import type { Judged, Question } from "@/lib/torch/rules";

const plan: Question[] = ["moving the hole", "the load test", "the first crack"].map((topic) => ({ q: `Why ${topic}?`, evidence: ["E1"], topic }));
const judged: Judged[] = [
  { kind: "finding", claim: "Moved it to save weight.", evidence: ["E1"], turns: [3], question: 1, kept: true, drop_reason: null },
  { kind: "doubt", claim: "How it was traced wasn't explained.", evidence: ["E1"], turns: [7], question: 3, kept: true, drop_reason: null },
  { kind: "finding", claim: "Thrown out.", evidence: [], turns: [], question: 2, kept: false, drop_reason: "Cites nothing." },
];
const q = (ask: string, more: Partial<BriefQuestion> = {}): BriefQuestion => ({ ask, why: "It was left out of the answer.", good: "What they saw on the part first.", worry: "It could be about any part.", kind: "problem", about: 3, ...more });

test("the seam has one joint per question, and a line enforcement threw out counts as not judged", () => {
  assert.deepEqual(answersOf(plan, judged).map((a) => a.clear), [true, null, false]);
  assert.deepEqual(answersOf(plan, []).map((a) => a.clear), [null, null, null]);
});

test("an invited candidate gets areas: never the two questions, Torch's notes, or which area was unclear", () => {
  const brief: Brief = { by: "torch", answers: answersOf(plan, judged), questions: [q("SECRET one?", { deeper: "SECRET change", show: "SECRET sketch" }), q("SECRET two?")] };
  const report = { brief, doubts: [{ claim: "How it was traced wasn't explained.", evidence: [], turns: [] }] };
  const seen = forCandidate(report, true);
  assert.deepEqual(seen, { gaps: [], areas: ["moving the hole", "the load test", "the first crack"] });
  assert.doesNotMatch(JSON.stringify(seen), /SECRET|clear|explained/);
  assert.deepEqual(forCandidate({ answers: answersOf(plan, judged) }, true).areas.length, 3, "a talk finished now, with no brief");
  assert.deepEqual(forCandidate(report, false).gaps.length, 1, "on your own interview you see the notes");
});
