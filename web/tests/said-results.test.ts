import assert from "node:assert/strict";
import test from "node:test";
import { sameTitle } from "../src/lib/copilot-tools";
import { saidResults } from "../src/lib/said-results";
import { EVALUATOR, cardLine } from "../src/lib/torch/prompts";
import { decide, enforce } from "../src/lib/torch/rules";

test("the result to sign comes from what they already said, in their words", () => {
  assert.deepEqual(saidResults(["I went to 5 mm because it flexed.", "It ran 200 passes at our film night with no skipped steps. Next time I would use heat-set inserts because the threads stripped once."]), ["It ran 200 passes at our film night with no skipped steps"]);
  assert.deepEqual(saidResults(["I made a thing.", "Did it work at 40 C?"]), []);
});

test("the same result in nearly the same words is one result", () => {
  assert.equal(sameTitle("Flight computer passed vibration test", "Flight computer passed the vibration test"), true);
  assert.equal(sameTitle("Flight computer passed vibration test", "Flight computer logged 40 minutes at altitude"), false);
});

test("what they explained on the way to a missed question is on the card and never counts", () => {
  const reply = (third: boolean) => JSON.stringify({ answers: [1, 2, 3].map((question) => ({ question, claim: `They explained part ${question} of it.`, explained: question === 1 && third, also: question === 2 ? "They moved the ribs to the sides so a hex key fits." : "", evidence: [], turns: [1] })) });
  const turns = [{ seq: 1, speaker: "person" as const, kind: "answer" as const, body: "x", evidence_labels: [] }];
  const judged = enforce(EVALUATOR.parse(reply(true), 3)!, [], turns as never);
  assert.equal(judged.filter((j) => j.kind === "finding").length, 2);
  assert.equal(decide(judged), "partly_confirmed");
  assert.equal(cardLine("They squeezed each jar by hand. They did not say how they ruled out the lid."), "They squeezed each jar by hand.");
  assert.equal(decide(enforce(EVALUATOR.parse(reply(false), 3)!, [], turns as never)), "not_confirmed");
});
