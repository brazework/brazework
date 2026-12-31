// A company's work checks (lib/work-check.ts, Linear BRA-133): where each stands, the email that sends
// the link, and the report read from org_work_check(). Run: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { answersLine } from "@/lib/work-check-report";
import { STATUS_COPY, buildWorkCheckEmail, canWithdraw, counts, repoName, reportFrom, sentLine, shortDate, type CheckStatus, type OrgWorkCheck } from "@/lib/work-check";

const base: OrgWorkCheck = {
  id: "00000000-0000-4000-8000-000000000001", email: "ava@example.com", role_title: "Firmware Intern", status: "reported",
  created_at: "2026-12-01T10:00:00Z", submitted_at: "2026-12-02T10:00:00Z", reported_at: "2026-12-08T10:00:00Z",
  repo_url: "https://github.com/demo/rover", github_login: "ava-demo",
  authorship: { theirs: 9, total: 10, from: "2026-01-05", to: "2026-03-01", proven: false },
  questions: ["Why two loops?", "What broke before the interrupt?"],
  answers: ["The outer loop holds speed, the inner current.", "Polling missed ticks at top speed."],
  result: "yellow", reasons: ["Wrote most of it.", "One answer is thin.", "Nobody vouched yet."], flags: [],
  report: { notes: [{ matches: true, note: "Two loops in loop.c." }, { matches: false, note: "General." }], follow_ups: ["What gear ratio did you pick?"], project: { name: "Rover", summary: "Drive firmware." } },
};

test("every place a check can stand has a chip, and only the five in the design read as such", () => {
  const all: CheckStatus[] = ["sent", "opened", "started", "submitted", "reported", "withdrawn", "expired"];
  for (const s of all) assert.ok(STATUS_COPY[s].chip, s);
  assert.deepEqual(["sent", "opened", "started", "reported", "expired"].map((s) => STATUS_COPY[s as CheckStatus].chip), ["Sent", "Opened", "Answering", "Ready", "Expired"]);
});

test("waiting counts the checks out with the applicant, ready counts the reports", () => {
  const rows = (["sent", "opened", "started", "submitted", "reported", "reported", "withdrawn", "expired"] as CheckStatus[]).map((status) => ({ status }));
  assert.deepEqual(counts(rows), { waiting: 3, ready: 2 });
  assert.equal(canWithdraw("started"), true);
  assert.equal(canWithdraw("reported"), false);
  assert.equal(canWithdraw("expired"), false);
});

test("the sent line and the email say how long the link works, and the email needs no account", () => {
  assert.equal(sentLine("ava@example.com"), "Sent to ava@example.com. The link works for 14 days.");
  const e = buildWorkCheckEmail({ company: "Acme <Aero>", role: "Firmware Intern", link: "https://brazework.com/check/abc" });
  assert.match(e.subject, /Acme <Aero> asked you to show your work for Firmware Intern/);
  assert.match(e.text, /https:\/\/brazework\.com\/check\/abc/);
  assert.match(e.text, /don't need an account/);
  assert.match(e.text, /14 days/);
  assert.match(e.html, /Acme &lt;Aero&gt;/);
  assert.doesNotMatch(`${e.subject} ${e.text}`, /background check|screening/i);
});

test("there is no report until a result is recorded", () => {
  assert.equal(reportFrom({ ...base, status: "submitted", result: null }), null);
  assert.equal(reportFrom({ ...base, status: "started", result: null, questions: null, answers: null }), null);
});

test("a report pairs each question with its answer and Torch's note, and keeps the follow-ups", () => {
  const r = reportFrom(base)!;
  assert.equal(r.report.applicant, "ava@example.com");
  assert.equal(r.report.checkedOn, "Dec 8, 2026");
  assert.equal(r.report.result, "yellow");
  assert.equal(r.report.reasons.length, 3);
  assert.deepEqual(r.report.questions.map((q) => [q.q, q.matches, q.note]), [["Why two loops?", true, "Two loops in loop.c."], ["What broke before the interrupt?", false, "General."]]);
  assert.equal(r.report.questions[1].answer, "Polling missed ticks at top speed.");
  assert.deepEqual(r.report.authorship, { theirs: 9, total: 10, from: "2026-01-05", to: "2026-03-01", proven: false });
  assert.equal(r.report.vouch, null);
  assert.deepEqual(r.followUps, ["What gear ratio did you pick?"]);
  assert.equal(r.repoUrl, "https://github.com/demo/rover");
  assert.equal(r.report.project.name, "Rover");
});

test("a sparse report still renders, and a link that isn't a GitHub project is never offered", () => {
  const r = reportFrom({ ...base, report: {}, authorship: null, flags: null, repo_url: "https://evil.example/x", questions: [{ q: "Why?" }], answers: null })!;
  assert.equal(r.repoUrl, "");
  assert.equal(r.report.project.name, "Their project");
  assert.deepEqual(r.report.questions, [{ q: "Why?", answer: "", matches: null, note: "" }]);
  assert.equal(r.report.authorship.proven, false);
  assert.deepEqual(r.followUps, []);
  assert.equal(repoName("https://github.com/demo/rover"), "demo/rover");
  assert.equal(shortDate("nope"), "");
  assert.equal(shortDate("2026-12-08T23:30:00Z", false), "Dec 8");
});

test("an answer Torch left no note on is unknown, never thin, and the count is left out", () => {
  const none = reportFrom({ ...base, report: {} })!;
  assert.deepEqual(none.report.questions.map((q) => q.matches), [null, null]);
  assert.equal(answersLine(none.report.questions), "");
  const partial = reportFrom({ ...base, report: { notes: [{ matches: true, note: "Two loops in loop.c." }] } })!;
  assert.deepEqual(partial.report.questions.map((q) => q.matches), [true, null]);
  assert.equal(answersLine(partial.report.questions), "");
  // A note that doesn't say either way counts as no note.
  const vague = reportFrom({ ...base, report: { notes: [{ note: "Hmm." }, { matches: "yes", note: "" }] } })!;
  assert.deepEqual(vague.report.questions.map((q) => q.matches), [null, null]);
  assert.equal(answersLine(reportFrom(base)!.report.questions), "1 of 2 answers match the code.");
});

test("the work-check pages say \"background check\" only to say it isn't one, and never \"screening\"", () => {
  for (const f of ["src/app/(company)/org/checks/page.tsx", "src/app/(company)/org/checks/[id]/page.tsx", "src/app/(company)/org/checks/checks-client.tsx", "src/lib/work-check.ts", "src/lib/work-check-send.ts"]) {
    const s = readFileSync(f, "utf8").replace(/^\s*\/\/.*$/gm, "").replace(/not a background check/g, "");
    assert.doesNotMatch(s, /background check|screening/i, f);
  }
});
