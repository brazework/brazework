// The engineer's work record (Linear BRA-150): the leak check on public claims, the plain drafts when
// Torch is off, reading Torch's answer, and the encrypted promotion entry. Run: npm test
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import { blocking, findLeaks, scrub } from "../src/lib/leak-check";
import { notesKey, openNotes, sealNotes } from "../src/lib/promo-notes";
import { CLAIM_MAX, capClaim, metricsIn, plainDrafts, readModelDrafts } from "../src/lib/weekly-drafts";

const kinds = (s: string, src = "") => findLeaks(s, src).map((l) => l.kind);

test("plain engineering claims in any field pass", () => {
  for (const s of [
    "Cut bracket weight 18% and passed qualification at 1.5x design load.",
    "Led a 6-cycle thermal-vac test campaign on a flight unit with zero anomalies.",
    "Brought a power board from schematic to first article; 94% efficiency at full load, using Altium and SPICE.",
    "Raised batch yield 6 points by changing the reaction temperature profile (HPLC verified).",
    "Cut p95 inference latency 22% on edge hardware with a quantized model in PyTorch.",
    "Delivered a foundation redesign 3 weeks early, saving 12% concrete, checked to ASTM C39.",
  ]) assert.deepEqual(findLeaks(s), [], s);
});

test("code, links, paths, IPs and keys block", () => {
  assert.ok(kinds("Fixed it with { retry(); } in the loop").includes("code"));
  assert.ok(kinds("Rewrote SELECT id FROM orders WHERE late").includes("code"));
  assert.ok(kinds("See https://git.acme.com/x for the change").includes("link"));
  assert.ok(kinds("Moved the jobs to build.corp so they run nightly").includes("link"));
  assert.ok(kinds("Refactored /src/flight/gnc/filter.cpp for speed").includes("path"));
  assert.ok(kinds("Updated bracket_v3.sldprt to the new load case").includes("path"));
  assert.ok(kinds("Moved the rig controller to 10.2.33.4").includes("ip"));
  assert.ok(kinds("Rotated key sk_live_4f9a8b7c6d5e4f3a2b1c").includes("secret"));
  assert.equal(blocking(findLeaks("Fixed { x } at https://a.b/c")).length >= 2, true);
});

test("part numbers, identifiers, code names and tolerances warn", () => {
  const l = findLeaks("Redesigned PN-40213 for Project Falcon; renamed maxThrustLimit and tightened to ±0.02 mm", "");
  const k = l.map((x) => x.kind);
  for (const want of ["part_number", "codename", "identifier", "spec"]) assert.ok(k.includes(want as never), want);
  assert.ok(l.every((x) => x.level === "warn"));
  assert.ok(kinds("Shipped the BLACKBIRD autopilot update", "BLACKBIRD autopilot notes").includes("codename"), "an all-caps name from the notes");
  assert.deepEqual(kinds("Ran FEA and CFD on the PCB enclosure per ISO-9001"), [], "common acronyms and standards are fine");
});

test("scrub takes leaks out and keeps the sentence", () => {
  const s = scrub("Cut weight 18% on PN-40213 per https://wiki.corp/x, see /src/a/b.cpp");
  assert.ok(!/PN-40213|https|\/src/.test(s), s);
  assert.match(s, /Cut weight 18%/);
  assert.deepEqual(blocking(findLeaks(s)), []);
});

test("claims are capped at 280 characters on a word", () => {
  const long = "word ".repeat(100);
  const c = capClaim(long);
  assert.ok(c.length <= CLAIM_MAX);
  assert.ok(c.endsWith("."));
  assert.equal(capClaim("Short claim."), "Short claim.");
});

test("the plain draft, when Torch is off", () => {
  const notes = "Redesigned the GIMBAL-7 mount bracket in SolidWorks. Weight down by 18% after FEA.\nPassed qualification at 1.5x design load. See https://jira.corp/BR-4411";
  const d = plainDrafts(notes);
  assert.equal(d.by, "plain");
  assert.ok(d.promo.length >= 2);
  assert.ok(d.claim.length <= CLAIM_MAX && d.claim.length > 10, d.claim);
  assert.deepEqual(blocking(d.leaks), [], `blocking leaks in ${d.claim}`);
  assert.ok(!d.claim.includes("https"), d.claim);
  assert.ok(d.skills.includes("SolidWorks") && d.skills.includes("FEA"), d.skills.join());
});

test("numbers become metrics", () => {
  const m = metricsIn("Weight down by 18%. Throughput up by 2.5x. 3x faster builds");
  assert.ok(m.some((x) => x.change === "18%"));
  assert.ok(m.some((x) => x.change === "3x"));
});

test("Torch's answer is read, cleaned and leak-checked", () => {
  const raw = 'Sure: {"title": "Bracket redesign", "promo": ["Cut weight 18% on GIMBAL-7"], "claim": "Cut a flight bracket\'s weight 18% and passed qualification at 1.5x load.", "skills": ["FEA", "<b>x</b>"], "metrics": [{"label": "Weight", "change": "-18%"}, {"label": ""}]}';
  const d = readModelDrafts(raw, "GIMBAL-7 notes");
  assert.ok(d);
  assert.equal(d.by, "torch");
  assert.deepEqual(d.metrics, [{ label: "Weight", change: "-18%" }]);
  assert.ok(d.skills.every((s) => !/[<>]/.test(s)));
  assert.deepEqual(d.leaks, []);
  assert.equal(readModelDrafts("not json", ""), null);
  assert.equal(readModelDrafts('{"claim": "short"}', ""), null);
});

test("promotion entries are sealed to their owner", () => {
  const key = randomBytes(32);
  const sealed = sealNotes("Led the bracket redesign for GIMBAL-7; saved $40k a year.", "user-1", key);
  assert.ok(sealed.startsWith("v1."));
  assert.ok(!sealed.includes("GIMBAL"));
  assert.equal(openNotes(sealed, "user-1", key), "Led the bracket redesign for GIMBAL-7; saved $40k a year.");
  assert.equal(openNotes(sealed, "user-2", key), null, "another owner can't open it");
  assert.equal(openNotes(sealed, "user-1", randomBytes(32)), null, "nor another key");
  assert.equal(openNotes(sealed.slice(0, -2) + "AA", "user-1", key), null, "an altered entry doesn't open");
  assert.equal(notesKey({}), null);
  assert.equal(notesKey({ PROMO_NOTES_KEY: "c2hvcnQ=" }), null, "a short key is refused");
  assert.equal(notesKey({ PROMO_NOTES_KEY: key.toString("base64") })?.length, 32);
});

test("the plain draft keeps the measured result and drops code names and part numbers", () => {
  const d = plainDrafts("Ran the random vibe qual on the PHOENIX star tracker bracket (P/N 4471-220-03) this week. All 3 axes passed at 14.1 Grms, no resonance shift. Updated the test procedure so setup takes 2 hours instead of 5.");
  assert.ok(!/PHOENIX|4471|P\/N/.test(d.claim), d.claim);
  assert.match(d.claim, /14\.1 Grms/);
  assert.match(d.claim, /2 hours instead of 5/);
  assert.deepEqual(d.leaks, []);
  assert.ok(d.skills.includes("Vibration testing") && d.skills.includes("Qualification testing"), d.skills.join());
});
