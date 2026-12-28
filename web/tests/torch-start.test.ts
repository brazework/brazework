// "Can't think of one?" on Torch's first step (lib/torch/start.ts): it jogs the memory, never hands out a task.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BANNED } from "@/lib/torch/rules";
import { WAYS, backBy } from "@/lib/torch/start";

test("four easier questions, each about something they already did", () => {
  assert.equal(WAYS.length, 4);
  assert.equal(new Set(WAYS.map((w) => w.id)).size, 4);
  for (const w of WAYS) {
    assert.match(w.q, /^What (broke|did you)\b.*\?$/);
    assert.match(w.hint, /\.$/);
    assert.ok(w.eg.length >= 2 && w.eg.length <= 160, "the example would fit the box");
    assert.ok(!BANNED.test(`${w.q} ${w.hint} ${w.eg}`.toLowerCase()));
    assert.doesNotMatch(`${w.q} ${w.hint}`, /imagine|pretend|suppose|would you/i);
  }
});

test("the date to come back by is never later than the link lasts, in any US time zone", () => {
  assert.equal(backBy("2027-01-11T03:20:52Z"), "January 10");
  assert.equal(backBy("2027-01-11T23:59:00Z"), "January 10");
  assert.equal(backBy("2027-01-01T00:10:00Z"), "December 31");
  assert.equal(backBy("nonsense"), "");
});
