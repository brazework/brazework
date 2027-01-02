// Safari on a phone draws a second blur in one backdrop-filter as a grey box over the glass (2027-01-01), and no other browser does,
// so nothing we run in a browser here can see it. The styles are read instead.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const SRC = join(__dirname, "../src");
const files = (readdirSync(SRC, { recursive: true }) as string[]).filter((f) => /\.(css|tsx?)$/.test(f));
const blurs = (s: string) => s.split("blur(").length - 1;
/** Every backdrop-filter in `text` that blurs twice. The header's lens (light/liquid.tsx) is a blur itself, so nothing goes beside it. */
function twice(text: string) {
  const plain = text.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...plain.matchAll(/(?:backdrop-filter|--lens)\s*:\s*([^;}`]+)/g)].map((m) => m[1].trim()).filter((v) => {
    const beside = v.replace(/var\(--lens(?:,\s*[a-z-]+\([^()]*\))?\)/g, "");
    return blurs(v) > 1 || (beside !== v && blurs(beside) > 0);
  });
}

test("no backdrop-filter blurs twice", () => {
  assert.deepEqual(twice("a { backdrop-filter: blur(8px) blur(6px); }"), ["blur(8px) blur(6px)"]);
  assert.deepEqual(twice("a { backdrop-filter: var(--lens, blur(8px)) blur(6px); }").length, 1);
  assert.deepEqual(twice("a { backdrop-filter: var(--lens, blur(14px)) saturate(1.7); }"), []);
  for (const f of files) assert.deepEqual(twice(readFileSync(join(SRC, f), "utf8")), [], f);
});
