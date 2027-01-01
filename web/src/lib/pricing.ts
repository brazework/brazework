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

import { FEATURE_ACCESS } from "@/lib/plans";

// Monthly, and by the year at a third off: review cycles come once or twice a year, so a year is the
// natural unit for a professional. Yearly checkout needs its Stripe prices (lib/billing.ts plusPriceEnv).
export const PLUS = { name: "Plus", everyone: 12, everyoneYear: 96 };
export const SPONSORSHIP = { chapter: 2500, challengePrizes: 5000, serviceFee: 500 };
export const EMBER_DAILY_LIMIT = { free: 15, plus: 50 } as const;
export const EMBER_RESET = "Torch refills at midnight UTC.";
// Companies: the hiring plan, a starter seat for a smaller or local employer, and sponsorships.
export const TALENT = { plan: 15000, planSeats: 2, starter: 4800 };
// What Plus will add but doesn't yet. Every page that lists Plus marks these "coming soon", so nobody
// pays for something that isn't built. Move an item out of this list when it ships.
export const PLUS_SOON = ["A PDF portfolio of your signed work", "More AI drafts from your tools"];

export type Audience = "builders" | "companies";
export type Tier = {
  id: string; audience: Audience; name: string; price: string; note: string; points: string[];
  cta: { label: string; href: string }; featured?: boolean;
  short?: string; // the plan's name in /pricing's row of plans on a phone, where the full one won't fit
};

// Companies first, then the people who do the work (founders, 2026-12-18): the record, clubs and
// signing are free. Anyone can add Plus.
export const AUDIENCES: { id: Audience; label: string; line: string }[] = [
  { id: "companies", label: "Companies", line: "Interview and hire on real work. Three briefs free, then $250 a role." },
  { id: "builders", label: "People", line: "Your record is free, always. Plus is optional, for anyone who wants more." },
];

// Company prices (settled 2026-12-31, reversible): three briefs free, then $250 for the rest of that role; $1,000 a role
// when Brazework finds the people. TALENT and SPONSORSHIP keep the older numbers for sales calls.
// Each audience has one primary call to action (featured); the other cards' are quieter.
export const TIERS: Tier[] = [
  {
    id: "free", audience: "builders", name: "Free", price: "$0", note: "For students, clubs and anyone building. Always, with no ads", featured: true,
    points: ["Your record: every project, with the people who signed it", "Ask a professor, your club, a coworker, a client or a mentor to sign", "A share card for every milestone, signed or waiting", `Torch: ${EMBER_DAILY_LIMIT.free} a day`, "Keep it all when you graduate: move to a personal email", "Be found by companies, and see who looked"],
    cta: { label: "Start your record", href: "/signup" },
  },
  {
    id: "plus", audience: "builders", name: PLUS.name, price: `$${PLUS.everyoneYear}/yr`,
    note: `For anyone who wants more, or $${PLUS.everyone}/mo. You never need it to keep a record or get signed. Join the waitlist while paid plans are being set up.`,
    points: [
      "Everything in Free",
      // Free while it's a Plus preview (lib/plans.ts), and the card says so: one word there changes both.
      `Review packets: your signed work over any period, ready for a performance review or a promotion case${FEATURE_ACCESS.reviewPacket === "plus-preview" ? " (free for everyone during launch)" : ""}`,
      `Torch: ${EMBER_DAILY_LIMIT.plus} a day (Free has ${EMBER_DAILY_LIMIT.free}). Nothing to buy or top up`,
      "See verified companies that viewed your profile in the last 90 days",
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
    id: "interviews", audience: "companies", name: "Briefs", short: "Briefs", price: "3 free, then $250 a role", note: "Three briefs on us for your first role. After that, $250 covers every candidate for a role.", featured: true,
    points: ["Send a candidate a link: Torch asks about one real project of theirs", "Read one page on what held up, and what to ask next", "Candidates never pay, and they keep their own card", "Only your company's admins can open its interviews"],
    cta: { label: "Set up your company", href: "/signup?as=hiring" },
  },
  {
    id: "talent", audience: "companies", name: "We find them", short: "Find", price: "$1,000 a role", note: "Say what you're working on. Brazework finds the people whose signed work fits and introduces you; the briefs are included.",
    points: ["Search members by signed work and field", "Message them in their Requests", "They can see you looked, so your message isn't a surprise", "Chapter sponsorships and challenges are separate"],
    cta: { label: "Book a pilot", href: "/book?kind=talent" },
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
  talent: { label: "Hire through Brazework", ask: "Three briefs free, then $250 a role; $1,000 when we find the people.", org: "Company" },
  chapter: { label: "Sponsor a chapter", ask: "Your name on a chapter, with reporting on what its members build.", org: "Company" },
  challenge: { label: "Sponsor a build challenge", ask: "A challenge clubs opt into, and the members who win it.", org: "Company" },
  plus: { label: "Join the Plus waitlist", ask: "We'll email you when Plus opens, at the launch price.", org: null },
};
