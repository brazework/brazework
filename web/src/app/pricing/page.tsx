import { EMBER_CREDIT_COST } from "@/lib/ember-credits";
import { PageHero } from "@/components/home/page-hero";
import { BwSite } from "@/components/home/site";
import type { Metadata } from "next";
import { PricingTour } from "@/components/landing/pricing-tour";
import { AUDIENCES, CAMPUS_BANDS, EMBER_DAILY_LIMIT, EMBER_RESET, FOUNDING, SCHOOL, SPONSORSHIP, TALENT, departmentPrice, perStudent, seatsWhereCampusWins } from "@/lib/pricing";

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

export const metadata: Metadata = {
  title: "Pricing",
  description: "Compare Brazework plans for schools, professionals and employers. Students and clubs use Brazework for free, and signing is free.",
};

// /pricing: the whole price list (lib/pricing.ts), schools first (docs/strategy.md, 2026-11-26), then
// students and clubs (free), then companies. With the questions people ask about it. A journey since
// 2026-12-02: each audience locks and scrolls through its plans (pricing-tour.tsx).
const QUESTIONS: [string, string][] = [
  ["What does a school pay?", `Start with a one-semester pilot for one department (${usd(SCHOOL.pilot)}, credited toward the first year). A department is ${usd(SCHOOL.department)} a year with ${SCHOOL.seatsIncluded} faculty seats and ${usd(SCHOOL.perSeat)} for each extra seat: 10 seats is ${usd(departmentPrice(10))}. A whole campus, with every department and unlimited faculty, is ${usd(CAMPUS_BANDS[0].price)} to ${usd(CAMPUS_BANDS[2].price)} a year by enrollment for founding schools; past ${seatsWhereCampusWins()} seats it costs less than a department. Never per student or per club, so nobody is kept off to save money.`],
  ["What is a founding school?", `One of the first ${FOUNDING.schools} campuses on Brazework. A founding school pays ${usd(CAMPUS_BANDS[0].price)}, ${usd(CAMPUS_BANDS[1].price)} or ${usd(CAMPUS_BANDS[2].price)} a year by enrollment, and that price is locked for ${FOUNDING.lockYears} years. After those places are taken, the list price is ${usd(CAMPUS_BANDS[0].list)}, ${usd(CAMPUS_BANDS[1].list)} or ${usd(CAMPUS_BANDS[2].list)}. At ${CAMPUS_BANDS[1].upTo.toLocaleString("en-US")} students the founding price is ${perStudent(CAMPUS_BANDS[1].upTo)} a student a year. The founders set a founding school up in person, and its requests shape what's built next.`],
  ["What's in a pilot?", `One department or a few classes, for one semester, for ${usd(SCHOOL.pilot)}. The founders set it up with you: your students and clubs join with their school email, faculty sign the work they saw, and at the end you get a report of what your students built and who signed it. Then you decide on the full campus with your own numbers, and the pilot is credited toward it.`],
  ["What about student privacy?", "Class work stays private to the class by default, and each student chooses what goes on their public record. The school's offices see counts, never a student's private work. Before any class data comes in, we sign a data agreement with the school (FERPA)."],
  ["Do students ever pay?", "No. A student's record, every signature, their clubs and being found by companies are free for good, with no ads. When they graduate they move the account to a personal email and keep everything."],
  ["How much Torch can I use?", `Free includes ${EMBER_DAILY_LIMIT.free} Torch a day, and Plus ${EMBER_DAILY_LIMIT.plus}. A message counts as ${EMBER_CREDIT_COST.ask}. Bigger jobs count a little more: polishing a post, asking in a group, summarizing a chat or organizing a project count ${EMBER_CREDIT_COST.post}, and a project write-up ${EMBER_CREDIT_COST.writeup}. Torch shows what's left today as you use it, and web and iPhone share it. ${EMBER_RESET} Connecting your own AI has no extra Brazework charge. Your AI provider's plan and limits apply.`],
  ["Why do signatures matter?", "A signature shows who reviewed the work and confirmed the result. Schools can count verified results in their reports, and employers can see who signed work a member shares."],
  ["Where does sponsorship money go?", `All of it. A chapter sponsorship goes to the club in full, for its builds, events and travel, and Brazework takes none of it. Sponsors pay a separate ${usd(SPONSORSHIP.serviceFee)} service fee for setup, coordination and reporting. A ${usd(SPONSORSHIP.chapter)} chapter sponsorship costs ${usd(SPONSORSHIP.chapter + SPONSORSHIP.serviceFee)} total. Challenge prizes start at ${usd(SPONSORSHIP.challengePrizes)}, plus the service fee (${usd(SPONSORSHIP.challengePrizes + SPONSORSHIP.serviceFee)} total), and go to the winners in full. Sponsors never choose whose work gets signed.`],
  ["How do companies start?", `Book a pilot: name your company and we reply within a day, to the email on your Brazework account. Starter is ${usd(TALENT.starter)} a year for one seat; the ${usd(TALENT.plan)} plan covers ${TALENT.planSeats} search and messaging seats. Sponsorships and challenges are separate. We confirm the scope and payment terms before anything is charged.`],
];

export default function PricingPage() {
  return (
    <BwSite>
      <main>
        <PageHero hid="pricing-h" kicker="Pricing" title={<>Schools pay for the portal. Students and clubs use Brazework free.</>}
          lead="Every student and every club is included in school plans. Companies can buy recruiting and sponsorship tools. Professionals can start free and add Plus when they need it." />
        <div className="mx-auto max-w-6xl px-5 pb-24 sm:px-6">
        {/* Each audience locks and its plans pass one at a time (pricing-tour.tsx). */}
        <div className="flex flex-col gap-12">
          {AUDIENCES.map((a) => <PricingTour key={a.id} audience={a.id} />)}
        </div>
        {/* The questions don't lock (an answer is reading, not a scene): they slide in as they arrive
            while the heading holds beside them, as on the landing page's questions. */}
        <section aria-labelledby="pricing-questions" className="mt-20 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-12">
          <h2 id="pricing-questions" className="bw-h2 text-[clamp(1.8rem,3.2vw,2.4rem)] lg:sticky lg:top-28 lg:self-start">Pricing questions</h2>
          <dl className="faq-list mt-6 max-w-3xl divide-y divide-line border-y border-line lg:mt-0">
            {QUESTIONS.map(([q, a]) => (
              <div key={q} className="faq-row py-5">
                <dt className="font-medium">{q}</dt>
                <dd className="mt-1.5 text-[15px] leading-relaxed text-muted">{a}</dd>
              </div>
            ))}
          </dl>
        </section>
        </div>
      </main>
    </BwSite>
  );
}
