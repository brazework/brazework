// The company page's example work (components/front/cases.ts, talks.ts) is whole and tells one story. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { FIELD_ASKS, JORDAN } from "@/components/front/cases";
import { TALKS } from "@/components/front/talks";

test("every conversation is whole, and the software one is Jordan's", () => {
  assert.equal(new Set(TALKS.map((t) => t.id)).size, TALKS.length);
  for (const t of TALKS) {
    assert.match(t.q, /\?$/, t.id); assert.match(t.ask, /\?$/, t.id);
    assert.ok(t.left.startsWith(t.who.split(",")[0]), `${t.id}: what was left out is about the person who answered`);
    for (const s of [t.q, t.ask, t.left, t.good, t.worry]) assert.ok(s.length < 110, s);
  }
  assert.equal(TALKS[0].ask, JORDAN.brief.questions[0].deeper);
});

test("one story: Jordan's interview and report use the hero's numbers", () => {
  assert.match(JORDAN.said, /900 ms to 220 ms/);
  assert.ok(JORDAN.held.some((h) => h.includes("900 ms") && h.includes("220 ms")));
  assert.equal(JORDAN.talk[0][0], FIELD_ASKS.software);
});
