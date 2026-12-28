// Torch's fields are the same list in the app and in the database, and every field the site names has a
// question. Run: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { FIELD_ASKS } from "@/components/front/cases";
import { FIELDS, fieldLabel } from "@/lib/torch/rules";

test("the database takes exactly the fields the app offers", () => {
  const sql = readFileSync(join(__dirname, "../../supabase/torch-interviews-flow.sql"), "utf8");
  const lists = [...sql.matchAll(/_field_check check \(field in \(([^)]*)\)\)/g)].map((m) => [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]).sort());
  assert.equal(lists.length, 2, "roles and interviews");
  for (const l of lists) assert.deepEqual(l, FIELDS.map((f) => f.id).sort());
});

test("every field has a name, and the site has a question for each one it lists", () => {
  assert.equal(new Set(FIELDS.map((f) => f.label)).size, FIELDS.length);
  for (const [id, ask] of Object.entries(FIELD_ASKS)) { assert.notEqual(fieldLabel(id), "STEM", id); assert.match(ask, /\?$/, id); }
  assert.equal(Object.keys(FIELD_ASKS).length, FIELDS.length - 2);
});
