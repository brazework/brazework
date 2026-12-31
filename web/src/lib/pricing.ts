// What Brazework costs, in one place. /pricing, /schools and /plus read it, so they can't disagree.
// Prices match docs/strategy.md (schools first since 2026-11-26). Pure, and
// tested (tests/pricing.test.ts).
//
// Plus's name and prices aren't settled: change them here. Whether it can be bought is decided at
// runtime (lib/billing.ts plusOnSale(): Stripe on and STRIPE_PRICE_PLUS set); until then /plus takes
// a place on the waitlist. Never call it "Pro": Pro means pro verification, a professional at a
// verified company signing a milestone (supabase/pro-verification.sql).
//
// What Plus is for (founders, 2026-11-26): builders who aren't students (professionals, independent
// builders) pay to be recognized at work (the review packet: their signed work, ready for a review or
// promotion) and to see every company that looked. Students never pay: no student price, and checkout
// refuses a student account (lib/money.ts). Torch: 15 a day free, 50 with Plus, no packs.

import { FEATURE_ACCESS } from "@/lib/plans";

// Monthly, and by the year at a third off: review cycles come once or twice a year, so a year is the
// natural unit for a professional. Yearly checkout needs its Stripe prices (lib/billing.ts plusPriceEnv).
export const PLUS = { name: "Plus", everyone: 12, everyoneYear: 96 };
export const SPONSORSHIP = { chapter: 2500, challengePrizes: 5000, serviceFee: 500 };
export const EMBER_DAILY_LIMIT = { free: 15, plus: 50 } as const;
export const EMBER_RESET = "Torch refills at midnight UTC.";
// What a school pays (founders, 2026-11-26; docs/strategy.md). Never per club, chapter or student, so a
// school never has a reason to keep anyone off. Every school pays, pilots included.
// - Pilot: one department for one semester, credited toward the first year.
// - Department: one department or college, a few faculty seats included, more at a seat price. Kept
//   under the amount most schools can sign without a formal bid, so a dean or chair can say yes.
// - Campus: every department and unlimited faculty, by enrollment band (a size, not a count of who
//   joins), so a school pays the same however many students and clubs come on.
export const SCHOOL = { pilot: 1500, department: 6000, seatsIncluded: 5, perSeat: 600 };
// Founding schools (founders, 2026-11-26): the first campuses pay `price`, locked for a few years; `list`
// is what a campus pays after those places are taken. A reason to sign this semester, and early
// schools pay no more than before. Keep `list` honest: it's the price later schools are really quoted.
export const FOUNDING = { schools: 10, lockYears: 3 };
export const CAMPUS_BANDS = [
  { upTo: 5000, price: 18000, list: 30000 },
  { upTo: 15000, price: 30000, list: 48000 },
  { upTo: Infinity, price: 45000, list: 72000 },
] as const;
/** A department's yearly price with this many faculty seats (the first few are included). */
export const departmentPrice = (seats: number) => SCHOOL.department + Math.max(0, Math.ceil(seats) - SCHOOL.seatsIncluded) * SCHOOL.perSeat;
/** A whole campus's yearly price, by its enrollment: the founding-school price, or the list price. */
export const campusPrice = (enrollment: number, founding = true) => { const b = CAMPUS_BANDS.find((x) => enrollment <= x.upTo)!; return founding ? b.price : b.list; };
/** What a campus of this size pays per student per year, in whole dollars and cents ("$2.00"). */
export const perStudent = (enrollment: number, founding = true) => `$${(campusPrice(enrollment, founding) / enrollment).toFixed(2)}`;
/** Past this many seats a campus license costs less than a department: say so where it's priced. */
export const seatsWhereCampusWins = () => Math.ceil((CAMPUS_BANDS[0].price - SCHOOL.department) / SCHOOL.perSeat) + SCHOOL.seatsIncluded;
// Companies: the hiring plan, a starter seat for a smaller or local employer, and sponsorships.
export const TALENT = { plan: 15000, planSeats: 2, starter: 4800 };
const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
// What Plus will add but doesn't yet. Every page that lists Plus marks these "coming soon", so nobody
// pays for something that isn't built. Move an item out of this list when it ships.
export const PLUS_SOON = ["A PDF portfolio of your signed work", "More AI drafts from your tools"];

export type Audience = "schools" | "builders" | "companies";
export type Tier = {
  id: string; audience: Audience; name: string; price: string; note: string; points: string[];
  cta: { label: string; href: string }; featured?: boolean;
  short?: string; // the plan's name in /pricing's row of plans on a phone, where the full one won't fit
};

// Companies first (settled 2026-12-31, reversible): three work checks free, then $250 for the rest of that role, $1,000 when
// Brazework finds the people. Students, clubs and signers never pay; Plus is $12 a month for anyone who wants more.
export const AUDIENCES: { id: Audience; label: string; line: string }[] = [
  { id: "companies", label: "Companies", line: "Know they really did the work. Three checks free, then $250 a role." },
  { id: "builders", label: "Builders", line: "Free, always, for students and clubs. Plus for builders who aren't students." },
  { id: "schools", label: "Schools", line: "A portal for your faculty and offices. Never per student or per club." },
];

// What a school gets that's built today, and what's being built with the pilot schools. Every card
// marks the second kind, so no school pays for something that isn't there yet.
// (Faculty lists, class projects and the evidence export shipped with the portal, supabase/school-portal.sql.)
// Not a learning platform (founders, 2026-11-29, BRA-8): no courses, grading, quizzes or attendance on a plan.
export const SCHOOL_SOON = ["Verified work counted by ABET outcome, for the self-study", "Placement data: which employers viewed and contacted your students"];

// What the campus license adds that's still being built, marked the same way.
export const CAMPUS_SOON = ["Student life, career center and admissions views", "Single sign-on and roster sync from your student system"];

// Each audience has one primary call to action (featured); the other cards' are quieter.
export const TIERS: Tier[] = [
  {
    id: "pilot", audience: "schools", name: "Semester pilot", short: "Pilot", price: usd(SCHOOL.pilot), note: "One department or a few classes, for one semester. Credited toward your first year.",
    points: ["Set up with you by the founders", "Your students and clubs on Brazework, grouped by your school email", "Your official school account and its verified clubs", "A semester report of what your students built and who signed it", "Your numbers, to decide on the full campus", "A data agreement for student privacy (FERPA), signed before any class data comes in"],
    cta: { label: "Start a pilot", href: "/schools#pilot" },
  },
  {
    id: "school", audience: "schools", name: "Department", price: usd(SCHOOL.department), note: `Per year, with ${SCHOOL.seatsIncluded} faculty seats. ${usd(SCHOOL.perSeat)} per extra seat.`, featured: true,
    points: ["Every student and every club in the department included", "Classes by semester, with rosters from a CSV", "Faculty from your own list verify class projects", "A data agreement for student privacy (FERPA)",
      "A public showcase of your students' verified class and club work", "Capstone sponsors sign off results by email, no account needed",
      "Evidence export for accreditation: every verified milestone", "Your school's numbers: students, classes, verified work, active clubs", ...SCHOOL_SOON.map((x) => `${x} (building with pilot schools)`)],
    cta: { label: "Book a call", href: "/schools#pilot" },
  },
  {
    id: "campus", audience: "schools", name: "Campus", price: `From ${usd(CAMPUS_BANDS[0].price)}`, note: `Per year for the first ${FOUNDING.schools} founding schools, locked for ${FOUNDING.lockYears} years: ${usd(CAMPUS_BANDS[0].price)} up to ${CAMPUS_BANDS[0].upTo.toLocaleString("en-US")} students, ${usd(CAMPUS_BANDS[1].price)} up to ${CAMPUS_BANDS[1].upTo.toLocaleString("en-US")}, ${usd(CAMPUS_BANDS[2].price)} above. List price from ${usd(CAMPUS_BANDS[0].list)}.`,
    points: ["Every department, unlimited faculty seats", `At ${CAMPUS_BANDS[1].upTo.toLocaleString("en-US")} students, ${perStudent(CAMPUS_BANDS[1].upTo)} a student a year`, "Every club on campus, verified as yours", "A data agreement for student privacy (FERPA)", ...CAMPUS_SOON.map((x) => `${x} (building with pilot schools)`)],
    cta: { label: "Talk to us", href: "/schools#pilot" },
  },
  {
    id: "free", audience: "builders", name: "Free", price: "$0", note: "For students, clubs and anyone building. Always, with no ads", featured: true,
    points: ["Your record: every project, with the people who signed it", "Ask a professor, your club, a coworker, a client or a mentor to sign", "A share card for every milestone, signed or waiting", `Torch: ${EMBER_DAILY_LIMIT.free} a day`, "Keep it all when you graduate: move to a personal email", "Be found by companies, and see who looked"],
    cta: { label: "Start your record", href: "/signup" },
  },
  {
    id: "plus", audience: "builders", name: PLUS.name, price: `$${PLUS.everyone}/mo`,
    note: `For builders who aren't students, or $${PLUS.everyoneYear} a year. Students never pay. Join the waitlist while paid plans are being set up.`,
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
    points: ["Members, events, chat, roles and officer handoff", "Officers verify members' work", "Club projects and a page that shows what the club builds", "Verified as your school's club, with its badge"],
    cta: { label: "Bring your club", href: "/#pilot" },
  },
  {
    id: "checks", audience: "companies", name: "Work checks", short: "Checks", price: "3 free, then $250 a role", note: "Three checks on us for your first role. After that, $250 covers every applicant for a role.", featured: true,
    points: ["Send an applicant one link: they show a real project, someone who saw it vouches, and Torch checks it", "A clear report before you spend an interview on it", "Free for applicants, who keep their own card", "Only your company's admins can open its reports"],
    cta: { label: "Set up your company", href: "/book?kind=talent" },
  },
  {
    id: "talent", audience: "companies", name: "We find them", short: "Find", price: "$1,000 a role", note: "Say what you're working on. Brazework finds the people whose signed work fits and introduces you; the checks are included.",
    points: ["Search members by signed work, field, school and class year", "Message them in their Requests", "Chapter sponsorships and challenges are priced separately", "They see that you looked, so it starts warm"],
    cta: { label: "Tell us what you're working on", href: "/book?kind=talent" },
  },
  {
    id: "sponsor", audience: "companies", name: "Sponsor a chapter or a challenge", short: "Sponsor", price: usd(SPONSORSHIP.chapter), note: `Per chapter, per semester. All of it goes to the club. Plus a separate ${usd(SPONSORSHIP.serviceFee)} service fee: ${usd(SPONSORSHIP.chapter + SPONSORSHIP.serviceFee)} total.`,
    points: ["Your name on a chapter's page and its members' signed work", `Challenges: from ${usd(SPONSORSHIP.challengePrizes)} in prizes plus a separate ${usd(SPONSORSHIP.serviceFee)} service fee (${usd(SPONSORSHIP.challengePrizes + SPONSORSHIP.serviceFee)} total). Prizes go to the winners in full.`, "Meet the members who win, signed by their clubs", "The service fee covers setup, coordination and reporting; it never comes out of club funds or prizes"],
    cta: { label: "Sponsor a chapter", href: "/book?kind=chapter" },
  },
];


// Plus, as /plus shows it: the same card as on the price list.
export const PLUS_TIER: Tier = TIERS.find((t) => t.id === "plus")!;

export const tiersFor = (a: Audience) => TIERS.filter((t) => t.audience === a);

// What someone can ask the founders for (supabase/money.sql request_sales()), and how /book says it.
export const SALES_KINDS = ["talent", "chapter", "challenge", "school", "plus"] as const;
export type SalesKind = (typeof SALES_KINDS)[number];
export const SALES: Record<SalesKind, { label: string; ask: string; org: string | null }> = {
  talent: { label: "Hire through Brazework", ask: "Three work checks free for your first role, then $250 a role; $1,000 when we find the people.", org: "Company" },
  chapter: { label: "Sponsor a chapter", ask: "Your name on a chapter, with reporting on what its members build.", org: "Company" },
  challenge: { label: "Sponsor a build challenge", ask: "A challenge clubs opt into, and the members who win it.", org: "Company" },
  school: { label: "A pilot for my school", ask: "A semester pilot for a department or a few classes: your students' projects, verified by faculty and clubs, with a report at the end. Every student and club included.", org: "School or department" },
  plus: { label: "Join the Plus waitlist", ask: "We'll email you when Plus opens, at the launch price.", org: null },
};
