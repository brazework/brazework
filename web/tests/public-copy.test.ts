// What the public site says, kept (BRA-8). On 2026-11-29 the founders decided Brazework is not a
// learning platform: it shows off verified class and club work, helps companies recruit students and
// connects capstone sponsors, beside the school's LMS. Copy that sells courses, grades, quizzes or
// attendance, or calls anything "ABET approved", fails CI here instead of reaching a dean.
// Comments are skipped: the code may say why a word is gone. Run: npm test
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";

const WEB = join(__dirname, "..");

// Everything a signed-out visitor can read: the landing page and its pieces, the marketing pages,
// the site's description and share image, and the plans on /pricing.
const PUBLIC = [
  "src/app/page.tsx", "src/app/layout.tsx", "src/app/opengraph-image.tsx",
  "src/app/schools", "src/app/pricing", "src/app/for", "src/app/plus", "src/app/ai", "src/app/book", "src/app/request-school",
  "src/components/landing", "src/components/home", "src/components/front-page", "src/lib/pricing.ts",
];

// Each rule: what's banned, and why, so a failure says what to write instead.
export const BANNED: { re: RegExp; why: string }[] = [
  { re: /(?<!\bof )\bcourses?\b/i, why: "Brazework doesn't run courses; say class, project or capstone" },
  { re: /\bgrad(e|es|ed|ing)\b/i, why: "faculty verify work, they don't grade it here" },
  { re: /gradebook/i, why: "no gradebook: Brazework sits beside the LMS" },
  { re: /\bquiz/i, why: "no quizzes: not a learning platform" },
  { re: /\battendance\b/i, why: "no attendance: not a learning platform" },
  { re: /\brubrics?\b/i, why: "no rubric grading: the person who saw it verifies it" },
  { re: /ABET[\s-]+(approved|accredited|certified)|approved by ABET/i, why: "never claim ABET approval" },
];

const walk = (p: string): string[] =>
  !existsSync(p) ? [] : statSync(p).isDirectory() ? readdirSync(p).flatMap((n) => walk(join(p, n))) : /\.(tsx?|md)$/.test(p) ? [p] : [];

// A line without its comment: whole-line // and {/* */} comments, and a trailing // after code
// (a URL's // has no space before it, so it stays).
export function uncommented(line: string): string {
  const t = line.trim();
  if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*") || t.startsWith("{/*")) return "";
  return line.replace(/\{\/\*.*?\*\/\}/g, "").replace(/(^|\s)\/\/\s.*$/, "");
}

export function offending(text: string, path: string): string[] {
  return text.split("\n").flatMap((line, i) => {
    const code = uncommented(line);
    return BANNED.filter((b) => b.re.test(code)).map((b) => `${path}:${i + 1} (${b.why})`);
  });
}

test("the guard skips comments and catches copy", () => {
  assert.deepEqual(offending("// no courses here", "a"), []);
  assert.deepEqual(offending('{/* the old gradebook */}<p>Hi</p>', "a"), []);
  assert.deepEqual(offending('const href = "https://example.com/x"; // grades were here', "a"), []);
  assert.equal(offending('<p>Run your courses on it.</p>', "a").length, 1);
  assert.equal(offending('body: "Grading it verifies it."', "a").length, 1);
  assert.equal(offending("Brazework is ABET-approved", "a").length, 1);
  // Words that only look close stay allowed.
  assert.deepEqual(offending('"Keep it when you graduate", "an upgrade", "Of course it is free"', "a"), []);
});

test("the public site never sells a learning platform (BRA-8)", () => {
  const files = PUBLIC.flatMap((p) => walk(join(WEB, p)));
  assert.ok(files.length > 20, `expected the public pages, found ${files.length} files`);
  const hits = files.flatMap((f) => offending(readFileSync(f, "utf8"), relative(WEB, f)));
  assert.deepEqual(hits, [], `Public copy still sells a learning platform:\n  ${hits.join("\n  ")}`);
});
