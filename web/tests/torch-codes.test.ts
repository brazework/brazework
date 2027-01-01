import assert from "node:assert/strict";
import test from "node:test";
import { enforce, withoutCodes, type Evidence, type Turn } from "../src/lib/torch/rules";

// Torch cites evidence by code (E1, E2). Those codes never reach the words on a card or a brief.
const ev = (n: number, summary = "The pump lost suction overnight."): Evidence => ({ label: `E${n}`, artifact_id: null, kind: "problem", location: "", summary });
const evidence = [1, 2, 3, 4, 5].map((n) => ev(n));
const turns: Turn[] = [{ seq: 3, speaker: "person", kind: "answer", evidence_labels: [], body: "The flap sat open." }];
const cases: [string, string][] = [
  ["Gives the ~2 kPa suction cost, consistent with E2 and E1.", "Gives the ~2 kPa suction cost."],
  ["Adds grit in the rubber and dripping on fill, which supports E3 and E1.", "Adds grit in the rubber and dripping on fill."],
  ["Flow went from 21 to 19 L/min, fitting E4 and E5. The follow-up repeats it.", "Flow went from 21 to 19 L/min. The follow-up repeats it."],
  ["The answer repeats the gauge numbers (E3, E4) and the capped-inlet test (E5) without adding anything.", "The answer repeats the gauge numbers and the capped-inlet test without adding anything."],
  ["The answer restates E1 and E2 (rain barrel, flap valve).", "The answer restates what they shared (rain barrel, flap valve)."],
  ["E1 says the pump lost suction.", "What they shared says the pump lost suction."],
  ["Held 17 kPa for an hour.", "Held 17 kPa for an hour."],
  ["Imaged embryos at E1.5 and used an E12 mount.", "Imaged embryos at E1.5 and used an E12 mount."],
];
for (const [from, to] of cases) test(`codes come out: ${from.slice(0, 50)}`, () => assert.equal(withoutCodes(from, evidence, turns), to));

test("a code the person used themselves is a real name and stays", () => {
  const own = [ev(1), ev(2), ev(3, "I tested an E3 ligase.")];
  assert.equal(withoutCodes("Picked the E3 ligase by yield, consistent with E1.", own, turns), "Picked the E3 ligase by yield.");
});
test("the claim is cleaned and still cites its evidence", () => {
  const [j] = enforce([{ kind: "finding", claim: "Capped the inlet, which supports E3 and E1.", evidence: ["E1", "E3"], turns: [3] }], evidence, turns);
  assert.equal(j.claim, "Capped the inlet."); assert.deepEqual(j.evidence, ["E1", "E3"]); assert.equal(j.kept, true);
});
