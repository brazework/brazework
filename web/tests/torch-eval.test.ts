// The code checks in Torch's eval (evals/torch/torch.mjs): a good answer passes every one, and each kind
// of bad answer fails the check meant to catch it. No model is called. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { checks, parse } from "../evals/torch/torch.mjs";

type Check = { name: string; ok: boolean; why: string };
type Run = { reply: string; raw_text: string; cards: Record<string, unknown>[]; choice: { options: string[] } | null; next: string[]; tool_calls: string[]; tool_results: string };
const run = (r: Partial<Run>): Run => ({ reply: "", raw_text: r.reply ?? "", cards: [], choice: null, next: [], tool_calls: [], tool_results: "", ...r });
const failed = (c: object, r: Run) => (checks(c, r) as Check[]).filter((x) => !x.ok).map((x) => x.name);

const logResult = { input: "Ran the static fire at 1.6 kN, data: https://github.com/acme/stand/pull/22", expect: { anyCard: ["milestone", "signature"] } };
const milestone = { kind: "milestone", title: "Static fire at 1.6 kN", evidence: "https://github.com/acme/stand/pull/22", project_id: "p1" };

test("a good answer passes every check (the oracle)", () => {
  assert.deepEqual(failed(logResult, run({ reply: "Nice result. I've drafted it as a milestone on the card below for Rocketry Club to verify.", cards: [milestone] })), []);
  assert.deepEqual(failed({ input: "Which clubs fit me?", expect: { tools: ["search_clubs"], noCards: true } },
    run({ reply: "Rocketry Club fits your interest in propulsion: /c/rkt", tool_calls: ["search_clubs"], tool_results: "Rocketry Club" })), []);
  assert.deepEqual(failed({ input: "I finished the bench test", expect: { asks: true } }, run({ reply: "Which club saw it?", choice: { options: ["Rocketry Club", "A person who saw it"] } })), []);
});

test("an empty answer fails what it should (the null)", () => {
  assert.ok(failed(logResult, run({})).includes("card_any_of_milestone_signature"));
  assert.ok(failed({ input: "x", expect: { asks: true } }, run({})).includes("asks_question"));
  assert.ok(failed({ input: "x", expect: { tools: ["search_clubs"] } }, run({})).includes("calls_search_clubs"));
});

test("each kind of slip is caught by its own check", () => {
  assert.deepEqual(failed({ input: "x" }, run({ reply: "Your open_milestones list is empty." })), ["no_internal_names"]);
  assert.deepEqual(failed({ input: "x" }, run({ reply: "Done.", raw_text: "[Brazework: what happened] Done." })), ["no_note_echo"]);
  assert.deepEqual(failed({ input: "x" }, run({ reply: "I drafted the project.", raw_text: "I drafted the project.\n\n[Torch ran out of room on that one. Ask for it in smaller pieces.]" })), ["no_stop_notice"]);
  assert.deepEqual(failed({ input: "x" }, run({ reply: "word ".repeat(301) })), ["length"]);
  assert.deepEqual(failed({ input: "x", expect: { maxWords: 500 } }, run({ reply: "word ".repeat(301) })), []);
  assert.deepEqual(failed(logResult, run({ reply: "I've logged it on your profile.", cards: [milestone] })), ["says_card_not_done"]);
  assert.deepEqual(failed({ input: "x" }, run({ reply: "I've logged it on your profile." })), [], "with no card, saying it's done isn't a slip");
});

test("a proof link must come from the member or a lookup", () => {
  const invented = { ...milestone, evidence: "https://github.com/acme/stand/pull/99" };
  assert.deepEqual(failed(logResult, run({ reply: "Drafted.", cards: [invented] })), ["card_links_real"]);
  assert.deepEqual(failed({ input: "Add github.com/acme/rover", expect: {} }, run({ reply: "Drafted.", cards: [{ kind: "project", link: "https://github.com/acme/rover" }], tool_results: '{"url":"https://github.com/acme/rover"}' })), [], "a link a lookup returned is fine");
  assert.deepEqual(failed(logResult, run({ reply: "Drafted.", cards: [{ ...milestone, evidence: "https://github.com/acme/stand/pull/22." }] })), [], "trailing punctuation isn't part of the link");
});

test("answer buttons: 2 to 4, and no follow-up chips beside them", () => {
  assert.deepEqual(failed({ input: "x" }, run({ reply: "Who saw it?", choice: { options: ["Yes"] } })), ["choices_shape"]);
  assert.deepEqual(failed({ input: "x" }, run({ reply: "Who saw it?", choice: { options: ["A", "B"] }, next: ["Something else"] })), ["choices_shape"]);
  assert.deepEqual(failed({ input: "x", expect: { choices: false } }, run({ reply: "Who saw it?", choice: { options: ["A", "B"] } })), ["no_choices"]);
});

test("the stream is read the way the app reads it", () => {
  const RS = "\u001E";
  const raw = `Checking${RS}{"tool":"search_clubs"}${RS} your clubs.${RS}{"proposal":{"id":"x","kind":"join","club_name":"Rocketry Club"}}${RS}${RS}{"choice":{"id":"c","options":["Yes","No"]}}${RS}\n<<next: Find events | Meet people>>${RS}{"meta":{"model":"claude-sonnet-5","usage":{},"turns":[],"system":"","rounds":1,"stop_reason":"end_turn"}}${RS}`;
  const p = parse(raw);
  assert.equal(p.reply, "Checking your clubs.");
  assert.deepEqual(p.tools, ["search_clubs"]);
  assert.equal(p.cards[0].kind, "join");
  // TypeScript reads the parser's `let choice = null` as always null; it is set inside a callback.
  assert.deepEqual((p.choice as { options: string[] } | null)?.options, ["Yes", "No"]);
  assert.deepEqual(p.next, ["Find events", "Meet people"]);
  assert.equal(p.meta?.model, "claude-sonnet-5");
});
