import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { addDays, localDay, plausibleToday } from "../src/lib/local-day";

// localDay reads the process's time zone, so each case runs in a child process with TZ set and a fixed clock.
const dayIn = (tz: string, iso: string) =>
  execFileSync(process.execPath, ["--import", "tsx", "-e", `import("./src/lib/local-day.ts").then((m) => process.stdout.write(m.localDay(new Date(${JSON.stringify(iso)}))))`],
    { env: { ...process.env, TZ: tz }, encoding: "utf8" });

test("11pm in New York is still that day, not the UTC tomorrow", () => {
  // Dec 5, 2026 at 11pm EST is Dec 6 04:00 UTC.
  assert.equal(dayIn("America/New_York", "2026-12-06T04:00:00Z"), "2026-12-05");
});

test("early morning in Tokyo is already the next day", () => {
  assert.equal(dayIn("Asia/Tokyo", "2026-12-05T20:00:00Z"), "2026-12-06");
});

test("UTC matches the ISO date", () => {
  assert.equal(dayIn("UTC", "2026-12-05T12:00:00Z"), "2026-12-05");
});

test("addDays crosses months and years on the local calendar", () => {
  assert.equal(localDay(addDays(new Date(2026, 11, 31, 12), 1)), "2027-01-01");
  assert.equal(localDay(addDays(new Date(2026, 2, 1, 12), -1)), "2026-02-28");
});

test("plausibleToday takes a day within one of the server's UTC date, and nothing else", () => {
  const now = new Date("2026-12-18T02:00:00Z"); // Thursday evening in the Americas, Friday in UTC
  for (const ok of ["2026-12-17", "2026-12-18", "2026-12-19"]) assert.ok(plausibleToday(ok, now), ok);
  for (const bad of ["2026-12-15", "2027-01-01", "2026-02-30", "12/17/2026", "", undefined, 20261217]) assert.ok(!plausibleToday(bad, now), String(bad));
});
