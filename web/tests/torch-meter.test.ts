// Torch's daily meter (components/copilot/torch-meter.tsx, Linear BRA-116), and a guard for the
// text that replaced the credit tags. Run: npm test
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TorchMeter, torchLimit } from "@/components/copilot/torch-meter";
import { EMBER_DAILY_LIMIT } from "@/lib/pricing";

const meter = (remaining: number) => renderToStaticMarkup(createElement(TorchMeter, { remaining }));

test("the day's total: Free's limit, unless more is left than Free ever has", () => {
  assert.equal(torchLimit(9), EMBER_DAILY_LIMIT.free);
  assert.equal(torchLimit(EMBER_DAILY_LIMIT.free), EMBER_DAILY_LIMIT.free);
  assert.equal(torchLimit(EMBER_DAILY_LIMIT.free + 1), EMBER_DAILY_LIMIT.plus);
});

test("with some left, it says how many of how many, and the meter says the same", () => {
  const html = meter(9);
  assert.match(html, new RegExp(`9 of ${EMBER_DAILY_LIMIT.free} left today`));
  assert.match(html, /aria-valuenow="9"/);
  assert.match(html, new RegExp(`aria-valuemax="${EMBER_DAILY_LIMIT.free}"`));
  assert.doesNotMatch(html, /#d97706/, "not amber when plenty is left");
});

test("running low turns the bar amber", () => {
  assert.match(meter(2), /#d97706/);
  assert.match(meter(3), /#d97706/);
});

test("used up: when it refills and a way to more, never a negative count", () => {
  for (const html of [meter(0), meter(-3)]) {
    assert.match(html, /Used up today · refills at midnight UTC/);
    assert.match(html, /href="\/plus"/);
    assert.match(html, /aria-valuenow="0"/);
    assert.doesNotMatch(html, /\d+ of \d+ left today/);
  }
});

// When the "· 1 credit" tags came out of template strings, a "$" was left in front of the words
// ("$Checks Brazework…"). A template literal whose text starts with "$" and a word is that mistake.
test("no stray $ left in front of a word in a template string", () => {
  const SRC = join(__dirname, "..", "src");
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(f)) files.push(p);
    }
  };
  walk(SRC);
  const bad = files.flatMap((p) => readFileSync(p, "utf8").split("\n").flatMap((line, i) =>
    /`\$[A-Za-z]/.test(line) ? [`${relative(SRC, p)}:${i + 1}`] : []));
  assert.deepEqual(bad, []);
});
