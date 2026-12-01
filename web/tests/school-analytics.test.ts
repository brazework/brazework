// The school portal's analytics: weeks start on Monday (UTC), signed work counts in the week it was
// signed and waiting work in the week it was asked, the median time to sign ignores bad rows, and a
// streak survives a week that isn't over yet. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { fmtHours, medianHoursToSign, pct, signedStreak, weekOf, weekly, weeklySigned } from "@/lib/school-analytics";

const NOW = Date.parse("2026-12-03T15:00:00Z"); // a Thursday
const ago = (days: number, hour = 12) => new Date(NOW - days * 86_400_000 + (hour - 15) * 3_600_000).toISOString();

test("weeks start on Monday, UTC", () => {
  assert.equal(new Date(weekOf(NOW)).toISOString().slice(0, 10), "2026-11-30");
  assert.equal(new Date(weekOf(Date.parse("2026-11-30T00:00:00Z"))).toISOString().slice(0, 10), "2026-11-30");
  assert.equal(new Date(weekOf(Date.parse("2026-11-29T23:59:00Z"))).toISOString().slice(0, 10), "2026-11-23");
});

test("signed counts in the week it was signed, waiting in the week it was asked; older work falls off", () => {
  const w = weekly([
    { status: "verified", created_at: ago(10), reviewed_at: ago(1) },
    { status: "verified", created_at: ago(20), reviewed_at: ago(8) },
    { status: "pending", created_at: ago(2) },
    { status: "disputed", created_at: ago(9) },
    { status: "rejected", created_at: ago(3) },
    { status: "verified", created_at: ago(200), reviewed_at: ago(199) },
  ], NOW, 4);
  assert.equal(w.length, 4);
  assert.deepEqual(w.map((x) => x.start), ["2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30"]);
  assert.deepEqual(w.map((x) => [x.signed, x.waiting]), [[0, 0], [0, 0], [1, 1], [1, 1]]);
  assert.deepEqual(weeklySigned([ago(1), null, ago(8)], NOW, 2).map((x) => x.signed), [1, 1]);
});

test("median time to sign, and how it reads", () => {
  assert.equal(medianHoursToSign([]), null);
  assert.equal(medianHoursToSign([
    { status: "verified", created_at: ago(3), reviewed_at: ago(2) },   // 24 h
    { status: "verified", created_at: ago(5), reviewed_at: ago(2) },   // 72 h
    { status: "verified", created_at: ago(1), reviewed_at: ago(2) },   // signed before asked: ignored
    { status: "pending", created_at: ago(9) },
  ]), 48);
  assert.equal(fmtHours(null), "–");
  assert.equal(fmtHours(0.2), "12 min");
  assert.equal(fmtHours(5.4), "5 h");
  assert.equal(fmtHours(60), "2.5 days");
  assert.equal(fmtHours(24 * 14), "14 days");
});

test("a streak counts weeks in a row with signed work, through last week when this one is empty", () => {
  const wk = (signed: number[]) => signed.map((n, i) => ({ start: String(i), signed: n, waiting: 0 }));
  assert.equal(signedStreak(wk([1, 0, 2, 1, 3])), 3);
  assert.equal(signedStreak(wk([1, 2, 1, 0])), 3);
  assert.equal(signedStreak(wk([1, 0, 0])), 0);
  assert.equal(pct(1, 3), 33);
  assert.equal(pct(1, 0), 0);
});
