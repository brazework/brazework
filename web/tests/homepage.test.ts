// The homepage (components/front-page) says only what people get today, credits every photo, and touches no other page.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { BOTH, PAIN, TO_COMPANIES } from "@/components/front-page/words";

const WEB = join(__dirname, ".."), DIR = join(WEB, "src/components/front-page");
const read = (f: string) => readFileSync(join(DIR, f), "utf8");
const pages = readdirSync(DIR).filter((f) => f.endsWith(".tsx"));

test("it opens on the pain, then one line for both sides, and never promises a reply or a job", () => {
  assert.match(read("opening.tsx"), /<h1[^>]*>\{PAIN\}<\/h1>/);
  assert.equal(PAIN, "Interviews should be about the work.");
  assert.match(read("opening.tsx"), /import \{ BOTH, PAIN \}/);
  assert.ok(BOTH && TO_COMPANIES);
  // The company line opens the Companies page, not the homepage.
  assert.match(readFileSync(join(__dirname, "../src/app/companies/page.tsx"), "utf8"), /<CompanyOpening \/>/);
  assert.match(readFileSync(join(__dirname, "../src/components/front/page-opening.tsx"), "utf8"), /<h1[^>]*>\{TO_COMPANIES\}<\/h1>/);
  for (const f of pages) assert.doesNotMatch(read(f), /get (more|a) (replies|reply|interviews?)(?! me)|get hired|guarantee/i, f);
});

test("nothing on it offers a feature that isn't live yet", () => {
  for (const f of pages) assert.doesNotMatch(read(f).replace(/\/\/.*$/gm, ""), /opportunit/i, f);
});

test("every photo is there, and each project is linked to its source", () => {
  const wall = read("kinds-scene.tsx");
  const short = [...`${wall}${read("quiet.tsx")}`.matchAll(/(?:src|pic): "([a-z0-9]+-\d)"/g)].map((m) => `/open/${m[1]}.jpg`);
  const whole = [...`${read("quiet.tsx")}${read("example.ts")}`.matchAll(/(?:src|pic): "(\/(?:open|front)\/[a-z0-9-]+\.jpg)"/g)].map((m) => m[1]);
  const all = [...short, ...whole];
  assert.ok(all.length >= 8);
  assert.equal(whole.length, 4, "two people and the example's two photos; platform work is drawn (pipeline.tsx)");
  for (const f of all) assert.ok(existsSync(join(WEB, "public", f)), f);
  const credits = readFileSync(join(WEB, "public/front/CREDITS.txt"), "utf8");
  for (const f of whole.filter((x) => x.startsWith("/front/"))) assert.ok(credits.includes(f.slice(7)), `${f} has no credit`);
  const links = [...wall.matchAll(/href: (?:"https:\/\/[^"]+"|`\${[a-z]+\}[^`]+`)/gi)];
  assert.equal(links.length, 5, "each project has a link to its source");
  assert.match(wall, /They aren(&rsquo;|&apos;|'|’)t Brazework members/);
});

test("its styles stay inside the page", () => {
  const css = read("front-page.css").replace(/\/\*[\s\S]*?\*\//g, "").replace(/@keyframes [\w-]+ \{[\s\S]*?\n?\}\s*\}/g, "");
  const loose = [...css.matchAll(/(?:^|[{}])\s*([^{}@]+)\{/g)].map((m) => m[1].trim()).filter((s) => s && !/^(from|to|[\d.]+%)/.test(s) && !s.split(/,(?![^()]*\))/).every((x) => x.includes(".front") || x.trim().startsWith("html:root[data-front]")));
  assert.deepEqual(loose, []);
  assert.doesNotMatch(css, /:has\(\.front/, "a page you've left stays in the document, so :has(.front) would colour the next one");
});

test("no photo carries hidden data, such as where it was taken", () => {
  for (const f of readdirSync(join(WEB, "public/open")).filter((f) => f.endsWith(".jpg"))) assert.doesNotMatch(readFileSync(join(WEB, "public/open", f)).toString("latin1"), /Exif\0\0|ns\.adobe\.com/, f);
});

test("the bar's links and the chapter rail point at sections the page has", () => {
  const nav = read("nav.tsx"), ids = new Set(pages.flatMap((f) => [...read(f).matchAll(/\bid="([a-z-]+)"/g)].map((m) => m[1])));
  const wanted = [...nav.matchAll(/href: "#([a-z-]+)"/g), ...nav.matchAll(/\{ id: "([a-z-]+)"/g)].map((m) => m[1]);
  assert.ok(wanted.length >= 6, "the bar has links and chapters");
  for (const id of wanted) assert.ok(ids.has(id), `the bar points at #${id}, which no section has`);
});
