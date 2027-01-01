// What Brazework costs, in one place. /pricing and /plus read it, so they can't disagree.
// Prices match docs/strategy.md . Pure, and tested (tests/pricing.test.ts).
//
// Plus's name and prices aren't settled: change them here. Whether it can be bought is decided at
// runtime (lib/billing.ts plusOnSale(): Stripe on and STRIPE_PRICE_PLUS set); until then /plus takes
// a place on the waitlist. Never call it "Pro": Pro means pro verification, a professional at a
// verified company signing a milestone (supabase/pro-verification.sql).
//
// What Plus is for: anyone who wants more than Free (Josh, 2026-12-30; from 2026-11-26 to then it was closed to
// students). They pay to be recognized at work (the review packet: their signed work, ready for a review or
// promotion) and to see every company that looked. One price for
// everyone, and nobody needs it: the record, signing and clubs are free for good. Torch: 15 a day free, 50 with Plus, no packs.

import { introductionsOn } from "@/lib/introductions";
import { FEATURE_ACCESS } from "@/lib/plans";

// Monthly, and by the year at a third off: review cycles come once or twice a year, so a year is the
// natural unit for a professional. Yearly checkout needs its Stripe prices (lib/billing.ts plusPriceEnv).
export const PLUS = { name: "Plus", everyone: 12, everyoneYear: 96 };
// What a company pays (2027-01-01, Josh: "ok lets do this"; reversible here): nothing to meet people, a flat fee when it
// hires one of them, and a brief for a candidate it already has. Only companies ever pay for an introduction. A builder is
// never charged to be found, matched or introduced, and nobody on Plus is introduced until it ends (supabase/hiring-loop.sql): employment agency law needs the two kept apart.
export const HIRE = { from: 3000, to: 5000, line: "$3,000 to $5,000", briefsFree: 3, brief: 250 } as const;
export const SPONSORSHIP = { chapter: 2500, challengePrizes: 5000, serviceFee: 500 };
export const EMBER_DAILY_LIMIT = { free: 15, plus: 50 } as const;
export const EMBER_RESET = "Torch refills at midnight UTC.";
// Companies: the hiring plan, a starter seat for a smaller or local employer, and sponsorships.
export const TALENT = { plan: 15000, planSeats: 2, starter: 4800 };
// What Plus will add but doesn't yet. Every page that lists Plus marks these "coming soon", so nobody
// pays for something that isn't built. Move an item out of this list when it ships.
export const PLUS_SOON = ["A PDF portfolio of your signed work", "More AI drafts from your tools"];

/** Until the founders open introductions, every line that sells one says so. */
const SOON = introductionsOn() ? "" : " (coming soon)";

export type Audience = "builders" | "companies";
export type Tier = {
  id: string; audience: Audience; name: string; price: string; note: string; points: string[];
  cta: { label: string; href: string }; featured?: boolean;
  short?: string; // the plan's name in /pricing's row of plans on a phone, where the full one won't fit
};

// Companies first, then the people who do the work (founders, 2026-12-18): the record, clubs and
// signing are free. Anyone can add Plus.
export const AUDIENCES: { id: Audience; label: string; line: string }[] = [
  { id: "companies", label: "Companies", line: "Meeting people is free. You pay when you hire." },
  { id: "builders", label: "People", line: "Your record and introductions are free. Plus is more of Torch, working on your record." },
];

// TALENT and SPONSORSHIP keep the older numbers for sales calls.
// Each audience has one primary call to action (featured); the other cards' are quieter.
export const TIERS: Tier[] = [
  {
    id: "free", audience: "builders", name: "Free", price: "$0", note: "For students, clubs and anyone building. Always, with no ads", featured: true,
    points: ["Your record: every project, with the people who signed it", `Found, matched and introduced to companies, always free${SOON}`, "Signatures from anyone who saw the work, and no account needed to sign", `Torch: ${EMBER_DAILY_LIMIT.free} jobs a day`, "A share card for every result", "Keep it all when you graduate or change jobs"],
    cta: { label: "Start your record", href: "/signup" },
  },
  {
    id: "plus", audience: "builders", name: PLUS.name, price: `$${PLUS.everyoneYear}/yr`,
    note: `Torch works for you. Or $${PLUS.everyone}/mo. It covers your record only: introductions are free and wait while you have Plus. Join the waitlist while paid plans are being set up.`,
    points: [
      `${EMBER_DAILY_LIMIT.plus} Torch jobs a day (Free has ${EMBER_DAILY_LIMIT.free}), shared with the AI tools you connect`,
      // Free while it's a Plus preview (lib/plans.ts), and the card says so: one word there changes both.
      `A review packet: your signed work over any period, ready for a review or a promotion${FEATURE_ACCESS.reviewPacket === "plus-preview" ? " (free for everyone during launch)" : ""}`,
      "Every verified company that opened your profile in the last 90 days",
      "Everything in Free",
      ...PLUS_SOON.map((x) => `${x} (coming soon)`),
    ],
    cta: { label: "See Plus", href: "/plus" },
  },
  {
    id: "clubs", audience: "builders", name: "Clubs", price: "Free", note: "For every student club and study group",
    points: ["Members, events, chat, roles and officer handoff", "Officers verify members' work", "Club projects and a page that shows what the club builds"],
    cta: { label: "Bring your club", href: "/#pilot" },
  },
  {
    id: "talent", audience: "companies", name: "Hire", short: "Hire", price: `${HIRE.line} a hire`, featured: true,
    note: "Tell us what you need. Meet three people who’ve built something like it.",
    points: [`Three people at a time, their signed work first${SOON}`, "You learn who they are when they say yes to you", "Meeting people is free, however many you meet", "The fee is agreed in writing before your first introduction", "Your engineer gets one page before each call"],
    cta: { label: "Tell us what you need", href: "/signup?as=hiring" },
  },
  {
    id: "problems", audience: "companies", name: "Post a practice problem", short: "Problem", price: "First one free",
    note: "Post one your team has already solved. Builders solve it their way, and your engineer signs what works.",
    points: ["One open problem at a time, free", "See how someone works before you ever talk", "Builders keep what they make, and you agree not to use it", "Add a prize and it goes to the winners in full, through a sponsorship"],
    cta: { label: "Post a problem", href: "/signup?as=hiring" },
  },
  {
    id: "interviews", audience: "companies", name: "Briefs", short: "Briefs", price: `${HIRE.briefsFree} free, then $${HIRE.brief} a role`, note: `Already have a candidate? Torch asks about their work and your engineer gets one page. $${HIRE.brief} covers every candidate for that role.`,
    points: ["Send a candidate one link, no account needed", "What they explained, and what to ask next", "Candidates never pay, and they keep their own card", "Only your company's admins can open it"],
    cta: { label: "Send a brief", href: "/signup?as=hiring" },
  },
  {
    id: "sponsor", audience: "companies", name: "Sponsor a chapter or a challenge", short: "Sponsor", price: "Custom", note: "Per chapter, per semester. All of it goes to the club; a separate service fee covers our work.",
    points: ["Your name on a chapter's page and its members' signed work", "Challenges with prizes that go to the winners in full", "Meet the members who win, signed by their clubs", "The service fee covers setup, coordination and reporting; it never comes out of club funds or prizes"],
    cta: { label: "Sponsor a chapter", href: "/book?kind=chapter" },
  },
];


// Plus, as /plus shows it: the same card as on the price list.
export const PLUS_TIER: Tier = TIERS.find((t) => t.id === "plus")!;

export const tiersFor = (a: Audience) => TIERS.filter((t) => t.audience === a);

// What someone can ask the founders for (supabase/money.sql request_sales()), and how /book says it.
export const SALES_KINDS = ["talent", "chapter", "challenge", "plus"] as const;
export type SalesKind = (typeof SALES_KINDS)[number];
export const SALES: Record<SalesKind, { label: string; ask: string; org: string | null }> = {
  talent: { label: "Hire through Brazework", ask: `Meet people for free. Pay ${HIRE.line} when you hire one, agreed before your first introduction.`, org: "Company" },
  chapter: { label: "Sponsor a chapter", ask: "Your name on a chapter, with reporting on what its members build.", org: "Company" },
  challenge: { label: "Sponsor a build challenge", ask: "A challenge clubs opt into, and the members who win it.", org: "Company" },
  plus: { label: "Join the Plus waitlist", ask: "We'll email you when Plus opens, at the launch price.", org: null },
};
