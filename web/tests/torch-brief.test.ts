// The interviewer's brief (lib/torch/brief.ts, prompts.ts REPORTER) and the desk (lib/torch/desk.ts): two
// checked questions, plain ones when Torch can't, nothing of either for the candidate. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { answersOf, briefText, checkBrief, forCandidate, generalQuestions, KIND_IDS, KINDS, rulesBrief, type Brief, type BriefQuestion } from "@/lib/torch/brief";
import { deskOrder, nextUp, stepOf, toldYou, type DeskRow } from "@/lib/torch/desk";
import { REPORTER } from "@/lib/torch/prompts";
import { BANNED, type Judged, type Question, type Turn } from "@/lib/torch/rules";

const plan: Question[] = ["moving the hole", "the load test", "the first crack"].map((topic) => ({ q: `Why ${topic}?`, evidence: ["E1"], topic }));
const judged: Judged[] = [
  { kind: "finding", claim: "Moved it to save weight.", evidence: ["E1"], turns: [3], question: 1, kept: true, drop_reason: null },
  { kind: "doubt", claim: "How it was traced wasn't explained.", evidence: ["E1"], turns: [7], question: 3, kept: true, drop_reason: null },
  { kind: "finding", claim: "Thrown out.", evidence: [], turns: [], question: 2, kept: false, drop_reason: "Cites nothing." },
];
const turns: Turn[] = [{ seq: 2, speaker: "torch", kind: "question", evidence_labels: [], body: "Why move the hole?" }];
const q = (ask: string, more: Partial<BriefQuestion> = {}): BriefQuestion => ({ ask, why: "It was left out of the answer.", good: "What they saw on the part first.", worry: "It could be about any part.", kind: "problem", about: 3, ...more });
const moves = { deeper: "Now it carries twice the load. What changes?", show: "Could you sketch where it broke?" };

test("the seam has one joint per question, and a line enforcement threw out counts as not judged", () => {
  assert.deepEqual(answersOf(plan, judged).map((a) => a.clear), [true, null, false]);
  assert.deepEqual(answersOf(plan, []).map((a) => a.clear), [null, null, null]);
});

test("Torch's two questions are dropped when they break a rule", () => {
  const good = [q("What did you see first?"), q("What would break next?")];
  assert.equal(checkBrief(good, turns), good);
  assert.equal(checkBrief([good[0]], turns), null, "one isn't two");
  assert.equal(checkBrief([good[0], q("what did you see first")], turns), null, "the same question twice");
  assert.equal(checkBrief([good[0], q("Why move the hole")], turns), null, "one Torch already asked");
  assert.equal(checkBrief([good[0], q("What broke?", { worry: "They cheated on the test." })], turns), null, "a word about the person");
  assert.equal(checkBrief([good[0], q("What broke?", { deeper: "Did you cheat on that?" })], turns), null, "nor in the change");
  assert.equal(checkBrief([good[0], q("What broke?", { deeper: "what broke" })], turns), null, "a change that's the question again");
  assert.ok(checkBrief([good[0], q("What broke?", { deeper: "Now it's twice the load. What breaks first?", show: "Could you sketch it?" })], turns));
});

test("a reply is two whole questions of a known kind, or nothing", () => {
  const raw = (o: object) => JSON.stringify({ questions: [q("What did you see first?", moves), { ...q("What would break next?", moves), ...o }] });
  assert.equal(REPORTER.parse(raw({}))?.length, 2);
  assert.equal(REPORTER.parse(raw({ kind: "gotcha" })), null);
  assert.equal(REPORTER.parse(raw({ about: 9 })), null);
  assert.equal(REPORTER.parse(raw({ good: "" })), null);
  assert.equal(REPORTER.parse(raw({ deeper: undefined })), null, "every question needs its second move");
  assert.equal(REPORTER.parse(raw({ show: undefined })), null);
  assert.equal(REPORTER.parse("Sorry, {oops"), null);
});

test("without Torch, plain questions start with what wasn't clear", () => {
  const b = rulesBrief(answersOf(plan, judged));
  assert.equal(b.by, "rules");
  assert.deepEqual(b.questions.map((x) => x.about), [2, 3]);
  for (const x of [...b.questions, ...generalQuestions(["FEA"]), ...generalQuestions([]), ...rulesBrief(answersOf(plan, judged).map((a) => ({ ...a, clear: true }))).questions]) {
    assert.ok(KIND_IDS.includes(x.kind));
    assert.ok(x.deeper && x.show, "even the plain ones have a second move");
    for (const s of [x.ask, x.why, x.good, x.worry, x.deeper, x.show]) { assert.doesNotMatch(s, BANNED); assert.ok(s.length <= 320); }
  }
});

test("an invited candidate gets areas: never the two questions, Torch's notes, or which area was unclear", () => {
  const brief: Brief = { by: "torch", answers: answersOf(plan, judged), questions: [q("SECRET one?", { deeper: "SECRET change", show: "SECRET sketch" }), q("SECRET two?")] };
  const report = { brief, doubts: [{ claim: "How it was traced wasn't explained.", evidence: [], turns: [] }] };
  const seen = forCandidate(report, true);
  assert.deepEqual(seen, { gaps: [], areas: ["moving the hole", "the load test", "the first crack"] });
  assert.doesNotMatch(JSON.stringify(seen), /SECRET|clear|explained/);
  assert.deepEqual(forCandidate(report, false).gaps.length, 1, "on your own interview you see the notes");
});

test("the text for the interviewer has both questions, and reads fine for an older brief", () => {
  const t = briefText("Motor bracket", "Design engineer", [q("What broke?", moves), q("Why there?")]);
  assert.match(t, /^Motor bracket \(Design engineer\)/);
  assert.match(t, /Please don't send this to the candidate/);
  assert.match(t, /1\. What broke\?[\s\S]*Then change one thing: Now it carries[\s\S]*2\. Why there\?/);
  assert.doesNotMatch(t, /undefined/);
});

test("Torch is told when the work is confidential, and never to guess who used AI", () => {
  const b = { evidence: [], turns, answers: answersOf(plan, judged), field: "", skills: [] };
  assert.match(REPORTER.user({ ...b, described: true }), /confidential: described, not uploaded/);
  assert.doesNotMatch(REPORTER.user({ ...b, described: false }), /confidential: described/);
  assert.match(REPORTER.system, /Never guess or say whether an answer was written by AI/);
});

const NOW = Date.parse("2026-12-24T15:00:00Z"), hours = (h: number) => new Date(NOW + h * 3_600_000).toISOString();
const row = (id: string, o: Partial<DeskRow> = {}): DeskRow => ({ id, email: `${id}@x.test`, role_id: "r", role_title: "R", status: "reported", result: null, title: id, answers: [], has_brief: true, marked: 0, meets_at: null, created_at: hours(-48), reported_at: hours(-24), ...o });

test("the desk says the one thing to do, and calls to mark come first", () => {
  assert.equal(stepOf(row("a", { meets_at: hours(-3) }), NOW).id, "mark");
  assert.equal(stepOf(row("a", { meets_at: hours(3) }), NOW).id, "read");
  assert.equal(stepOf(row("a", { marked: 2, meets_at: hours(-3) }), NOW).id, "done");
  assert.equal(stepOf(row("a", { status: "started" }), NOW).do, false);
  assert.equal(stepOf(row("a", { has_brief: false }), NOW).label, "Read the report");
  const rows = [row("done", { marked: 2 }), row("sent", { status: "sent", has_brief: false }), row("later", { meets_at: hours(50) }), row("soon", { meets_at: hours(2) }), row("mark", { meets_at: hours(-2) }), row("read")];
  assert.deepEqual(deskOrder(rows, NOW).map((r) => r.id), ["mark", "soon", "later", "read", "sent", "done"]);
  // A brief that's ready is never buried under people who haven't answered, however soon their interview is.
  const waiting = Array.from({ length: 14 }, (_, i) => row(`w${i}`, { status: "started", has_brief: false, meets_at: hours(i + 1) }));
  assert.deepEqual(deskOrder([...waiting, row("ready")], NOW).slice(0, 3).map((r) => r.id), ["ready", "w0", "w1"]);
  assert.equal(nextUp(rows, NOW)?.id, "soon");
  assert.equal(nextUp([rows[0], rows[1]], NOW), null);
});

test("marks are counted in words, and a few are called a few", () => {
  const [a] = toldYou([{ kind: "problem", asked: 3, held_up: 1, partly: 0, did_not: 2 }, { kind: "nope", asked: 1, held_up: 1, partly: 0, did_not: 0 }]);
  assert.equal(a.label, KINDS.problem);
  assert.equal(a.line, "1 held up, 2 didn't. Too few to learn from yet.");
});
