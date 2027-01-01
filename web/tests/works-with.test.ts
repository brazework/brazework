import assert from "node:assert/strict";
import { test } from "node:test";
import { PROOF_TOOLS } from "../src/lib/proof-tools";
import { GROUPS, accepts } from "../src/lib/works-with";
const all = GROUPS.flatMap((g) => g.items);
test("nothing is claimed that the app doesn't take", () => {
  for (const w of all) { assert.ok(accepts(w), w.name); if (w.link) assert.ok(PROOF_TOOLS.some((t) => t.id === w.link), w.name); }
});
test("every group says what isn't built", () => { for (const g of GROUPS) assert.ok(g.items.some((w) => w.how === "later"), g.name); });
