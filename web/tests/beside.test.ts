import assert from "node:assert/strict";
import { test } from "node:test";
import { besideWork } from "@/lib/torch/beside";
const q = (ask: string) => ({ ask, kind: "deeper", good: "", worry: "" }) as never;
const work = [{ id: "a", title: "Static fire at 1.2 kN", by: "Maya" }, { id: "b", title: "Flight computer passed vibration test", by: "Maya" }];
test("a question sits beside the result it's about, once, and beside nothing when it's about neither", () => {
  assert.deepEqual(besideWork([q("Your static fire held 1.2 kN. What was the peak?"), q("What failed first on the fire stand?")], [], work, "").map((w) => w?.id), ["a", undefined]);
  assert.deepEqual(besideWork([q("Which test did you run on the bracket?")], [], work, "Small engine test stand"), [null]);
  assert.deepEqual(besideWork([q("How do you plan a week?")], [], work, ""), [null]);
});
