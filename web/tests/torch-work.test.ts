import assert from "node:assert/strict";
import { test } from "node:test";
import { enough, fitsOf, newFits, parseWork, tableOf, workPrint, workPrompt, type Work } from "../src/lib/torch-work";

const W: Work = { title: "Third burn", summary: "regulator was sticking. swapped the spring. held 21 bar for 4.1 sec this time, my labmate Dana watched", details: "", tools: [], posts: [], photos: [], files: [{ name: "burn.csv", text: "420 rows. chamber (bar): lowest 0, highest 20.4." }] };
const said = (o: Record<string, unknown> = {}) => JSON.stringify({ name: "Regulator fix", writeup: "I swapped the spring.", skills: [], result: { title: "Held 21 bar for 4.1 sec", detail: "", quote: "held 21 bar for 4.1 sec" }, question: "You wrote 21 bar but the file peaks at 20.4. Which?", saw: { name: "Dana", quote: "my labmate Dana watched" }, ...o });

test("a table is read whole, not guessed from its first rows", () => {
  const csv = ["t,bar", ...Array.from({ length: 200 }, (_, i) => `${i},${i === 150 ? 20.4 : 1}`)].join("\n");
  assert.equal(tableOf(csv), "200 rows. t: lowest 0, highest 199. bar: lowest 1, highest 20.4.");
  assert.equal(tableOf("just some words\nand more"), "");
  assert.match(workPrompt(W), /File they added, burn\.csv: 420 rows/);
});
test("a number nobody wrote never reaches the person", () => {
  assert.equal(parseWork(said(), W)!.result!.title, "Held 21 bar for 4.1 sec");
  assert.equal(parseWork(said({ writeup: "I held 35 bar." }), W)!.writeup, "");
  assert.equal(parseWork(said({ result: { title: "Held 35 bar", detail: "", quote: "held 21 bar for 4.1 sec" } }), W)!.result, null);
  assert.equal(parseWork(said({ result: { title: "Held 21 bar", detail: "", quote: "it was amazing" } }), W)!.result, null);
});
test("a signer has to be somebody they named", () => {
  assert.equal(parseWork(said(), W)!.saw!.name, "Dana");
  assert.equal(parseWork(said({ saw: { name: "Sam", quote: "my labmate Dana watched" } }), W)!.saw, null);
});
test("what can't be read is nothing, not a guess", () => { assert.equal(parseWork("not json", W), null); assert.equal(parseWork(null, W), null); });
test("matches come from the work's words, and only new ones are news", () => {
  const needs = [{ id: "n1", company: "Acme", title: "Test stand", needs: ["regulator"] }, { id: "n2", company: "Bolt", title: "Watches", needs: ["watchmaking"] }];
  const f = fitsOf(W.summary, { needs, open: [], ways: [] });
  assert.deepEqual(f.map((x) => x.ref), ["need:n1"]);
  assert.equal(newFits(f, f).length, 0); assert.equal(newFits([], f).length, 1);
});
test("the same work isn't read twice, and too little isn't read at all", () => {
  assert.equal(workPrint(W), workPrint({ ...W })); assert.notEqual(workPrint(W), workPrint({ ...W, summary: "other" }));
  assert.equal(enough({ ...W, title: "x", summary: "", files: [] }), false);
});
