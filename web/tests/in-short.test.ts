import assert from "node:assert/strict";
import { test } from "node:test";
import { inShort, withoutTitle, worthAsking } from "../src/lib/in-short";

const title = "A bracket that holds a NEMA 17 motor on our drop tower's winch";
const words = `${title}. The first two printed in PLA and sagged when the motor got hot, so I moved to PETG, thickened the ribs to 4 mm and turned the print so the layers run along the load. It has held through 40 drops.`;

test("a first sentence that only repeats the title is dropped", () => {
  assert.ok(withoutTitle(title, words).startsWith("The first two printed"));
  assert.equal(withoutTitle("Rover", "Rover that climbs stairs. It works."), "Rover that climbs stairs. It works.");
  assert.equal(withoutTitle("Rover", "Rover."), "");
});
test("what broke, the fix and the result come out in the builder's own words", () => {
  const p = inShort(withoutTitle(title, words));
  assert.deepEqual(p.map((x) => x.kind), ["broke", "fix", "result"]);
  assert.equal(p[0].text, "The first two printed in PLA and sagged when the motor got hot.");
  assert.ok(p[1].text.startsWith("I moved to PETG"));
  assert.equal(p[2].text, "It has held through 40 drops.");
});
test("no story is made up when the words don't tell one", () => {
  assert.deepEqual(inShort("Dual-deploy flight computer on an STM32."), []);
  assert.deepEqual(inShort("It broke in the cold. I am not sure why."), []);
  assert.deepEqual(inShort(""), []);
});

test("questions come from their own words and what was signed", () => {
  const q = worthAsking("Winch", "The bracket cracked at a layer line, so I turned the part. It held 40 kg.", [{ title: "Held 40 kg", by: "Lena Vogt, shop manager" }]);
  assert.equal(q.length, 3);
  assert.match(q[0], /The bracket cracked at a layer line/);
  assert.match(q[2], /^Lena Vogt signed “Held 40 kg”/);
  assert.equal(worthAsking("Winch", "A winch.", []).length, 2);
});
