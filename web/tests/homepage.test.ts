// The homepage (components/front-page) says only what people get today, credits every photo, and touches no other page.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { HEADLINE, LINE, TO_COMPANIES } from "@/components/front-page/words";

const WEB = join(__dirname, ".."), DIR = join(WEB, "src/components/front-page");
const read = (f: string) => readFileSync(join(DIR, f), "utf8");
const pages = readdirSync(DIR).filter((f) => f.endsWith(".tsx"));

test("it opens on building and what it earns, then the one line, and never promises a reply or a job", () => {
  assert.match(read("opening.tsx"), /HEADLINE\.split[\s\S]+<h1 id="top-h">\{LINES\.map/);
  assert.equal(HEADLINE, "Build real work. Get it verified. Get the opportunities it earns.");
  assert.equal(LINE, "Brazework is where people in STEM build real work, get it verified, and get the opportunities it earns.");
  // The lines this one replaced (the brand voice guide, 2027-01-01) are gone from every public page.
  for (const f of pages) assert.doesNotMatch(read(f), /Interviews should be about|Get asked about what you built|Know what to ask|signed record of what people/, f);
  assert.match(read("opening.tsx"), /import \{ HEADLINE, HOW \}/);
  assert.ok(TO_COMPANIES);
  // The company line opens the Companies page, not the homepage.
  assert.match(readFileSync(join(__dirname, "../src/app/companies/page.tsx"), "utf8"), /<CompanyOpening \/>/);
  assert.match(readFileSync(join(__dirname, "../src/components/front/page-opening.tsx"), "utf8"), /<h1[^>]*>\{TO_COMPANIES\}<\/h1>/);
  for (const f of pages) assert.doesNotMatch(read(f), /get (more|a) (replies|reply|interviews?)(?! me)|get hired|guarantee/i, f);
});

test("nothing on it offers a feature that isn't live yet", () => {
  for (const f of pages) {
    const words = read(f).replace(/\/\/.*$/gm, "");
    // Introductions can be named only by a part of the page that says when they aren't open (the next test reads it that way).
    if (/introductions?\b/i.test(words.replace(/@\/lib\/introductions/g, ""))) assert.match(words, /introductionsOn\(\)/, f);
  }
});

test("introductions are on unless switched off, and then each public page that sells them says so", () => {
  // A production process, switched off (INTRODUCTIONS=0) and then with nothing set.
  const out = (on: string) => execFileSync(process.execPath, ["--import", "tsx", "-e", `
    const { renderToStaticMarkup: r } = require("react-dom/server"), { createElement: h } = require("react");
    const S = require("./src/components/front-page/story.tsx"), Q = require("./src/components/front-page/quiet.tsx"), O = require("./src/components/front/page-opening.tsx"), P = require("./src/lib/pricing.ts"), A = require("./src/components/auth/auth-words.tsx");
    console.log(JSON.stringify({ builders: r(h(S.BuilderStory)), companies: r(h(S.CompanyStory)), faq: r(h(Q.Faq)), company: r(h(O.CompanyOpening)), pricing: r(h(O.PricingOpening)), signup: r(h(A.AuthWords, { way: "hiring" })), tiers: JSON.stringify(P.TIERS) }));
  `], { cwd: WEB, env: { ...process.env, NODE_ENV: "production", INTRODUCTIONS: on }, encoding: "utf8", maxBuffer: 1 << 26 });
  const off = JSON.parse(out("0")) as Record<string, string>, on = JSON.parse(out("")) as Record<string, string>;
  for (const [k, html] of Object.entries(off)) assert.match(html, k === "tiers" ? /coming soon/ : /aren’t open yet/, k);
  assert.match(off.tiers, /introduced to companies, always free \(coming soon\)/);
  for (const [k, html] of Object.entries(on)) if (k !== "tiers") assert.doesNotMatch(html, /aren’t open yet/, k);
});

test("it isn't a job board: no live listings and no real company's name, and its people are marked as examples", () => {
  for (const f of pages) assert.doesNotMatch(read(f), /front-openings|lib\/outside|lib\/ways|SpaceX|Cloudflare|XPRIZE/, f);
  assert.match(read("openings.tsx"), /Example people, work and outcomes/);
});

test("no photo is on the homepage twice", () => {
  const seen = pages.concat("example.ts").filter((f) => ["opening.tsx", "openings.tsx", "kinds-scene.tsx", "quiet.tsx", "example.ts"].includes(f)).flatMap((f) => [...read(f).matchAll(/(?:src|pic)(?:: |=)"(?:\/open\/|\/front\/)?([a-z0-9-]+?)(?:\.jpg)?"/g)].map((m) => m[1]));
  assert.ok(seen.length >= 12, `${seen.length}`); assert.deepEqual(seen.filter((x, i) => seen.indexOf(x) !== i), []);
});

test("every photo is there, and each project is linked to its source", () => {
  const wall = read("kinds-scene.tsx");
  const short = [...`${wall}${read("quiet.tsx")}`.matchAll(/(?:src|pic): "([a-z0-9]+-\d)"/g)].map((m) => `/open/${m[1]}.jpg`);
  const whole = [...`${read("quiet.tsx")}${read("example.ts")}`.matchAll(/(?:src|pic): "(\/(?:open|front)\/[a-z0-9-]+\.jpg)"/g)].map((m) => m[1]);
  const all = [...short, ...whole];
  assert.ok(all.length >= 8);
  assert.equal(whole.length, 3, "two people and the example's photo; platform work is drawn (pipeline.tsx)");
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

test("the bar's links point at sections the page has", () => {
  const nav = read("nav.tsx"), ids = new Set(pages.flatMap((f) => [...read(f).matchAll(/\bid="([a-z-]+)"/g)].map((m) => m[1])));
  const wanted = [...nav.matchAll(/href: "#([a-z-]+)"/g), ...nav.matchAll(/\{ id: "([a-z-]+)"/g)].map((m) => m[1]);
  assert.ok(wanted.length >= 6, "the bar has links and chapters");
  for (const id of wanted) assert.ok(ids.has(id), `the bar points at #${id}, which no section has`);
});
