import assert from "node:assert/strict";
import { test } from "node:test";
import { WAYS, wayBy, waysFor } from "../src/lib/ways";
import { rounded, suggest } from "../src/lib/outside";

const none = { signed: {}, logged: {} };
test("every way has its own page, a plain id and a real date or none", () => {
  assert.equal(new Set(WAYS.map((w) => w.id)).size, WAYS.length);
  for (const w of WAYS) { assert.match(w.url, /^https:\/\//); assert.match(w.id, /^[a-z0-9-]{2,40}$/); if (w.closes) assert.ok(!Number.isNaN(Date.parse(w.closes)), w.id); }
});
test("one that has closed is gone the next day", () => {
  const on = (d: string) => waysFor(null, "student", none, d).some((w) => w.id === "doe-suli-summer-2027");
  assert.deepEqual([on("2027-01-06"), on("2027-01-07")], [true, false]);
});
test("the goal's kind leads, and student ones stay with students", () => {
  assert.equal(waysFor({ kind: "competition" }, "student", none, "2026-12-31")[0].way, "competition");
  assert.ok(waysFor(null, "professional", none, "2026-12-31").every((w) => !WAYS.find((x) => x.id === w.id)!.students));
});
test("Torch can suggest one, and a lined up one covers its sides", () => {
  const w = wayBy("way:gsoc-2027")!;
  assert.match(suggest([w], [], none)!.why, /software/i);
  assert.equal(rounded(none, [w]).find((s) => s.id === "software")!.asks!.company, "Google");
});
