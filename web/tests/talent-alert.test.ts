// Saved searches and the Friday alert (supabase/talent-alerts.sql): only real filters are saved, the
// alert finds people who match and had work signed this week (never backed work, never last month's),
// and a quiet week sends nothing. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Person, VerifiedRow } from "@/lib/talent";
import { buildTalentAlert, freshFromRows, savedFrom, searchHref, searchName } from "@/lib/talent-alert";

const NOW = Date.parse("2026-12-04T14:00:00Z");
const daysAgo = (n: number) => new Date(NOW - n * 86_400_000).toISOString();
const CLUB = "11111111-1111-4111-8111-111111111111";
const row = (id: string, owner: string, title: string, at: string | null, extra: Partial<VerifiedRow> = {}): VerifiedRow => ({
  id, owner_id: owner, community_id: CLUB, community_name: "Rocketry Club", title, reviewer_name: "Maya Chen", reviewer_role: "President", reviewed_at: at,
  projects: { title: "Flight computer", tags: ["avionics"], tools: ["STM32"] }, ...extra,
});
const people: Person[] = [
  { id: "ben", first_name: "Ben", last_name: "Cho", headline: "Avionics", field: "EE", open_to: ["internships"], grad_year: 2027 },
  { id: "ada", first_name: "Ada", last_name: "Ruiz", headline: "Structures", field: "ME", open_to: [], grad_year: 2028 },
  { id: "kit", first_name: "Kit", last_name: "Lee", headline: "Firmware", field: "CS", open_to: ["internships"], grad_year: 2027 },
];
const rows: VerifiedRow[] = [
  row("m1", "ben", "STM32 flight computer passes vibration test", daysAgo(2)),
  row("m2", "ben", "Telemetry link at 2 km", daysAgo(40)),
  row("m3", "ada", "Fin can survives drop test", daysAgo(1), { projects: { title: "Airframe", tags: ["composites"], tools: ["SolidWorks"] } }),
  row("m4", "kit", "Bootloader over CAN", daysAgo(30)),
  row("m5", "kit", "STM32 OTA update", null, { backed: true }),
];

test("only /talent's own filters are saved, checked; nothing set means nothing to save", () => {
  assert.equal(savedFrom({}), null);
  assert.equal(savedFrom({ seats: "1", min: "2", club: "not-a-uuid" }), null);
  assert.deepEqual(savedFrom({ q: "  STM32   flight ", club: CLUB, open: "internships", min: "3", year: "2027", level: "backed", goal: "job" }),
    { q: "STM32 flight", club: CLUB, open: "internships", min: 3, year: 2027, level: "backed" });
  assert.equal(searchHref({ q: "STM32", min: 3 }), "/talent?q=STM32&min=3");
  assert.equal(searchName({ q: "STM32", year: 2027 }), '"STM32", class of 2027');
  assert.equal(searchName({ club: CLUB }, "Rocketry Club"), "Rocketry Club");
});

test("the alert: people who match and had work signed in the last 7 days", () => {
  const all = freshFromRows(rows, people, {}, NOW);
  assert.deepEqual(all.map((m) => m.builder.person.id).sort(), ["ada", "ben"]);
  const stm = freshFromRows(rows, people, { q: "stm32" }, NOW);
  assert.deepEqual(stm.map((m) => m.builder.person.id), ["ben"], "Kit matches only through backed and month-old work");
  assert.deepEqual(stm[0].fresh.map((r) => r.id), ["m1"], "last month's signature isn't new");
  assert.deepEqual(freshFromRows(rows, people, { q: "stm32", level: "backed" }, NOW).map((m) => m.builder.person.id), ["ben"], "backed work is never new signed work");
  assert.deepEqual(freshFromRows(rows, people, { open: "internships", year: 2028 }, NOW), []);
});

test("the email names who, what and who signed; links are absolute; a quiet week sends nothing", () => {
  const search = { name: '"STM32"', filters: { q: "STM32" } };
  assert.equal(buildTalentAlert("Cara", "Acme Robotics", search, [], "https://brazework.test"), null);
  const e = buildTalentAlert("Cara", "Acme Robotics", search, freshFromRows(rows, people, { q: "stm32" }, NOW), "https://brazework.test")!;
  assert.equal(e.subject, '1 builder with new signed work for "STM32"');
  assert.match(e.text, /Ben Cho: STM32 flight computer passes vibration test \(Flight computer\), signed by Maya Chen, President\. https:\/\/brazework\.test\/u\/ben/);
  assert.match(e.text, /See them all: https:\/\/brazework\.test\/talent\?q=STM32/);
  assert.match(e.text, /Turn it off or remove the search: https:\/\/brazework\.test\/talent#saved/);
  assert.doesNotMatch(e.html, /<script|"STM32"<\/strong>/, "names are escaped in HTML");
  assert.match(e.html, /&quot;STM32&quot;/);
});
