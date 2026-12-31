// The homepage (components/front-page) says only what people get today, credits every photo, and touches no other page.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { FIX, HOME_LINE, PAIN } from "@/components/front-page/words";

const WEB = join(__dirname, ".."), DIR = join(WEB, "src/components/front-page");
const read = (f: string) => readFileSync(join(DIR, f), "utf8");
const pages = readdirSync(DIR).filter((f) => f.endsWith(".tsx"));

test("it opens on the pain and the fix, and never promises a reply or a job", () => {
  assert.equal(read("forge-film.tsx").match(/<h1[^>]*>(.*?)<\/h1>/)?.[1].replace(/<br \/>/g, ""), PAIN);
  assert.match(read("forge-film.tsx"), /import \{ FIX, HOME_LINE \}/);
  assert.ok(FIX && HOME_LINE);
  for (const f of pages) assert.doesNotMatch(read(f), /get (more|a) (replies|reply|interviews?)(?! me)|get hired|guarantee/i, f);
});

test("nothing on it offers a feature that isn't live yet", () => {
  for (const f of pages) assert.doesNotMatch(read(f).replace(/\/\/.*$/gm, ""), /opportunit|introductions?\b/i, f);
});

test("every photo is there, and each project is linked to its source", () => {
  const wall = read("kinds-scene.tsx");
  const all = [...`${wall}${read("quiet.tsx")}`.matchAll(/(?:src|pic): "([a-z0-9]+-\d)"/g)].map((m) => m[1]);
  assert.ok(all.length >= 8);
  for (const f of all) assert.ok(existsSync(join(WEB, "public/open", `${f}.jpg`)), f);
  assert.equal((wall.match(/href: "https:\/\//g) ?? []).length, 5);
  assert.match(wall, /They aren(&rsquo;|&apos;|'|’)t Brazework members/);
});

test("its styles stay inside the page", () => {
  const css = read("front-page.css").replace(/\/\*[\s\S]*?\*\//g, "").replace(/@keyframes [\w-]+ \{[\s\S]*?\n?\}\s*\}/g, "");
  const loose = [...css.matchAll(/(?:^|[{}])\s*([^{}@]+)\{/g)].map((m) => m[1].trim()).filter((s) => s && !/^(from|to|[\d.]+%)/.test(s) && !s.split(/,(?![^()]*\))/).every((x) => x.includes(".front")));
  assert.deepEqual(loose, []);
});
