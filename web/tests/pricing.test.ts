// What Brazework costs (lib/pricing.ts): one config for /pricing and /plus. Run: npm test
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { AUDIENCES, PLUS, PLUS_TIER, SALES, SALES_KINDS, TIERS, tiersFor } from "@/lib/pricing";

test("every audience has two or three tiers and exactly one primary call to action", () => {
  for (const a of AUDIENCES) {
    assert.ok([2, 3].includes(tiersFor(a.id).length), a.id);
    assert.equal(tiersFor(a.id).filter((t) => t.featured).length, 1, `${a.id}: one primary`);
  }
  for (const t of TIERS) {
    assert.ok(t.price && t.note && t.points.length >= 3, t.id);
    assert.match(t.cta.href, /^\/(signup(\?as=hiring)?|plus|#pilot|book\?kind=(talent|chapter|challenge))$/, t.id);
  }
});

test("companies come first, the record and clubs are free, Plus is for anyone who wants it, and every /book link is a kind the database accepts", () => {
  assert.deepEqual(AUDIENCES.map((a) => a.id), ["companies", "builders"]);
  // People: Free and Clubs cost nothing; Plus is the one paid card, open to anyone, at one price.
  for (const t of tiersFor("builders").filter((t) => t.id !== "plus")) assert.match(t.price, /^(\$0|Free)$/, t.id);
  assert.deepEqual(tiersFor("builders").map((t) => t.id), ["free", "plus", "clubs"]);
  assert.equal(PLUS_TIER.cta.href, "/plus");
  assert.match(PLUS_TIER.note, /For anyone who wants more.*never need it/);
  for (const f of ["lib/money.ts", "app/plus/page.tsx"]) assert.doesNotMatch(readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8"), /account_type/, `${f}: Plus isn't closed to students`);
  assert.ok(!("student" in PLUS) && !("studentYear" in PLUS), "one price for everyone");
  // Interviews start in the product; hiring and sponsorship start with a call.
  assert.ok(tiersFor("companies").every((t) => t.cta.href.startsWith("/book?kind=") || t.cta.href === "/signup?as=hiring"));
  for (const t of TIERS) {
    const kind = t.cta.href.match(/kind=(\w+)/)?.[1];
    if (kind) assert.ok((SALES_KINDS as readonly string[]).includes(kind), kind);
  }
  for (const k of SALES_KINDS) assert.ok(SALES[k].label && SALES[k].ask, k);
});

test("the record is free; the paid tier isn't called Pro and its prices come from one place", () => {
  assert.equal(tiersFor("builders")[0].price, "$0");
  assert.notEqual(PLUS.name.toLowerCase(), "pro", "Pro means pro verification");
  for (const t of TIERS) assert.ok(!/\bpro\b/i.test(t.name), t.name);
  assert.ok(!/\bpro\b/i.test(PLUS_TIER.name));
  assert.ok(PLUS_TIER.price.includes(String(PLUS.everyoneYear)) && PLUS_TIER.note.includes(`$${PLUS.everyone}/mo`));
});

test("a chapter sponsorship goes to the club in full: Brazework takes no cut", () => {
  const sponsor = TIERS.find((t) => t.id === "sponsor")!;
  assert.match(sponsor.note, /all of it goes to the club/i);
  // Money meant for a club is never split with Brazework (founders, 2026-11-19).
  for (const t of TIERS) assert.ok(!/\b\d{1,2}% (goes )?to the club\b/i.test(`${t.note} ${t.points.join(" ")}`), t.id);
});

test("Plus never sells what isn't built: everything still coming is marked coming soon", async () => {
  const { PLUS_SOON } = await import("@/lib/pricing");
  const plus = PLUS_TIER;
  for (const soon of PLUS_SOON) assert.ok(plus.points.includes(`${soon} (coming soon)`), soon);
  assert.ok(plus.points.some((p) => p.includes("90 days") && !p.includes("coming soon")), "who looked over 90 days is built");
});

test("Plus leads with the review packet, says plainly it's free during launch, and shows the yearly prices", () => {
  const plus = PLUS_TIER;
  assert.match(plus.points[1], /review packet/i, "the packet is the first thing Plus adds");
  assert.match(plus.points[1], /free for everyone during launch/, "it's a Plus preview today, and says so");
  assert.ok(plus.price.includes(`$${PLUS.everyoneYear}`), plus.price);
  assert.ok(PLUS.everyoneYear < PLUS.everyone * 12, "a year costs less than twelve months");
  // Torch: a daily allowance, more with Plus, and nothing to buy on top.
  assert.ok(plus.points.some((p) => /Torch: \d+ a day \(Free has \d+\)\. Nothing to buy or top up/.test(p)));
});


test("companies see no figures: a pilot first, then the price is set with them; sponsorships never cut club money", async () => {
  // Founders, 2026-12-18: no company price on the site. The numbers stay in TALENT and SPONSORSHIP for sales calls.
  const { SPONSORSHIP, TALENT } = await import("@/lib/pricing");
  for (const t of tiersFor("companies")) assert.doesNotMatch(`${t.price} ${t.note} ${t.points.join(" ")}`, /\$\s?\d/, t.id);
  for (const a of AUDIENCES.filter((a) => a.id === "companies")) assert.doesNotMatch(a.line, /\$\s?\d/);
  assert.equal(TIERS.find((t) => t.id === "interviews")!.price, "Pilot first");
  assert.ok(tiersFor("companies")[0].featured, "Torch interviews lead");
  const talent = TIERS.find((t) => t.id === "talent")!;
  assert.equal(talent.price, "Add-on");
  assert.ok(talent.points.some((p) => /sponsorships.*separate/i.test(p)));
  assert.ok(TALENT.plan > 0 && TALENT.starter > 0 && SPONSORSHIP.serviceFee > 0, "the figures are still kept for sales calls");
  const sponsor = TIERS.find((t) => t.id === "sponsor")!;
  assert.match(sponsor.points.join(" "), /never comes out of club funds or prizes/);
  assert.match(sponsor.points.join(" "), /go to the winners in full/);
  assert.match(TIERS.find((t) => t.id === "free")!.points.join(" "), /Torch: 15 a day/);
  assert.match(PLUS_TIER.points.join(" "), /Torch: 50 a day \(Free has 15\)/);
});
