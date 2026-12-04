// The student portal's activity list (BRA-79): grouped by day, newest first, Today and Yesterday by
// name. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { groupByDay, type Activity } from "@/lib/activity-days";

const row = (id: string, at: string): Activity => ({ id, title: id, where: "ME 410", status: "verified", at, href: "/" });
const NOW = Date.parse("2026-12-04T15:00:00Z");

test("groups by day, newest day and newest row first", () => {
  const out = groupByDay([row("a", "2026-11-29T10:00:00Z"), row("b", "2026-12-04T09:00:00Z"), row("c", "2026-12-04T13:00:00Z"), row("d", "2026-12-03T08:00:00Z")], NOW);
  assert.deepEqual(out.map(([d, rows]) => [d, rows.map((r) => r.id)]), [["Today", ["c", "b"]], ["Yesterday", ["d"]], ["Sun, Nov 29", ["a"]]]);
});

test("nothing in, nothing out", () => {
  assert.deepEqual(groupByDay([], NOW), []);
});
