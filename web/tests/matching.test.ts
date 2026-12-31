import assert from "node:assert/strict";
import { test } from "node:test";
import { byWords, matchesFor, parseNeeds, parseReading, readPrompt, readingPrint, type Person } from "../src/lib/matching";

const person = (uid: string, results: [string, string, string][], ask: Person["ask"] = null): Person => ({ uid, first_name: "Ana", last_name: uid, headline: "Secret headline", field: "", account_type: "student", avatar_path: "", open_to: [], ask, results: results.map(([id, title, detail]) => ({ id, title, detail, project: "P", project_id: "p", by: "Dana Ruiz", at: "", on: "2026-12-01" })) });
const ana = person("a", [["r1", "Static fire at 1.2 kN", "Read from a load cell at 1 kHz"]]), leo = person("l", [["r2", "Grew mushrooms", ""]]);

test("a need is shown only by a result that says so", () => {
  assert.deepEqual(byWords(["load cells", "welding"], ana.results).map((r) => r.result), ["r1", null]);
  assert.deepEqual(byWords(["load cells"], leo.results).map((r) => r.result), [null]);
});
test("Torch gets the signed work, and never who it belongs to", () => {
  const p = readPrompt({ title: "Stand", working_on: "A test stand <b>", needs: ["load cells"] }, [ana]);
  assert.match(p, /P1\n {2}R1\. Static fire/);
  assert.doesNotMatch(p, /Ana|headline|<b>/i);
});
test("Torch's reading is held to the needs and results it was given", () => {
  const raw = JSON.stringify({ people: [{ person: "P1", needs: [{ need: "N1", result: "R1", why: "R1 reads a load cell." }, { need: "N2", result: "R9", why: "made up" }] }] });
  const [a, l] = parseReading(raw, ["thrust", "welding"], [ana, leo])!;
  assert.deepEqual(a.reasons, [{ need: "thrust", result: "r1", why: "reads a load cell." }, { need: "welding", result: null, why: "" }]);
  assert.ok(l.reasons.every((r) => r.result === null));
  assert.equal(parseReading("not json", ["x"], [ana]), null);
});
test("nobody shows without a reason, and a yes comes first", () => {
  const yes = person("y", [["r3", "Load cell rig", ""]], { id: "1", state: "yes", at: "" });
  assert.deepEqual(matchesFor({ needs: ["load cells", "static fire"], reading: [] }, [leo, ana, yes]).map((m) => m.person.uid), ["y", "a"]);
});
test("a saved reason goes when its result does", () => {
  const reading = [{ uid: "a", reasons: [{ need: "load cells", result: "gone", why: "old" }] }];
  assert.equal(matchesFor({ needs: ["load cells"], reading }, [ana])[0].reasons[0].result, "r1");
  assert.notEqual(readingPrint(["a"], [ana]), readingPrint(["b"], [ana]));
});
test("needs come back clean or not at all", () => {
  assert.deepEqual(parseNeeds('{"title":"Test stand","needs":["load cells","load cells"," "]}'), { title: "Test stand", needs: ["load cells"] });
  assert.equal(parseNeeds(null), null);
});
