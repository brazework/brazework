// An opening as the start of a build (lib/build-for.ts): what nobody has signed for comes first, and it ends on a signature.
import assert from "node:assert/strict";
import { test } from "node:test";
import { startFor } from "@/lib/build-for";
import type { Have } from "@/lib/outside";

const have = (signed: string[]): Have => ({ signed: Object.fromEntries(signed.map((s) => [s, { id: "1", title: "t", by: "b" }])), logged: {} });
const o = { title: "Firmware intern", company: "Hartwell Labs", asks: ["C++", "PCB design"], sides: undefined, closes: null };

test("the plan starts with what nobody has signed for, and ends on asking someone who saw it", () => {
  const s = startFor(o, have(["C++"]));
  assert.deepEqual(s.plan, ["Show PCB design", "Show C++", "Ask someone who saw it work to sign"]);
  assert.equal(s.next, "Pick one thing you can build that shows PCB design");
  assert.equal(s.title, "For Firmware intern at Hartwell Labs");
});
test("an opening that names no skills uses the kind of work it is, in plain words", () => {
  const s = startFor({ ...o, asks: [], sides: ["science", "test"] }, have([]));
  assert.deepEqual(s.plan.slice(0, 2), ["Show your lab work", "Show how you test"]);
});
test("nothing to go on still leaves one thing to do, and a long title is cut at a word", () => {
  const s = startFor({ ...o, title: "Engineer ".repeat(30).trim(), asks: [], sides: [] }, have([]));
  assert.equal(s.next, "Pick one thing you can build for this");
  assert.ok(s.title.length <= 120 && s.title.endsWith("Engineer... at Hartwell Labs"));
});
test("the same role at two companies is two builds, even when the title is long", () => {
  for (const title of ["Platform engineer", "Engineer ".repeat(30).trim()]) assert.notEqual(startFor({ ...o, title }, have([])).title, startFor({ ...o, title, company: "Northmill" }, have([])).title);
});
