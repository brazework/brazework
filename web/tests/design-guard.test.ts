// The redesign's rules, kept (Linear FIX-87). Form fields have 8px corners, nothing glows, nothing lifts
// on hover: one-off classes in a page are how a design system drifts, so this fails CI instead.
// BRA-79 made buttons pills, as on the landing page, so the corner rule now covers fields only.
// Avatars, dots and small chips are still round; only button-shaped things are checked.
// Run: npm test
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";

const WEB = join(__dirname, "..");
// The reel player is a full-screen cinema view with its own look.
const EXEMPT = ["src/app/(app)/projects/[id]/reel/"];

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith(".tsx") ? [p] : [];
  });
const files = walk(join(WEB, "src"))
  .map((p) => ({ path: relative(WEB, p), lines: readFileSync(p, "utf8").split("\n") }))
  .filter((f) => !EXEMPT.some((e) => f.path.startsWith(e)));

// Each match with where it is, so a failure says exactly what to fix.
const find = (re: RegExp, keep: (run: string) => boolean = () => true) =>
  files.flatMap((f) =>
    f.lines.flatMap((line, i) =>
      [...line.matchAll(re)].filter((m) => keep(classRun(line, m.index ?? 0))).map(() => `${f.path}:${i + 1}`),
    ),
  );

// The classes around a match: up to the nearest quote, backtick or brace on either side.
export function classRun(line: string, at: number): string {
  const stop = /["'`{}]/;
  let a = at;
  while (a > 0 && !stop.test(line[a - 1])) a--;
  let b = at;
  while (b < line.length && !stop.test(line[b])) b++;
  return line.slice(a, b);
}

// A button or input: a button height (h-8 to h-12, or py-2 and up) and horizontal padding.
export const buttonShaped = (run: string) =>
  /(^|\s)((sm|md):)?(h-(8|9|10|11|12)|py-(2|2\.5|3|3\.5))(?=\s|$)/.test(run) && /(^|\s)((sm|md):)?(px|pl)-[0-9.]+(?=\s|$)/.test(run);

test("the guard tells a button from an avatar or a chip", () => {
  assert.equal(buttonShaped("inline-flex h-9 items-center rounded-full px-4 text-sm"), true);
  assert.equal(buttonShaped("rounded-full border px-4 py-2 text-sm"), true);
  assert.equal(buttonShaped("size-9 rounded-full"), false, "an avatar or icon circle");
  assert.equal(buttonShaped("rounded-full px-2.5 py-1 text-xs"), false, "a small chip");
  assert.equal(classRun(`a="size-9 rounded-full" b="h-9 px-4"`, 11), "size-9 rounded-full", "one class string, not its neighbours");
});

// Form fields, line by line: every line of an <input>, <textarea> or <select> tag (attributes often
// run onto later lines), and every line of a field class constant (inputCls, selectPillCls,
// unitSelectCls …), whose string often sits on the line after its name.
export function fieldLines(lines: string[]): Set<number> {
  const out = new Set<number>();
  let inTag = false;
  let inConst = false;
  lines.forEach((line, i) => {
    if (/<(input|textarea|select)\b/.test(line)) inTag = true;
    if (/\b\w*(input|field|select)\w*(Cls|Class)\s*=(?!=)/i.test(line)) inConst = true;
    if (inTag || inConst) out.add(i);
    // A tag ends at "/>" or at a ">" that isn't an arrow; a constant ends at its semicolon.
    if (inTag && (/\/>/.test(line) || /(^|[^=])>\s*$/.test(line) || /(^|[^=\/])>\s*</.test(line) || /<\/(input|textarea|select)>/.test(line))) inTag = false;
    if (inConst && /;\s*(\/\/.*)?$/.test(line)) inConst = false;
  });
  return out;
}

test("the guard tells a field from a button", () => {
  const at = (src: string) => [...fieldLines(src.split("\n"))];
  assert.deepEqual(at(`<input className="h-10 rounded-full px-3" />`), [0]);
  assert.deepEqual(at(`<input\n  value={v}\n  onChange={(e) => set(e.target.value)}\n  className="h-10 rounded-full px-3"\n/>\n<button className="h-10 rounded-full px-4">Save</button>`), [0, 1, 2, 3, 4], "a tag over several lines, arrows included, and not the button after it");
  assert.deepEqual(at(`export const inputCls =\n  "h-11 w-full rounded-full px-3";\nconst b = "h-10 rounded-full px-4";`), [0, 1], "a constant whose string is on the next line");
  assert.deepEqual(at(`const selectPillCls = "h-9 rounded-full pl-3";`), [0]);
  assert.deepEqual(at(`<button className="h-10 rounded-full px-4">Save</button>`), []);
});

test("the real field constants are checked", () => {
  const ui = files.find((f) => f.path.endsWith(join("components", "ui.tsx")));
  assert.ok(ui, "components/ui.tsx");
  const lines = fieldLines(ui.lines);
  for (const name of ["inputCls", "selectPillCls"]) {
    const at = ui.lines.findIndex((l) => l.includes(`const ${name}`));
    assert.ok(at >= 0 && lines.has(at) && lines.has(at + 1), `${name} and its string are field lines`);
  }
});

test("form fields use rounded-lg, not pills", () => {
  const re = /(?<=^|[\s"'`])rounded-full(?=[\s"'`]|$)/g;
  const hits = files.flatMap((f) => {
    const fields = fieldLines(f.lines);
    return f.lines.flatMap((line, i) =>
      fields.has(i) ? [...line.matchAll(re)].filter((m) => buttonShaped(classRun(line, m.index ?? 0))).map(() => `${f.path}:${i + 1}`) : [],
    );
  });
  assert.deepEqual(hits, [], "a field keeps rounded-lg; only buttons are pills");
});

test("nothing glows: no accent-coloured drop shadows, no blurred glow blobs", () => {
  assert.deepEqual(find(/shadow-\[0_[1-9][0-9]*px_[^\]]*var\(--accent\)/g), [], "drop the glow; a primary button stands out by its fill");
  assert.deepEqual(find(/(?<=^|[\s"'`])blur-(2xl|3xl)(?=[\s"'`]|$)/g), [], "no glow blobs behind content");
});

test("hover doesn't lift: no translate or big-shadow hovers", () => {
  assert.deepEqual(find(/(?<=^|[\s"'`])(group-)?hover:-translate-y-/g), [], "use hover:border-line-strong or hover:bg-hover");
  assert.deepEqual(find(/hover:shadow-\[/g), [], "use hover:border-line-strong");
});
