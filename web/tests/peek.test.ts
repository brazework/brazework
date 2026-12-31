import assert from "node:assert/strict";
import { test } from "node:test";
import { curveOf, pasted, peekKind, readCsv, readNotebook, sealedPage, showsStill } from "@/lib/peek";

test("every kind people make has a way to be seen, and the rest say so", () => {
  assert.deepEqual(["a.png", "a.svg", "a.html", "a.csv", "a.ipynb", "a.py", "a.md", "a.stl", "a.m4a", "a.docx", "a.heic"].map(peekKind), ["image", "drawing", "page", "table", "notebook", "code", "paper", "model", "audio", "none", "none"]);
});
test("a test log draws its own curve, with its real names and peak", () => {
  const t = readCsv('time (s),thrust (N),note\n0,0,"start, cold"\n1,900,\n2,1210,\n3,1180,\n4,20,\n5,0,end');
  assert.equal(t.rows[0][2], "start, cold");
  const c = curveOf(t)!;
  assert.deepEqual([c.x, c.y, c.peak], ["time (s)", "thrust (N)", [2, 1210]]);
  assert.equal(curveOf(readCsv("part,count\nbolt,4\nnut,4\nwasher,8\nplate,1\narm,2")), null);
});
test("a notebook shows its words, code and answer, and a broken one shows nothing", () => {
  const n = readNotebook(JSON.stringify({ cells: [{ cell_type: "markdown", source: ["# Beam test\n", "Load against bend"] }, { cell_type: "code", source: "import numpy as np", outputs: [] }, { cell_type: "code", source: "fit(x, y)", outputs: [{ text: ["E = 69 GPa\n"] }] }] }));
  assert.deepEqual([n.words.split("\n")[0], n.code, n.printed], ["Beam test", "fit(x, y)", "E = 69 GPa"]);
  assert.equal(readNotebook("not json").code, "");
});
test("a paste becomes the thing it is, and a sentence stays a sentence", () => {
  assert.equal(pasted("Tested the bracket, it held 40 kg"), null);
  assert.equal(pasted("<!DOCTYPE html><html><body>hi</body></html>")?.name, "page.html");
  assert.deepEqual(pasted(`You said:\nHow thick should the rib be?\nChatGPT said:\n${"Start from the load. ".repeat(12)}`), { name: "AI chat.md", ai: true });
  assert.equal(pasted("def f(x):\n  return x\n\nimport math\nprint(f(2))\nfor i in range(3):\n  pass")?.name, "code.py");
  assert.equal(pasted("t,v\n0,1\n1,2\n2,4\n3,8")?.name, "data.csv");
});
test("a sealed page can't reach anything, and we know when it needs its script to show", () => {
  assert.match(sealedPage("<!doctype html><p>x</p>"), /default-src 'none'/);
  assert.doesNotMatch(sealedPage("<p>x</p>"), /connect-src|https:/);
  assert.equal(showsStill('<body><div id="root"></div><script>render("a long piece of script that draws everything here")</script></body>'), false);
});
