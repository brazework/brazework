// The proof graph's trend line (lib/proof-trend.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { plotTrend, proofTrend } from "@/lib/proof-trend";

const ms = (id: string, achieved_on: string | null) => ({ id, title: id, achieved_on, signatures: [] });
const facts = [
  { project: { id: "p1", title: "Engine" }, milestones: [ms("a", "2026-03-02"), ms("b", "2026-09-20"), ms("c", null)] },
  { project: { id: "p2", title: "Arm" }, milestones: [ms("d", "2026-09-20"), ms("e", "2026-11-30")] },
];

test("results add up by day, undated ones counted from the start", () => {
  const t = proofTrend(facts, new Date("2026-12-06T00:00:00Z"));
  assert.equal(t.total, 5);
  assert.equal(t.undated, 1);
  assert.deepEqual(t.points, [{ day: "2026-03-02", total: 2 }, { day: "2026-09-20", total: 4 }, { day: "2026-11-30", total: 5 }]);
  assert.equal(t.recent, 3, "Sep 20 (two) and Nov 30 are inside 90 days");
});

test("the line only climbs and stays in its box", () => {
  const p = plotTrend(proofTrend(facts), 600, 132, 14)!;
  assert.ok(p.line.startsWith("M") && p.area.endsWith("Z"));
  const ys = p.dots.map((d) => d.y);
  for (let i = 1; i < ys.length; i++) assert.ok(ys[i] <= ys[i - 1], "a running total never dips");
  for (const d of p.dots) assert.ok(d.x >= 0 && d.x <= 600 && d.y >= 0 && d.y <= 132);
  assert.ok(p.ticks.length >= 2);
});

test("one signed day still draws a line; nothing dated draws nothing", () => {
  assert.ok(plotTrend(proofTrend([{ project: { id: "p", title: "P" }, milestones: [ms("x", "2026-05-01")] }]), 600, 132));
  assert.equal(plotTrend(proofTrend([{ project: { id: "p", title: "P" }, milestones: [ms("x", null)] }]), 600, 132), null);
});
