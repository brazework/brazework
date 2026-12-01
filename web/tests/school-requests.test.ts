// Club verification requests: "waiting N days" and the reminder email (lib/school-requests.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSchoolReminder, needsYou, waitedFor } from "@/lib/school-requests";

const now = new Date("2026-11-30T12:00:00Z");

test("how long a request has waited", () => {
  assert.equal(waitedFor("2026-11-30T08:00:00Z", now), "Waiting since today");
  assert.equal(waitedFor("2026-11-29T11:00:00Z", now), "Waiting 1 day");
  assert.equal(waitedFor("2026-11-21T12:00:00Z", now), "Waiting 9 days");
  assert.equal(waitedFor("not a date", now), "Waiting since today");
});

const base = { firstName: "Ben", club: "Robotics Club", school: "University of Hartford", where: "College of Engineering", days: 8, requester: "Sam Student", link: "https://brazework.com/school#club-requests" };

test("the week reminder goes to the dean's office, with the link and the badge it earns", () => {
  const e = buildSchoolReminder({ ...base, stage: "week" });
  assert.equal(e.subject, "Robotics Club has waited a week to be verified as a University of Hartford club");
  assert.match(e.text, /^Hi Ben,/);
  assert.match(e.text, /Sam Student asked 8 days ago for Robotics Club to be listed as a University of Hartford club in College of Engineering\./);
  assert.match(e.text, /placed in your college, so the dean's office decides it/);
  assert.match(e.text, /Review it: https:\/\/brazework\.com\/school#club-requests/);
  assert.match(e.text, /"University of Hartford club" badge/);
  assert.match(e.html, /href="https:\/\/brazework\.com\/school#club-requests"/);
});

test("a request nobody placed asks the campus to place it", () => {
  const e = buildSchoolReminder({ ...base, stage: "week", where: "" });
  assert.match(e.text, /listed as a University of Hartford club\./);
  assert.match(e.text, /hasn't been placed in a college yet/);
});

test("the two-week reminder speaks to campus admins", () => {
  const e = buildSchoolReminder({ ...base, stage: "fortnight", firstName: "", days: 15, requester: "" });
  assert.equal(e.subject, "Robotics Club has waited two weeks to be verified as a University of Hartford club");
  assert.match(e.text, /^Hi,/);
  assert.match(e.text, /Its officers asked 15 days ago/);
  assert.match(e.text, /as a campus admin: the dean's office hasn't decided it yet/);
});

test("names are escaped in the email's HTML", () => {
  const e = buildSchoolReminder({ ...base, stage: "week", club: "<b>Hax</b> & Co" });
  assert.ok(e.html.includes("&lt;b&gt;Hax&lt;/b&gt; &amp; Co"));
  assert.ok(!e.html.includes("<b>Hax</b>"));
});

test("a request needs you when you place it (campus, unplaced) or decide it (the dean's office)", () => {
  assert.equal(needsYou({ can_place: true, can_decide: true, unit_id: null }), true);
  assert.equal(needsYou({ can_place: false, can_decide: true, unit_id: "eng" }), true);
  assert.equal(needsYou({ can_place: true, can_decide: false, unit_id: "eng" }), false, "a department admin who placed it, but can't decide it");
  assert.equal(needsYou({ can_place: false, can_decide: false, unit_id: "me" }), false, "view-only");
});
