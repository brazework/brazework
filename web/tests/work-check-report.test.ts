// A work check's report (lib/work-check-report.ts, Linear BRA-130): the lines a hiring team reads.
// Run: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { RESULT_COPY, accountLine, answersLine, authorshipLine, monthYear, monthsBetween, share } from "@/lib/work-check-report";
import { SAMPLE_REPORT } from "@/lib/work-check-sample";

test("share is a whole percent, never above 100 and 0 with nothing to count", () => {
  assert.equal(share({ theirs: 212, total: 244 }), 87);
  assert.equal(share({ theirs: 0, total: 10 }), 0);
  assert.equal(share({ theirs: 5, total: 0 }), 0);
  assert.equal(share({ theirs: 12, total: 10 }), 100);
});

test("dates read as a month and year, and spans count whole months", () => {
  assert.equal(monthYear("2026-03-19"), "Mar 2026");
  assert.equal(monthYear("not a date"), "not a date");
  assert.equal(monthsBetween("2025-10-06", "2026-03-19"), 5);
  assert.equal(monthsBetween("2026-03-19", "2025-10-06"), 0);
});

test("the authorship line says how much and when, and says so plainly when none is theirs", () => {
  assert.equal(authorshipLine({ theirs: 212, total: 244, from: "2025-10-06", to: "2026-03-19", proven: true }), "Wrote 87% of the commits (212 of 244), Oct 2025 to Mar 2026.");
  assert.equal(authorshipLine({ theirs: 30, total: 30, from: "2026-11-02", to: "2026-11-28", proven: false }), "Wrote 100% of the commits (30 of 30), in Nov 2026.");
  assert.match(authorshipLine({ theirs: 0, total: 40, from: "", to: "", proven: false }), /^None of the commits/);
});

test("a typed GitHub account is never called proven", () => {
  assert.match(accountLine({ proven: true }), /so it's theirs/);
  assert.doesNotMatch(accountLine({ proven: false }), /so it's theirs/);
  assert.match(accountLine({ proven: false }), /not yet connected/);
});

test("answers are counted against the code", () => {
  assert.equal(answersLine(SAMPLE_REPORT.questions), "3 of 3 answers match the code.");
  assert.equal(answersLine([]), "No questions answered yet.");
});

test("a result explains and never decides: no pass, reject, hire or screening words", () => {
  for (const { label, line } of Object.values(RESULT_COPY)) {
    assert.doesNotMatch(`${label} ${line}`, /\b(pass|passed|fail|failed|reject|rejected|hire|do not hire|screen|screening)\b/i);
  }
});

test("the sample is a complete, made-up report: three reasons, three questions, Demo University", () => {
  assert.equal(SAMPLE_REPORT.reasons.length, 3);
  assert.equal(SAMPLE_REPORT.questions.length, 3);
  assert.equal(SAMPLE_REPORT.vouch?.org, "Demo University");
  assert.doesNotMatch(JSON.stringify(SAMPLE_REPORT), /https?:\/\//, "the sample links to no real repository or person");
});

test("the companies pages never call a work check a background check or screening, except to say it isn't one", () => {
  for (const f of ["src/app/companies/page.tsx", "src/app/companies/sample/page.tsx", "src/components/check/report.tsx"]) {
    const s = readFileSync(f, "utf8").replace(/^\s*\/\/.*$/gm, "").replace(/not a background check/g, "");
    assert.doesNotMatch(s, /background check|screening/i, f);
  }
});
