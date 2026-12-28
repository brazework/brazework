import { EMBER_CREDIT_COST } from "@/lib/ember-credits";
import Link from "next/link";
import { Cta } from "@/components/front/cta";
import { PageHero } from "@/components/home/page-hero";
import { BwSite } from "@/components/home/site";
import type { Metadata } from "next";
import { PriceList } from "@/components/landing/price-list";
import { EMBER_DAILY_LIMIT, EMBER_RESET } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Pricing",
  description: "What Brazework costs companies and professionals. Candidates and students use it for free, and signing is free.",
};

// /pricing: the whole price list (lib/pricing.ts): companies, then people (free) and Plus,
// with the questions people ask about it folded under each other. In the front page's look since
// 2026-12-21 (front.css). The words and numbers are pricing.ts's; change them there.
const QUESTIONS: [string, string][] = [
  ["Do students ever pay?", "No. A student's record, every signature, their clubs and being found by companies are free for good, with no ads. When they graduate they move the account to a personal email and keep everything."],
  ["How much Torch can I use?", `Free includes ${EMBER_DAILY_LIMIT.free} Torch a day, and Plus ${EMBER_DAILY_LIMIT.plus}. A message counts as ${EMBER_CREDIT_COST.ask}. Bigger jobs count a little more: polishing a post, asking in a group, summarizing a chat or organizing a project count ${EMBER_CREDIT_COST.post}, and a project write-up ${EMBER_CREDIT_COST.writeup}. Torch shows what's left today as you use it, and web and iPhone share it. ${EMBER_RESET} Connecting your own AI has no extra Brazework charge. Your AI provider's plan and limits apply.`],
  ["Why do signatures matter?", "A signature shows who reviewed the work and confirmed the result. Employers can see who signed work a member shares."],
  ["Where does sponsorship money go?", "All of it. A chapter sponsorship goes to the club in full, for its builds, events and travel, and Brazework takes none of it. Sponsors pay a separate service fee for setup, coordination and reporting, agreed before anything is charged. Challenge prizes go to the winners in full. Sponsors never choose whose work gets signed."],
  ["How do companies start?", "With a 90-day pilot around one role you're hiring for, set up with the founders. Name your company and we reply within a day, to the email on your Brazework account. After the pilot we set the price with you, by the seats your team needs. Sponsorships and challenges are separate. Nothing is charged until we've agreed the scope and payment terms."],
];

export default function PricingPage() {
  return (
    <BwSite>
      <main className="fp">
        <PageHero hid="pricing-h" title={<>Free for the people who do the work.</>}
          lead={<>Companies pay to interview and hire. Candidates and students never pay, and professionals can add Plus.</>} />
        <div className="fp-wrap"><PriceList /></div>
        <section aria-labelledby="pricing-questions" className="fp-sec">
          <div className="fp-wrap fp-split pt-[clamp(5.5rem,11vw,9.5rem)]">
            <div>
              <h2 id="pricing-questions" className="fp-h2">Pricing questions.</h2>
              <p className="fp-p">Anything else? <a href="/book" className="fp-link">Ask the founders</a></p>
            </div>
            <div className="fp-faq">
              {QUESTIONS.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
            </div>
          </div>
        </section>
        <Cta title="Start with one open role." body="A 90-day pilot, set up with the founders. We agree the price with you after it.">
          <Link href="/book?kind=talent" className="sh-link">Talk to us</Link><Link href="/signup?as=hiring" className="cop is-light">Set up your company</Link>
        </Cta>
      </main>
    </BwSite>
  );
}
