import { NOT_YET, introductionsOn } from "@/lib/introductions";
import { EMBER_CREDIT_COST } from "@/lib/ember-credits";
import Link from "next/link";
import { Cta } from "@/components/front/cta";
import { Questions } from "@/components/home/quiet";
import { BwSite } from "@/components/home/site";
import type { Metadata } from "next";
import { PriceList } from "@/components/landing/price-list";
import { PricingOpening } from "@/components/front/page-opening";
import { EMBER_DAILY_LIMIT, EMBER_RESET, HIRE } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Meeting people is free. Companies pay when they hire. Builders never pay to be found.",
};

// /pricing: the whole price list (lib/pricing.ts): companies, then people (free) and Plus,
// with the questions people ask about it folded under each other. In the homepage's look since
// 2026-12-28. The words and numbers are pricing.ts's; change them there.
const QUESTIONS: [string, string][] = [
  ["Does paying change who gets found?", "No, and nobody can pay to be introduced. Introductions are free, and they wait while you have Plus: Plus pays for Torch's work on your record, nothing else. Companies pay, and only when they hire."],
  ["Do students have to pay?", "No. A student's record, every signature, their clubs and being found by companies are free for good, with no ads. When they graduate they move the account to a personal email and keep everything. Plus is there for anyone who wants more, students included."],
  ["How much Torch can I use?", `Free includes ${EMBER_DAILY_LIMIT.free} Torch a day, and Plus ${EMBER_DAILY_LIMIT.plus}. A message counts as ${EMBER_CREDIT_COST.ask}. Bigger jobs count a little more: polishing a post, asking in a group, summarizing a chat or organizing a project count ${EMBER_CREDIT_COST.post}, and a project write-up ${EMBER_CREDIT_COST.writeup}. Torch shows what's left today as you use it, and web and iPhone share it. ${EMBER_RESET} Connecting your own AI costs nothing extra: what it adds to your record (a post, a milestone, a draft) takes one from the same count, so one number covers all of it. Your AI provider's own plan and limits apply.`],
  ["Why do signatures matter?", "A signature shows who reviewed the work and confirmed the result. Employers can see who signed work a member shares."],
  ["Where does sponsorship money go?", "All of it. A chapter sponsorship goes to the club in full, for its builds, events and travel, and Brazework takes none of it. Sponsors pay a separate service fee for setup, coordination and reporting, agreed before anything is charged. Challenge prizes go to the winners in full. Sponsors never choose whose work gets signed."],
  ["How do companies start?", `${introductionsOn() ? "" : `${NOT_YET.companies} `}Tell us what you need in two sentences. Torch suggests three builders whose signed work shows it, and you meet the ones who say yes. Meeting people is free. You pay ${HIRE.line} when you hire one, agreed in writing before your first introduction. Already have a candidate? Your first ${HIRE.briefsFree} briefs are free, then $${HIRE.brief} covers the rest of that role.`],
];

export default function PricingPage() {
  return (
    <BwSite>
      <main>
        <div className="bw-paper pb-20 md:pb-28">
          <PricingOpening />
          <div className="mx-auto mt-6 w-full max-w-6xl px-5 sm:px-6"><PriceList /></div>
        </div>
        <section aria-labelledby="pricing-questions" className="bw-paper bw-paper-2 py-20 md:py-28">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-5 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 id="pricing-questions" className="bw-h2">Pricing questions</h2>
              <p className="mt-4 text-[1.0625rem] leading-relaxed text-[var(--bw-muted)]">Anything else? <Link href="/book" className="font-medium text-[var(--bw-text)] underline underline-offset-4">Ask the founders</Link>.</p>
            </div>
            <Questions items={QUESTIONS} />
          </div>
        </section>
        <Cta title="What do you need built?" body="Meeting people is free. You pay when you hire.">
          <Link href="/signup?as=hiring" className="bw-btn bw-btn-light">Tell us what you need</Link><Link href="/book?kind=talent" className="bw-btn bw-btn-ghost-ink">Talk to us</Link>
        </Cta>
      </main>
    </BwSite>
  );
}
