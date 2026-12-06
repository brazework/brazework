// A class project signed by its professor at the start and the end (supabase/class-signoffs.sql, Linear
// BRA-9): the two emails (lib/class-signoff-email.ts), how the class page reads a project's signatures
// and the export's "Class sign-off" column (lib/class-signoff-board.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildClassPlanEmail, buildClassResultEmail } from "../src/lib/class-signoff-email";
import { signoffCounts, signoffLabel, signoffLine, type BoardRow } from "../src/lib/class-signoff-board";

test("the plan email asks the professor, by class, and carries the link once", () => {
  const e = buildClassPlanEmail({ member: "Ben Cho", project: "Wind tunnel balance", className: "ME 410 · Capstone Design", link: "https://brazework.com/plan/p1an" });
  assert.equal(e.subject, "Ben Cho asked you to sign their team's plan for ME 410 · Capstone Design");
  assert.match(e.text, /as the professor of ME 410 · Capstone Design/);
  assert.match(e.text, /"Wind tunnel balance"/);
  assert.match(e.text, /Sign or decline: https:\/\/brazework\.com\/plan\/p1an/);
  assert.match(e.html, /href="https:\/\/brazework\.com\/plan\/p1an"/);
  assert.match(e.text, /works once and expires in 14 days/);
  assert.match(e.text, /You sign only the plan as it's shown/);
});

test("the result email names one result, or the first and how many more", () => {
  const one = buildClassResultEmail({ member: "Ben Cho", project: "Wind tunnel balance", className: "ME 410", first: "Drag within 0.5%", count: 1, link: "https://brazework.com/vouch/r1" });
  assert.equal(one.subject, "ME 410: Ben Cho asked you to sign \"Drag within 0.5%\"");
  assert.match(one.text, /\n {2}"Drag within 0\.5%"\n/);
  assert.ok(!/more result/.test(one.text) && !/same page/.test(one.text));
  const three = buildClassResultEmail({ member: "Ben Cho", project: "Wind tunnel balance", className: "ME 410", first: "Drag within 0.5%", count: 3, link: "https://brazework.com/vouch/r1" });
  assert.match(three.text, /"Drag within 0\.5%" and 2 more results/);
  assert.match(three.text, /They're all on the same page/);
  assert.match(three.html, /href="https:\/\/brazework\.com\/vouch\/r1"/);
});

test("both emails say it helps as evidence for ABET, never that it's approved or replaces assessment", () => {
  const all = [
    buildClassPlanEmail({ member: "A", project: "P", className: "C", link: "https://x/plan/1" }),
    buildClassResultEmail({ member: "A", project: "P", className: "C", first: "R", count: 2, link: "https://x/vouch/1" }),
  ].flatMap((e) => [e.subject, e.text, e.html]).join("\n");
  assert.match(all, /help as evidence for ABET/);
  assert.ok(!/ABET[- ]approved|approved by ABET|ABET approval/i.test(all));
  assert.ok(!/replace/i.test(all));
});

test("nothing a student types can inject markup into the email", () => {
  const e = buildClassPlanEmail({ member: "<b>Ben</b>", project: `"><script>x</script>`, className: "ME & 410", link: "https://brazework.com/plan/p" });
  assert.ok(!e.html.includes("<script>") && !e.html.includes("<b>Ben</b>"));
  assert.match(e.html, /&lt;b&gt;Ben&lt;\/b&gt;/);
  assert.match(e.html, /ME &amp; 410/);
});

const row = (r: Partial<BoardRow>): BoardRow => ({
  project_id: "p", project: "Balance", plan_state: "none", plan_signer: "", plan_signed_at: null,
  results_signed: 0, results_waiting: 0, result_signer: "", result_signed_at: null, ...r,
});

test("the class page reads both signatures, with who and when", () => {
  assert.equal(signoffLine(row({})), "Plan not signed yet · result not signed yet");
  assert.equal(signoffLine(row({ plan_state: "asked", results_waiting: 2 })), "Plan waiting for the professor · 2 results waiting");
  assert.equal(signoffLine(row({ plan_state: "signed", plan_signer: "Maya Patel", plan_signed_at: "2027-02-03T15:00:00Z", results_signed: 3, result_signer: "Maya Patel", result_signed_at: "2027-05-01T15:00:00Z" })),
    "Plan signed by Maya Patel, Feb 3 · 3 results signed by Maya Patel, May 1");
  assert.equal(signoffLine(row({ plan_state: "declined", results_signed: 1, result_signer: "Maya Patel", result_signed_at: "2027-05-01T15:00:00Z" })), "Plan not signed yet · result signed by Maya Patel, May 1");
  assert.deepEqual(signoffCounts([row({ plan_state: "signed" }), row({ results_signed: 2 }), row({})]), { plans: 1, ends: 1 });
});

test("the export's Class sign-off column", () => {
  assert.equal(signoffLabel("plan"), "Plan, signed at the start");
  assert.equal(signoffLabel("result"), "Result, signed at the end");
  assert.equal(signoffLabel(""), "");
  assert.equal(signoffLabel(undefined), "");
});

test("BRA-53: a class result's email shows the first result's date, details and evidence before the button", () => {
  const e = buildClassResultEmail({ member: "Ben Cho", project: "Wind tunnel", className: "ME 410", first: "Drag within 0.5%", count: 1, link: "https://brazework.com/vouch/x",
    facts: { date: "2026-12-05", detail: "Three runs at 20 m/s.", evidence: ["https://example.com/run.mp4", "nope"] } });
  assert.match(e.text, /December 5, 2026/);
  assert.match(e.text, /Three runs at 20 m\/s\./);
  assert.match(e.text, /https:\/\/example\.com\/run\.mp4/);
  assert.ok(!e.text.includes("nope"));
  assert.ok(e.html.indexOf("Three runs") < e.html.indexOf("See the result and sign"));
  assert.match(e.text, /about a minute/);
});
