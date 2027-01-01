import assert from "node:assert/strict";
import { test } from "node:test";
import { canShow, choose, closesIn, isRef, picks, whyThis, readPost, rounded, skillsIn, suggest, technical, whatYouHave, type Outside, type Post } from "@/lib/outside";

const post = (id: string, board: string, title: string): Post => ({ id, board, title, place: "Austin, TX", url: "https://x.example/1", updated: "2026-12-01" });
const facts = [{ id: "m1", title: "Static fire at 1.2 kN", detail: "", project: { id: "p", title: "Stand" }, on: null, signers: [{ name: "Maya Patel" }] }] as unknown as Parameters<typeof whatYouHave>[0];
const have = whatYouHave(facts, [{ title: "Flight computer", summary: "", tools: ["KiCad", "Python"] }]);
const o = (id: string, asks: string[], board = "spacex"): Outside => ({ ...post(id, board, "Intern"), ref: `gh:${board}:${id}`, company: board, asks, usOnly: false, closes: null, pay: "" });

test("a posting is read for what it names, who it rules out and what it pays", () => {
  const r = readPost(post("1", "rocketlab", "Test Intern"), "&lt;p&gt;We love welding.&lt;/p&gt; What you&#39;ll do: run hot fire tests, SolidWorks and GD&amp;amp;T. Must be a U.S. person. Compensation: $28.00 USD Hourly. Benefits python club", null);
  assert.deepEqual(r.asks, ["CAD", "Tolerancing (GD&T)", "Propulsion testing"], "not the opening paragraph, and not the benefits");
  assert.equal(r.usOnly, true);
  assert.match(r.pay, /^\$28\.00/);
  assert.equal(r.company, "Rocket Lab");
});
test("skills are whole words", () => { assert.deepEqual(skillsIn("scaffold a cadence, normal performance"), []); assert.deepEqual(skillsIn("FEA in Ansys"), ["Stress analysis (FEA)"]); });
test("only technical work is listed", () => { assert.ok(technical("Propulsion Test Intern")); assert.ok(!technical("Brand Marketing Intern")); assert.ok(!technical("Accountant")); });
test("what you have keeps signed apart from logged", () => {
  assert.equal(have.signed["Propulsion testing"].by, "Maya Patel");
  assert.equal(have.logged["Circuit boards"], "Flight computer");
  assert.ok(!have.signed["Circuit boards"]);
});
test("an internship goal reads internships, nearest its words, three at most from one company", () => {
  const posts = [...["A", "B", "C", "D"].map((x, i) => post(`10${i}`, "spacex", `Propulsion Intern ${x}`)), post("200", "verkada", "Software Intern"), post("300", "relativity", "Propulsion Engineer")];
  const got = choose(posts, { kind: "internship", target: "propulsion" }, { type: "student", field: "Engineering", have });
  assert.equal(got.filter((p) => p.board === "spacex").length, 3);
  assert.ok(!got.some((p) => p.id === "300"), "a full-time job isn't an internship");
});
test("a student's job goal leaves out senior roles", () => {
  const got = choose([post("1", "spacex", "Senior Propulsion Engineer"), post("2", "spacex", "Propulsion Engineer")], { kind: "job", target: "propulsion" }, { type: "student", field: "", have });
  assert.deepEqual(got.map((p) => p.id), ["2"]);
});
test("Torch suggests what you can answer, then what rounds out the lineup, and says why", () => {
  const a = o("111", ["Propulsion testing", "CAD"]), b = o("222", ["Machine learning"]), c = o("333", ["Propulsion testing", "Circuit boards"], "astranis");
  assert.equal(suggest([b, a], [], have)?.opening.ref, a.ref);
  const next = suggest([b, c], [a], have)!;
  assert.equal(next.opening.ref, c.ref);
  assert.match(next.why, /“Static fire at 1\.2 kN” already shows it/);
  assert.match(next.why, /circuit boards, which nothing else in your lineup asks for/);
  assert.equal(suggest([a], [a], have), null);
  assert.deepEqual(canShow(a, have), ["Propulsion testing"]);
});
test("each side of the work says what shows it and who asks for it", () => {
  const r = rounded(have, [o("1", ["CAD"])]);
  assert.equal(r.find((x) => x.id === "test")!.signed!.title, "Static fire at 1.2 kN");
  assert.equal(r.find((x) => x.id === "electronics")!.logged, "Flight computer");
  assert.deepEqual(r.find((x) => x.id === "design")!.asks, { skill: "CAD", company: "spacex" });
});
test("only a known board's reference is read", () => { assert.deepEqual(isRef("gh:spacex:12345"), { board: "spacex", id: "12345" }); assert.equal(isRef("gh:nobody:12345"), null); assert.equal(isRef("gh:spacex:../1"), null); });

test("picks come best first, never twice, and none that's already lined up", () => {
  const all = [o("1", ["Propulsion testing"]), o("2", ["Python"], "relativity"), o("3", ["FPGA"], "verkada")], got = picks(all, [all[2]], have);
  assert.equal(got[0].id, "1");
  assert.equal(new Set(got.map((x) => x.ref)).size, got.length);
  assert.ok(!got.some((x) => x.id === "3"));
});
test("why names the work that shows it, and says so when it isn't signed", () => {
  assert.equal(whyThis(o("1", ["Propulsion testing"]), have).signed?.title, "Static fire at 1.2 kN");
  const l = whyThis(o("2", ["Python"]), have);
  assert.equal(l.logged, "Flight computer"); assert.equal(l.signed, null); assert.match(l.text, /Get it verified and it counts here/);
  assert.equal(whyThis({ asks: [], sides: ["science"] }, have).signed, null);
});
test("closing dates are said in words", () => {
  assert.equal(closesIn("2027-01-06", "2026-12-31"), "Closes in 6 days");
  assert.equal(closesIn("2026-12-31", "2026-12-31"), "Closes today");
  assert.equal(closesIn(null, "2026-12-31"), "No closing date given");
});
