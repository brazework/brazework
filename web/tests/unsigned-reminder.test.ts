// The weekly "not signed yet" email's words (lib/unsigned-reminder.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { askHref, buildUnsignedReminder, unsignedSubject } from "@/lib/unsigned-reminder";

const site = "https://brazework.test";
const items = [
  { id: "m1", title: "Static fire at 1.2 kN", project_id: "p1" },
  { id: "m2", title: "Wind <tunnel> & smoke", project_id: "p2" },
  { id: "m3", title: "Arm moves", project_id: "p3" },
];

test("nothing to ask, no email", () => {
  assert.equal(buildUnsignedReminder({ first_name: "Ben", total: 0, items: [] }, site), null);
  assert.equal(buildUnsignedReminder({ first_name: "Ben", total: 2, items: null }, site), null);
});

test("the subject counts what's waiting", () => {
  assert.equal(unsignedSubject(1), "One of your results isn't signed yet");
  assert.equal(unsignedSubject(3), "3 of your results aren't signed yet");
});

test("each title links to its ask, escaped, with the rest counted", () => {
  const e = buildUnsignedReminder({ first_name: "Ben", total: 5, items }, site)!;
  assert.equal(e.subject, "5 of your results aren't signed yet");
  assert.ok(e.text.startsWith("Hi Ben,"));
  assert.ok(e.text.includes(`- Static fire at 1.2 kN: ${site}/projects/p1#milestone-m1`));
  assert.ok(e.text.includes("And 2 more on your Ask page."));
  assert.ok(e.html.includes("Wind &lt;tunnel&gt; &amp; smoke"));
  assert.ok(!e.html.includes("<tunnel>"));
  assert.ok(e.html.includes(`${site}/settings#email`));
  assert.equal(askHref(site, items[0]), `${site}/projects/p1#milestone-m1`);
});

test("no 'more' line when every result is listed", () => {
  const e = buildUnsignedReminder({ first_name: "", total: 1, items: items.slice(0, 1) }, site)!;
  assert.ok(e.text.startsWith("Hi,"));
  assert.ok(!e.text.includes("more on your Ask page"));
});
