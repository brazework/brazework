import assert from "node:assert/strict";
import { test } from "node:test";
import { madeWith } from "@/lib/made-with";
const none = { repos: [], files: [], link: "", specs: [], tools: [], photos: 0 };
test("nothing there shows nothing", () => assert.deepEqual(madeWith(none), []));
test("each thing lands in its own group, once", () => {
  const m = madeWith({ ...none, repos: [{ full_name: "ben/winch", html_url: "https://github.com/ben/winch", events: 3 }], link: "https://github.com/ben/winch/", files: [
    { id: 1, kind: "file", name: "bracket.stl", url: null }, { id: 2, kind: "file", name: "drops.csv", url: null }, { id: 3, kind: "link", name: "", url: "https://cad.onshape.com/documents/abc" }], specs: [{ label: "Load", value: "45 kg" }], tools: ["Fusion"], photos: 1 });
  assert.deepEqual(m.map((g) => [g.kind, g.items.length]), [["cad", 2], ["code", 1], ["data", 1], ["pictures", 1], ["parts", 1], ["tools", 1]]);
  assert.equal(m[1].items[0].from, "GitHub, 3 changes recorded"); assert.equal(m[3].items[0].name, "1 photo in the updates");
});
