// The vouch email (lib/vouch-email.ts): who's asking, what for, the link, and nothing a name or title
// could inject. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildVouchEmail, asSigner } from "../src/lib/vouch-email";

test("the email says who asked, what for, and carries the link", () => {
  const e = buildVouchEmail({ member: "Ben Cho", title: "Static fire at 1.2 kN", project: "Liquid engine", relationship: "professor", link: "https://brazework.com/vouch/abc" });
  assert.equal(e.subject, 'Ben Cho asked you to sign "Static fire at 1.2 kN"');
  assert.match(e.text, /listed you as a professor/);
  assert.match(e.text, /"Static fire at 1\.2 kN"\n  Liquid engine/);
  assert.match(e.text, /https:\/\/brazework\.com\/vouch\/abc/);
  assert.match(e.html, /href="https:\/\/brazework\.com\/vouch\/abc"/);
  assert.match(e.text, /expires in 14 days/);
});

test("names and titles are escaped in the HTML", () => {
  const e = buildVouchEmail({ member: "<b>Eve</b>", title: `"><script>alert(1)</script>`, project: "", relationship: "mentor", link: "https://brazework.com/vouch/x" });
  assert.ok(!e.html.includes("<script>"), "no raw script tag");
  assert.ok(e.html.includes("&lt;b&gt;Eve&lt;/b&gt;"));
});

test("no name still reads well", () => {
  assert.equal(buildVouchEmail({ member: "", title: "T", project: "", relationship: "other", link: "https://x.test/v" }).subject, 'Someone asked you to sign "T"');
});

test("BRA-53: the subject names the course and milestone; the body shows the work before the button", () => {
  const e = buildVouchEmail({ member: "Eli Moreno", title: "Drive train passed a 30-minute endurance run", project: "Stair climber", relationship: "professor",
    link: "https://brazework.com/vouch/t", where: "ME 410", date: "2026-12-05", detail: "Ran 30 minutes at full load; no slip.", evidence: ["https://youtu.be/abc", "not a link"] });
  assert.equal(e.subject, 'ME 410: Eli Moreno asked you to sign "Drive train passed a 30-minute endurance run"');
  assert.match(e.text, /December 5, 2026/);
  assert.match(e.text, /Ran 30 minutes at full load/);
  assert.match(e.text, /https:\/\/youtu\.be\/abc/);
  assert.ok(!e.text.includes("not a link"));
  assert.ok(e.html.indexOf("Ran 30 minutes") < e.html.indexOf("See it and sign"), "the work comes before the button");
  assert.match(e.text, /It takes about a minute/);
  assert.ok(!/vouch for/i.test(e.text), "one word: sign");
});

test("the ask says who saw it once: \"someone who saw this\", never \"someone who saw the work who saw this\"", () => {
  assert.equal(asSigner("other"), "someone");
  assert.equal(asSigner("professor"), "a professor");
  const mail = buildVouchEmail({ member: "Ben Cho", title: "It runs", project: "Rig", relationship: "other", link: "https://brazework.com/vouch/x" });
  for (const body of [mail.text, mail.html]) { assert.match(body, /listed you as someone who saw this happen/); assert.doesNotMatch(body, /saw the work who saw/); }
});
