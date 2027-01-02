// The words around a hire's fee (lib/hire-terms.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { dollars, feeSays } from "@/lib/hire-terms";

test("a hire says what it costs and where the invoice stands, and never a made-up amount", () => {
  assert.equal(dollars(3000), "$3,000");
  assert.equal(feeSays({ state: "new", fee: null }), "Which one is it?");
  assert.equal(feeSays({ state: "new", fee: 5000 }), "$5,000. We'll send the invoice");
  assert.equal(feeSays({ state: "invoiced", fee: null }), "Invoice sent");
  assert.equal(feeSays({ state: "paid", fee: 3000 }), "$3,000, paid");
  assert.equal(feeSays({ state: "waived", fee: 3000 }), "Nothing to pay");
});
