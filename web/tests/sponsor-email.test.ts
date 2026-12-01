// The emails a capstone sponsor gets (lib/sponsor-email.ts, supabase/capstone-sponsors.sql, BRA-32):
// the welcome, a milestone logged (with a sign link) and a milestone signed; each carries its follow
// link, and nothing a name or title could inject. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSponsorUpdate, buildSponsorWelcome, classLine } from "../src/lib/sponsor-email";

const base = { company: "Acme Robotics", project: "Wind tunnel balance", cls: "ME 410 · Capstone Design", term: "Spring 2027", follow: "https://brazework.com/sponsor/f0110w" };

test("the welcome says who named them, for which project, and carries the follow link", () => {
  const e = buildSponsorWelcome({ ...base, team: "Ben Cho, Ada Park", addedBy: "Maya Ortiz" });
  assert.equal(e.subject, `You're following "Wind tunnel balance", the capstone project Acme Robotics sponsors`);
  assert.match(e.text, /Maya Ortiz named Acme Robotics as the sponsor/);
  assert.match(e.text, /\(ME 410 · Capstone Design, Spring 2027\)/);
  assert.match(e.text, /Team: Ben Cho, Ada Park/);
  assert.match(e.text, /https:\/\/brazework\.com\/sponsor\/f0110w/);
  assert.match(e.html, /href="https:\/\/brazework\.com\/sponsor\/f0110w"/);
  assert.match(e.text, /stop the emails/);
  assert.ok(!/\n\n\n/.test(e.text), "no empty paragraphs when there's no team");
});

test("a logged milestone carries a sign link when there is one", () => {
  const e = buildSponsorUpdate({ ...base, kind: "logged", member: "Ben Cho", title: "Balance within 0.5%", sign: "https://brazework.com/vouch/s1gn" });
  assert.equal(e.subject, `Ben Cho logged a milestone on "Wind tunnel balance"`);
  assert.match(e.text, /waiting to be signed/);
  assert.match(e.text, /Sign it off or decline: https:\/\/brazework\.com\/vouch\/s1gn/);
  assert.match(e.html, /href="https:\/\/brazework\.com\/vouch\/s1gn"/);
  assert.match(e.text, /works once and expires in 14 days/);
  assert.match(e.text, /https:\/\/brazework\.com\/sponsor\/f0110w/);
});

test("without a sign link, a logged milestone is news only", () => {
  const e = buildSponsorUpdate({ ...base, kind: "logged", member: "Ben Cho", title: "Balance within 0.5%", sign: null });
  assert.ok(!/vouch\//.test(e.text) && !/vouch\//.test(e.html));
  assert.ok(!/Sign it off/.test(e.text));
});

test("a signed milestone names who signed it", () => {
  const e = buildSponsorUpdate({ ...base, kind: "signed", member: "Ben Cho", title: "Tunnel run at 30 m/s", signedBy: "Dr. Maya Ortiz, Professor · uhart.edu" });
  assert.equal(e.subject, `Signed: "Tunnel run at 30 m/s" (Wind tunnel balance)`);
  assert.match(e.text, /was signed by Dr\. Maya Ortiz, Professor · uhart\.edu/);
  assert.ok(!/vouch\//.test(e.text));
});

test("names and titles are escaped in the HTML", () => {
  const e = buildSponsorUpdate({ ...base, company: "<i>Evil</i>", kind: "logged", member: "<b>Eve</b>", title: `"><script>alert(1)</script>`, sign: "https://brazework.com/vouch/x" });
  assert.ok(!e.html.includes("<script>"), "no raw script tag");
  assert.ok(e.html.includes("&lt;b&gt;Eve&lt;/b&gt;"));
  const w = buildSponsorWelcome({ ...base, project: "<img src=x>", team: "", addedBy: "" });
  assert.ok(!w.html.includes("<img"));
});

test("classLine keeps what there is", () => {
  assert.equal(classLine("ME 410", ""), "ME 410");
  assert.equal(classLine(" ", "Fall 2026"), "Fall 2026");
});

test("the sponsor's note reaches the team with a link to reply, and promises nothing is shared", async () => {
  const { buildSponsorNoteToTeam } = await import("../src/lib/sponsor-email");
  const e = buildSponsorNoteToTeam({ sponsor: "Sam Rivera", company: "Acme Robotics", project: "Wind tunnel balance", body: "Can you demo it Tuesday?\nBring the weights.", first: "Ben", link: "https://brazework.com/projects/p1#sponsor" });
  assert.equal(e.subject, "Sam Rivera from Acme Robotics wrote to your team");
  assert.match(e.text, /^Hi Ben,/);
  assert.match(e.text, /  Can you demo it Tuesday\?\n  Bring the weights\./);
  assert.match(e.text, /Read it and reply: https:\/\/brazework\.com\/projects\/p1#sponsor/);
  assert.match(e.text, /isn't shared with the sponsor/);
  assert.match(e.html, /href="https:\/\/brazework\.com\/projects\/p1#sponsor"/);
});

test("a team reply reaches the sponsor with a link to write back, and carries no address", async () => {
  const { buildTeamReplyToSponsor } = await import("../src/lib/sponsor-email");
  const e = buildTeamReplyToSponsor({ author: "Ben Cho", company: "Acme Robotics", project: "Wind tunnel balance", body: "Tuesday at 3 works.", follow: "https://brazework.com/sponsor/abc" });
  assert.equal(e.subject, `Ben Cho replied about "Wind tunnel balance"`);
  assert.match(e.text, /Write back to the team: https:\/\/brazework\.com\/sponsor\/abc/);
  assert.ok(!/@/.test(e.text.replace("https://brazework.com/sponsor/abc", "")), "no email address in it");
});

test("messages are escaped in the HTML", async () => {
  const { buildSponsorNoteToTeam, buildTeamReplyToSponsor } = await import("../src/lib/sponsor-email");
  const a = buildSponsorNoteToTeam({ sponsor: "<b>Eve</b>", company: "X", project: "P", body: "<script>alert(1)</script>", link: "https://brazework.com/x" });
  const b = buildTeamReplyToSponsor({ author: "Ben", company: "X", project: "P", body: "<img src=x onerror=1>", follow: "https://brazework.com/y" });
  assert.ok(!a.html.includes("<script>") && !a.html.includes("<b>Eve") && !b.html.includes("<img"));
});
