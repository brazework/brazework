import assert from "node:assert/strict";
import { test } from "node:test";
import { workName } from "@/lib/work-name";

test("a piece of work is named by the thing, in their words", () => {
  assert.equal(workName("I built a motor mount for our robot arm. The old one cracked."), "Motor mount for our robot arm");
  assert.equal(workName("I grew oyster mushrooms on used coffee grounds to see if pasteurizing them first matters"), "I grew oyster mushrooms on used coffee grounds");
  assert.equal(workName("I printed a motor bracket for our belt drive after the first one cracked at the corner."), "Motor bracket for our belt drive");
  assert.equal(workName("a 1.2 kN test stand"), "A 1.2 kN test stand", "a number isn't the end of a sentence");
  assert.equal(workName("Line-following rover"), "Line-following rover");
  assert.equal(workName("  "), "");
});

test("a long one is cut at a word, never mid-word or on a small word", () => {
  const t = workName("Reworked the entire hydraulic braking assembly and its mounting hardware for the student formula car of our team");
  assert.ok(t.length <= 80);
  assert.ok(!/\s(a|the|for|of|and)$/i.test(t));
});
