// Torch's last question, "What do you want this to get you?" (lib/torch/goal.ts): the answer is one of the
// goals the app already has, the next step comes from what was and wasn't clear, and none of it can reach a company.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { GOAL_KINDS, goalFrom, type GoalKind } from "@/lib/goals";
import type { Brief, BriefAnswer } from "@/lib/torch/brief";
import { WANTS, nextFor, packGoal, sameWant, topicsOf, unpackGoal, wantWords } from "@/lib/torch/goal";
import { BANNED } from "@/lib/torch/rules";

const kinds = Object.keys(GOAL_KINDS) as GoalKind[];
const answers: BriefAnswer[] = [
  { topic: "moving the hole", clear: true, line: "SECRET one" }, { topic: "the load test", clear: true, line: "SECRET two" }, { topic: "the first crack", clear: false, line: "SECRET three" },
];
const invited = { brief: { by: "rules", answers, questions: [] } as Brief };

test("it asks with the goals there already are, each once", () => {
  assert.deepEqual(WANTS.map((w) => w.kind).sort(), kinds.slice().sort());
  assert.equal(wantWords({ kind: "job", target: "contract work" }), "a job in contract work");
  assert.equal(wantWords({ kind: "grad", target: "" }), "grad school");
});

test("something unclear comes first, by name, for every goal", () => {
  for (const kind of kinds) {
    const n = nextFor({ kind, target: "" }, topicsOf(invited, "partly_confirmed"), "partly_confirmed");
    assert.equal(n.do, "again");
    assert.equal(n.title, "Be ready to explain the first crack.");
    assert.match(n.why, /^You explained moving the hole and the load test clearly\. This part was still unclear, and (an?|the) /);
  }
});

test("all clear: send it to one place that fits the goal, starting with what they explained", () => {
  const t = topicsOf({ answers: answers.map((a) => ({ ...a, clear: true })) }, "holds_up");
  assert.deepEqual(t.unclear, []);
  const titles = kinds.map((kind) => nextFor({ kind, target: "" }, t, "holds_up"));
  assert.ok(titles.every((n) => n.do === "send" && /\bone\b/.test(n.title) && n.why.includes("moving the hole")));
  assert.equal(new Set(titles.map((n) => n.title)).size, kinds.length);
});

test("one step, in words Torch may use, with nothing promised", () => {
  for (const kind of kinds) for (const r of ["partly_confirmed", "holds_up"] as const) for (const rep of [invited, {}]) {
    const n = nextFor({ kind, target: "robotics" }, topicsOf(rep, r), r);
    assert.doesNotMatch(`${n.title} ${n.why}`, BANNED);
    assert.doesNotMatch(`${n.title} ${n.why}`, /match(ed|es)?\b|opening|undefined|guarantee|SECRET/i);
    assert.equal(n.title.match(/\./g)?.length, 1, n.title);
  }
});

test("a candidate gets the topic, never Torch's notes or the company's two questions", () => {
  const seen = JSON.stringify([topicsOf(invited, "partly_confirmed"), nextFor({ kind: "job", target: "" }, topicsOf(invited, "partly_confirmed"), "partly_confirmed")]);
  assert.doesNotMatch(seen, /SECRET/);
  for (const q of invited.brief.questions) for (const s of [q.ask, q.good, q.worry, q.why]) assert.ok(!seen.includes(s));
});

test("topics speak to the person, and a person's review replaces Torch's", () => {
  const own = { answers: [{ topic: "a number they gave", clear: true, line: "" }, { topic: "what they'd change", clear: false, line: "" }] };
  assert.deepEqual(topicsOf(own, "partly_confirmed"), { clear: ["a number you gave"], unclear: ["what you'd change"] });
  assert.deepEqual(topicsOf(own, "holds_up").unclear, []);
});

test("without an account the goal waits in a cookie that says which card it came with", () => {
  const c = { hash: "a".repeat(64), at: 1798400000000, kind: "funding" as const, target: "med. devices, 50% done & más" };
  assert.deepEqual(unpackGoal(packGoal(c)), c);
  for (const bad of [undefined, "", "x", packGoal({ ...c, hash: "short" }), packGoal(c).replace("funding", "promotion"), `${"a".repeat(64)}.1798400000000.job.%`]) assert.equal(unpackGoal(bad), null);
  assert.equal(unpackGoal(packGoal({ ...c, target: "<b>" }))!.target, "", "nothing the goals table would refuse");
});

test("only the app's own goals get in", () => {
  assert.equal(goalFrom("promotion", "x"), null);
  assert.deepEqual(goalFrom("job", "  power   electronics "), { kind: "job", target: "power electronics" });
  assert.ok(sameWant({ kind: "job", target: "" }, { kind: "job", target: "" }) && !sameWant({ kind: "job", target: "" }, null));
});

test("the goal is never written where a company reads: not the engine, the report or the card", () => {
  for (const f of ["engine", "brief", "prompts"]) assert.doesNotMatch(readFileSync(`src/lib/torch/${f}.ts`, "utf8"), /goal-load|torch\/goal|\.\/goal|member_goals|set_goal/, f);
  const actions = readFileSync("src/lib/torch/actions.ts", "utf8"), at = actions.indexOf("export async function torchGoal("), body = actions.slice(at, actions.indexOf("\n}", at));
  assert.doesNotMatch(body, /\.from\(|\.rpc\(|\.update\(|\.insert\(/, "it saves through setGoal or the browser's own cookie");
  assert.match(body, /visible === true/, "shown only when they ticked it");
  assert.match(readFileSync("src/lib/torch/keep.ts", "utf8"), /set_goal", \{[^}]*p_visible: false/, "a goal carried through sign-up is private");
});
