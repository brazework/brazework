import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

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
