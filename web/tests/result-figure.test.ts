import assert from "node:assert/strict";
import { test } from "node:test";
import { figureOf } from "../src/lib/result-figure";

test("a change is drawn to scale, and a missing unit is the other side's", () => {
  assert.deepEqual(figureOf("Cut deploys from 40 minutes to 6"), { kind: "change", from: "40", to: "6", unit: "minutes", a: 1, b: 0.15 });
  const f = figureOf("Cold start is down from 9 seconds to 1.6"); assert.equal(f?.kind === "change" && f.to, "1.6");
  const t = figureOf("Report from 3 hours to 40 minutes"); assert.ok(t?.kind === "change" && Math.abs(t.b - 40 / 180) < 1e-9); assert.ok(t?.kind === "change" && t.from === "3 hours" && t.to === "40 minutes");
  const p = figureOf("Peak pull on the line dropped from 940 N to 310 N"); assert.ok(p?.kind === "change" && p.unit === "N");
});
test("counts, short times and measures", () => {
  assert.deepEqual(figureOf("Moved 30 services onto one deploy pipeline"), { kind: "count", value: 30, unit: "services" });
  assert.deepEqual(figureOf("Rolled back a bad release in 48 seconds"), { kind: "dial", value: 48, unit: "seconds" });
  assert.deepEqual(figureOf("Static fire at 1.2 kN"), { kind: "value", value: "1.2", unit: "kN" });
  assert.deepEqual(figureOf("Reached 27.4 km and landed"), { kind: "value", value: "27.4", unit: "km" });
});
test("anything unsure is not drawn", () => {
  for (const s of ["Flight computer passed vibration test", "Won the 2026 design review", "Moved to version 3", "Lost strength at minus 40 degrees", "Mapped 4,200 packets", "Changed from 3 kg to 2 km", "Led the team from 2019 to 2024", ""]) assert.equal(figureOf(s), null, s);
});
