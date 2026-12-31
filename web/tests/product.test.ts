// One description of what Brazework is (lib/product.ts, docs/product.md). Everything that tells a person, an
// assistant or the next engineer what the product is has to agree with it. Run: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PLACES } from "@/lib/places";
import { BOTH, COST, FIX, HOME_LINE, LINE, LOOP, PAIN, PLACE_NAMES, WHAT, WHERE, WHO } from "@/lib/product";

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const doc = read("docs/product.md");

test("the page, Torch and other AI tools say the same thing", () => {
  assert.ok(doc.includes(WHAT));
  LOOP.forEach((line, i) => { assert.ok(doc.includes(`${i + 1}. ${line}`), line); assert.ok(read("README.md").includes(line), `README: ${line}`); });
  const torch = read("web/src/lib/copilot.ts"), mcp = read("web/src/app/api/mcp/route.ts");
  assert.ok(torch.includes("${WHAT}") && torch.includes("${WHERE}"), "Torch is told from lib/product.ts");
  assert.match(mcp, /const ABOUT = WHAT;/);
});

test("one line, one audience, one price and one name for Torch, everywhere a visitor reads", () => {
  for (const s of [LINE, WHO, COST]) assert.ok(doc.includes(s), s);
  // The homepage opens on the pain and the fix, and never promises a reply.
  for (const s of [PAIN, BOTH, FIX]) assert.ok(doc.includes(s), s);
  const film = read("web/src/components/home/forge-film.tsx");
  assert.equal(film.match(/<h1[^>]*>(.*?)<\/h1>/)?.[1].replace(/<br \/>/g, ""), PAIN);
  for (const f of ["forge-film", "reply-scene", "what", "quiet", "closing-film"]) assert.doesNotMatch(read(`web/src/components/home/${f}.tsx`), /get (more|a) (replies|reply|interviews?)(?! me)|get hired|guarantee/i, `${f} promises a reply`);
  assert.ok(read("README.md").includes(LINE));
  assert.ok(read("ios/Forge/Features/Auth/SignInView.swift").includes(LINE), "the iPhone sign-in screen");
  assert.match(read("web/src/app/layout.tsx"), /import \{ LINE \} from "@\/lib\/product"/);
  // The homepage ships before the new app, so until then it says only what people get today.
  assert.match(film, /import \{ BOTH \} from "@\/lib\/product"/);
  assert.ok(HOME_LINE.startsWith(LINE.split(". ")[0]), "the same first sentence");
  assert.doesNotMatch(HOME_LINE + read("web/src/components/landing/torch.tsx"), /opportunit/i, "opportunities aren't live yet");
  for (const f of ["app/engineers/page.tsx", "app/companies/page.tsx", "components/front/company-how.tsx", "components/home/what.tsx", "components/home/quiet.tsx", "components/torch/chat/room.tsx", "components/torch/chat/thread.tsx", "app/(app)/settings/page.tsx", "lib/tours.ts", "lib/copilot.ts"])
    assert.doesNotMatch(read(`web/src/${f}`), /our AI[,.]|AI teammate|Brazework('s)? assistant/, `${f}: Torch is an agent`);
  assert.doesNotMatch(read("web/src/app/privacy/page.tsx"), /Members and student clubs never pay/, "anyone can buy Plus");
});

test("the places on the page are the places in the menu, tabs included", () => {
  assert.equal(PLACE_NAMES, "Home, Portfolio and Openings");
  for (const p of PLACES) {
    const row = doc.split("\n").find((l) => l.startsWith(`| **${p.label}** |`));
    assert.ok(row, `${p.label} is on the page`);
    for (const t of p.tabs.slice(p.id === "opportunities" ? 0 : 1)) assert.ok(row.includes(t.label), `${p.label}: ${t.label}`);
    assert.ok(WHERE.includes(`${p.label}:`));
  }
});

test("the rule book and the docs index send people to it first", () => {
  assert.match(read("AGENTS.md"), /docs\/product\.md/);
  assert.match(read("docs/README.md").split("## Start here")[1].trim().split("\n")[0], /product\.md/);
});

test("a page that describes an older product says so at the top", () => {
  for (const f of ["overview", "today", "current-state", "positioning", "strategy", "plan", "demo"]) assert.match(read(`docs/${f}.md`).slice(0, 600), /Out of date on what the product is/, f);
});
