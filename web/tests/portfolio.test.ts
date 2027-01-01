import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanEntries, handleFrom, leads, readArranged, skillsFrom, span } from "../src/lib/portfolio";

test("what's stored is read again: no markup, no odd dates, nothing without a title", () => {
  const [a, b] = cleanEntries([{ title: "Old <b>job", from: "2020-01", to: "2021-02" }, { title: "Now", from: "2025-09", to: "next year", proof: ["m-1", "x y", 4] }, { place: "nowhere" }]);
  assert.deepEqual([a.title, a.to, a.proof], ["Now", "", ["m-1"]]);
  assert.equal(b.title, "Old bjob");
  assert.deepEqual([span(a), span(b)], ["Since Sep 2025", "Jan 2020 to Feb 2021"]);
});
test("an arrangement keeps only parts there are", () => {
  assert.deepEqual(readArranged({ tone: "neon", sections: ["skills", "hack", "skills"], lead: [1, "p"] }), { tone: "plain", lead: ["p"], sections: ["skills"], entries: [], handle: null, public: false });
  assert.equal(readArranged(null).sections.length, 4);
});
test("a skill is signed or it's only used, never both", () => {
  const { skills, also } = skillsFrom([{ id: "r", title: "Static fire at 1.2 kN", detail: "", project: "", by: "Maya", role: "", on: "" }], [{ id: "p", title: "Stand", summary: "", tools: ["SolidWorks", "OpenRocket"] }]);
  assert.deepEqual(skills.map((s) => [s.name, !!s.signed, s.used]), [["Propulsion testing", true, ""], ["CAD", false, "Stand"]]);
  assert.deepEqual(also, ["OpenRocket"]);
});
test("their picks lead; with none, the signed ones do", () => {
  const ps = [{ id: "a" }, { id: "b" }, { id: "c" }];
  assert.deepEqual(leads(ps, ["c", "gone", "a"], () => 0).map((p) => p.id), ["c", "a"]);
  assert.deepEqual(leads(ps, [], (p) => (p.id === "b" ? 2 : 0)).map((p) => p.id), ["b"]);
});
test("an address from a name", () => { assert.equal(handleFrom("José", "O'Neil"), "jose-o-neil"); assert.equal(handleFrom("Li", ""), ""); });
