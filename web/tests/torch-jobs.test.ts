import assert from "node:assert/strict";
import test from "node:test";
import type { Proposal } from "../src/lib/copilot-agent";
import type { CardOutcome } from "../src/lib/ember-thread";
import { JOBS, jobBrief, jobFor, jobTrail } from "../src/lib/torch-jobs";

const [openings, research, signed, resume] = JOBS;
const base = { live: true, tools: [] as string[], proposals: [] as Proposal[], text: "" };
const said = (state: CardOutcome["state"]): CardOutcome => ({ kind: "signature", label: "", state });
const states = (t: ReturnType<typeof jobTrail>) => t.steps.map((s) => s.state).join(" ");
const apply = { id: "a", kind: "apply", role_id: "r", title: "Flight software", company: "Acme", note: "", results: [], needs: [] } as Proposal;
const ask = { id: "s", kind: "signature", milestone_id: "m", project_id: "p", project_title: "", title: "", evidence: "", detail: "", achieved_on: "", email: "", relationship: "" } as Proposal;

test("a job is known by its own words, so a saved chat shows its steps again", () => {
  for (const j of JOBS) assert.equal(jobFor(` ${j.ask}${j.finish ? "Acme" : ""} `)?.id, j.id);
  assert.equal(jobFor("Research "), null, "nothing named yet");
  assert.equal(jobFor("Find me a job"), null);
});

test("openings: each step waits for the thing that really happened, and stops at the member's yes", () => {
  assert.equal(states(jobTrail(openings, base)), "now next next next");
  assert.equal(states(jobTrail(openings, { ...base, tools: ["my_record"] })), "now next next next");
  assert.equal(states(jobTrail(openings, { ...base, tools: ["my_record", "find_opportunities"] })), "done now next next");
  assert.equal(states(jobTrail(openings, { ...base, live: false, tools: ["find_opportunities"], proposals: [apply] })), "done done done now");
  assert.equal(states(jobTrail(openings, { ...base, live: false, tools: ["find_opportunities"], proposals: [apply], outcome: said("confirmed") })), "done done done done");
});

test("openings: with nothing that fits it says so, and never claims a note or a send", () => {
  const t = jobTrail(openings, { ...base, live: false, tools: ["find_opportunities"], text: "Nothing fits yet." });
  assert.equal(states(t), "done done missed next");
  assert.equal(t.steps[2].label, "Nothing to send yet");
});

test("signed: a yes sends the ask, and then it waits for the person, not for Torch", () => {
  assert.equal(states(jobTrail(signed, { ...base, live: false, tools: ["my_record"], proposals: [ask] })), "done done now next");
  assert.equal(states(jobTrail(signed, { ...base, live: false, tools: ["my_record"], proposals: [ask], outcome: said("confirmed") })), "done done done now");
  assert.equal(states(jobTrail(signed, { ...base, live: false, tools: ["my_record"], proposals: [ask], outcome: said("dismissed") })), "done done missed next");
});

test("résumé: done only when the words are all there", () => {
  assert.equal(states(jobTrail(resume, { ...base, tools: ["my_record"], text: "Cut" })), "done now");
  assert.equal(states(jobTrail(resume, { ...base, live: false, tools: ["my_record"], text: "Cut 2.3 s" })), "done done");
});

test("Torch gets a brief for a job, still has it when it carries on after a yes, and has none for a plain question", () => {
  assert.match(jobBrief([openings.ask]), /propose_apply/);
  assert.match(jobBrief([signed.ask, ""]), /propose_signature/);
  assert.equal(jobBrief([openings.ask, "What is a harmonic drive?"]), "");
  assert.equal(jobBrief([]), "");
});

test("research: read, searched and written each wait for the real thing", () => {
  assert.equal(states(jobTrail(research, { ...base, tools: ["my_record"] })), "done now next");
  assert.equal(states(jobTrail(research, { ...base, live: false, tools: ["my_record", "web_search"], text: "They build arms." })), "done done done");
  assert.equal(states(jobTrail(research, { ...base, live: false, tools: ["my_record"], text: "From what I know" })), "done missed done", "it wrote one, and says it never searched");
});
