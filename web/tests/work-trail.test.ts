// The steps shown while Torch works on a paste: each one lit only by something that happened.
import assert from "node:assert/strict";
import { test } from "node:test";
import { frame, parseStream, type Proposal } from "@/lib/copilot-agent";
import type { CardOutcome } from "@/lib/ember-thread";
import type { Glance } from "@/lib/link-read";
import { endsAsking, workTrail, type TrailInput } from "@/lib/work-trail";

const page: Glance = { kind: "page", host: "mysite.dev", url: "https://mysite.dev/arm", title: "Robot arm", read: "640 words" };
const card = { id: "c1", kind: "signature", milestone_id: "", project_id: "", project_title: "Robot arm", title: "Arm lifts 2 kg", evidence: page.url!, detail: "", achieved_on: "", email: "", relationship: "other" } as Proposal;
const at = (x: Partial<TrailInput>) => workTrail({ q: "https://mysite.dev/arm", live: true, reads: [], tools: [], proposals: [], ...x });
const states = (x: Partial<TrailInput>) => at(x)?.steps.map((s) => s.state).join(" ");
const sent: CardOutcome = { kind: "signature", label: "x", state: "confirmed" };

test("each step waits for the thing it names", () => {
  assert.equal(states({}), "now next next next");
  assert.equal(at({})?.steps[0].label, "Reading mysite.dev");
  assert.equal(states({ tools: ["read_link"], reads: [page] }), "done now next next");
  assert.equal(states({ reads: [page], proposals: [card], live: false }), "done done now next");
  assert.equal(states({ reads: [page], proposals: [card], live: false, outcome: sent }), "done done done now");
});

test("nothing is ever shown as signed here: that takes the other person", () => {
  for (const outcome of [undefined, sent, { ...sent, note: "logged without asking anyone to sign it yet" }]) assert.notEqual(at({ proposals: [card], reads: [page], live: false, outcome })?.steps[3].state, "done");
});

test("logging it without asking, or dismissing it, doesn't count as an ask", () => {
  assert.equal(states({ reads: [page], proposals: [card], live: false, outcome: { ...sent, note: "logged without asking anyone to sign it yet" } }), "done done next next");
  assert.equal(states({ reads: [page], proposals: [card], live: false, outcome: { ...sent, state: "dismissed" } }), "done done next next");
  assert.equal(states({ reads: [page], proposals: [card], live: false, outcome: { ...sent, state: "failed" } }), "done done now next");
});

test("a page that wouldn't open says so, and Torch's question is the next step", () => {
  const t = at({ reads: [{ ...page, title: "", read: "", closed: "It's private." }], live: false, asked: true })!;
  assert.deepEqual(t.steps.map((s) => s.state), ["missed", "now", "next", "next"]);
  assert.equal(t.steps[0].note, "It's private.");
  assert.equal(t.steps[1].label, "Needs one answer from you");
});

test("a sentence with a card shows the steps; an ordinary question doesn't", () => {
  assert.equal(at({ q: "The arm lifts 2 kg", proposals: [card], live: false })?.steps[0].label, "Read what you wrote");
  assert.equal(at({ q: "Which clubs fit me?", tools: ["search_clubs"] }), null);
  assert.equal(at({ q: "Which clubs fit me?", live: false }), null);
});

test("what Torch opened travels in the stream without showing up as text", () => {
  const p = parseStream(`Here you go.${frame({ tool: "read_link" })}${frame({ read: page })}${frame({ proposal: card })}`);
  assert.deepEqual([p.text, p.tools, p.reads, p.proposals.length], ["Here you go.", ["read_link"], [page], 1]);
});

test("an answer that ends by asking something is waiting on the member", () => {
  for (const s of ["What did you do with it?", "Which one?\nTell me and I'll write it up.", "**Is it yours?**"]) assert.equal(endsAsking(s), true, s);
  for (const s of ["Here's your card.", "See https://a.com/?q=1 for it.", ""]) assert.equal(endsAsking(s), false, s);
});
