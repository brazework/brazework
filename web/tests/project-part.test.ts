// A person's role on a project (lib/project-part.ts, Linear FIX-319): typed by hand, cleaned the same
// way the database checks it (supabase/project-roles.sql). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { PART_MAX, cleanPart } from "@/lib/project-part";

test("keeps what the person typed, in their words", () => {
  assert.equal(cleanPart("Suspension lead"), "Suspension lead");
  assert.equal(cleanPart("CAD & 3D printing"), "CAD & 3D printing");
});

test("one line, single spaces, nothing at the ends", () => {
  assert.equal(cleanPart("  Avionics   and\nrecovery\t "), "Avionics and recovery");
  assert.equal(cleanPart("   "), "");
});

test("at most PART_MAX characters, never ending in a space", () => {
  const long = cleanPart("x".repeat(59) + " yyyy");
  assert.equal(long, "x".repeat(59));
  assert.ok(cleanPart("y".repeat(200)).length === PART_MAX);
});

test("passes the database's own check", () => {
  for (const raw of ["  Lead ", "a\u0007b", "Data\r\nanalysis", "z".repeat(90)]) {
    const t = cleanPart(raw);
    assert.ok(t.length <= 60 && t === t.trim() && !/[\u0000-\u001f\u007f]/.test(t), JSON.stringify(raw));
  }
});
