// The signing rate's rows and verdict (lib/signing-rate.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { duration, rate7, rateRows, rateVerdict, trend, type RateStats, type SigningRate } from "@/lib/signing-rate";

const s = (o: Partial<RateStats>): RateStats => ({ asked: 0, signed: 0, signed_7d: 0, declined: 0, expired: 0, open: 0, settled: 0, median_hours: null, ...o });

test("the 7-day rate is over the asks old enough to judge", () => {
  assert.equal(rate7(s({ asked: 10, settled: 8, signed_7d: 6 })), 75);
  assert.equal(rate7(s({ asked: 3, settled: 0 })), null);
  assert.equal(rate7(undefined), null);
});

test("durations read as hours, then days", () => {
  assert.equal(duration(9.54), "9.5 h");
  assert.equal(duration(60), "2.5 d");
  assert.equal(duration(null), "–");
});

test("the trend is in points against the 30 days before", () => {
  assert.equal(trend(60, 48), "+12 pts");
  assert.equal(trend(40, 45), "−5 pts");
  assert.equal(trend(50, 50), "0 pts");
  assert.equal(trend(50, null), "–");
});

const m: SigningRate = {
  days: 30, enough: 20,
  current: { all: s({ asked: 30, settled: 25, signed_7d: 15, signed: 18, median_hours: 30, declined: 2, expired: 3, open: 4 }), person: s({ asked: 20, settled: 16, signed_7d: 8 }), club: s({ asked: 10, settled: 9, signed_7d: 7 }) },
  prior: { all: s({ asked: 20, settled: 20, signed_7d: 10 }) },
};

test("rows: every ask first, then only the kinds that were asked", () => {
  const rows = rateRows(m);
  assert.deepEqual(rows.map((r) => r.who), ["all", "person", "club"]);
  assert.equal(rows[0].rate, "60%");
  assert.equal(rows[0].trend, "+10 pts");
  assert.equal(rows[0].median, "30 h");
  assert.equal(rows[0].thin, false);
  assert.equal(rows[1].thin, true); // 16 settled, under 20
});

test("the verdict says plainly when there's too little data", () => {
  assert.match(rateVerdict(m), /^60% of asks were signed within 7 days, over 25 asks/);
  assert.match(rateVerdict({ ...m, current: { all: s({ asked: 4, settled: 1 }) } }), /^Too little to go on: 1 ask old enough/);
  assert.match(rateVerdict({ ...m, current: {} }), /^No asks to sign/);
});
