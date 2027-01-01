import { NOT_YET, introductionsOn } from "@/lib/introductions";
import type { Metadata } from "next";
import Link from "next/link";
import { CompanyOpening } from "@/components/front/page-opening";
import { Cta } from "@/components/front/cta";
import { CardPanel } from "@/components/front/panels";
import { SampleBrief } from "@/components/front/report";
import { Questions } from "@/components/home/quiet";
import { Section } from "@/components/home/section";
import { BwSite } from "@/components/home/site";
import { HIRE } from "@/lib/pricing";

// /companies: the front door for companies (2027-01-01). One need walked from two sentences to a hire (page-opening.tsx), then
// the two other ways in, a real problem and a brief, what the builder gets, and the questions companies ask.
// Every person and company here is made up, and the page says so. Job seekers have /engineers.

export const metadata: Metadata = {
  title: "For companies",
  description: "Tell us what you need. Meet three people who’ve built something like it. Meeting people is free. You pay when you hire.",
  alternates: { canonical: "/companies" },
};

const GETS = [
  { title: "They choose what to show", body: "One piece of work, in their own words. What they tell Torch stays with them until they send it." },
  { title: "They say yes first", body: "You see the work first. You learn who they are only when they say yes to you." },
  { title: "They keep the card", body: "It shows what they explained. They can send it to any company, and turn the link off." },
];

const FAQ: [string, React.ReactNode][] = [
  ["How do you pick the three people?", (introductionsOn() ? "" : `${NOT_YET.companies} `) + "Torch, our AI agent, reads the signed work of builders who asked to be found and looks for what you said you need. It shows three at a time, those whose signed work shows more of it first, and you can open everyone who fits. You see the work and the role of whoever signed it. The name comes when that person says yes to you. Torch suggests. People decide."],
  ["What does a signature mean?", "It’s one person’s word that they saw the work, with their name, role and the kind of email they signed from. Open the evidence and judge it yourself."],
  ["What does it cost?", <>{!introductionsOn() && `${NOT_YET.companies} `}Meeting people is free. You pay {HIRE.line} when you hire one, and we agree the amount in writing before your first introduction. Hire nobody, pay nothing. The plans are on <Link key="p" href="/pricing" className="font-medium text-[var(--bw-text)] underline underline-offset-4">the pricing page</Link>.</>],
  ["What if nobody fits yet?", "We’ll say so. The record is new and grows one signature at a time, so some needs will wait. Post a problem meanwhile, or send a brief to a candidate you already have."],
  ["What if someone used AI to build it?", "Good. Build with AI, and be able to explain it. Your engineer gets one page on what to ask, and hears how they answer."],
  ["Who owns what a builder makes for our problem?", "They do, all of it. A free problem is practice: one you’ve already solved or made up, and you agree not to use the answers. If you want work you can use, pay for it."],
];

export default function CompaniesPage() {
  return (
    <BwSite>
      <main>
        <CompanyOpening />

        <Section id="problem" hid="problem-h" tone="two" title="Or post a practice problem." lead="One your team has already solved. You see how someone works before you ever talk.">
          <ol className="co-prob">
            <li><small>You post</small><b>Get our service to start in under two seconds</b><p>What happened, what it should do, and how you’ll know it works. Your first open problem is free.</p></li>
            <li><small>A builder ships</small><b>Start-up is down from 9 seconds to 1.6</b><p>A few hours, their own way. They send you the pull request, and keep what they made.</p></li>
            <li data-signed><small>Your engineer signs</small><b>“Five cold starts in a row, all under two seconds.”</b><p>Ana Reyes, platform lead. Now it’s on the builder’s record, with your company’s name.</p></li>
          </ol>
          <p className="mt-6 text-center text-[max(13px,0.875rem)] text-[var(--bw-muted)]">Example problem, builder and signer.</p>
        </Section>

        <Section id="brief" hid="brief-h" title="Already have a candidate? Send a brief." lead="They show Torch something they built, and your engineer gets this page before the call. Three are free, then $250 covers the whole role.">
          <SampleBrief />
        </Section>

        <section id="candidates" aria-labelledby="candidates-h" className="bw-paper bw-paper-2 py-20 md:py-28">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 px-5 sm:px-6 lg:grid-cols-2 lg:gap-16">
            <div>
              <h2 id="candidates-h" className="bw-h2">Fair to the builder.</h2>
              <p className="mt-4 max-w-[30rem] text-[1.0625rem] leading-relaxed text-pretty text-[var(--bw-muted)]">They never pay to be found, and they leave with something they can use again.</p>
              <ul className="mt-8 border-t border-[var(--bw-hair)]">
                {GETS.map((g) => <li key={g.title} className="border-b border-[var(--bw-hair)] py-5"><h3 className="text-[1.15rem] font-medium tracking-[-0.015em]">{g.title}</h3><p className="mt-1 text-[1rem] leading-relaxed text-pretty text-[var(--bw-muted)]">{g.body}</p></li>)}
              </ul>
              <p className="mt-6"><Link href="/engineers" className="bw-link text-[0.9375rem] font-medium">What builders see</Link></p>
            </div>
            <CardPanel />
          </div>
        </section>

        <section id="questions" aria-labelledby="questions-h" className="bw-paper py-20 md:py-28">
          <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-5 sm:px-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
            <div className="lg:sticky lg:top-28 lg:self-start">
              <h2 id="questions-h" className="bw-h2">What companies ask us</h2>
              <p className="mt-4 text-[1.0625rem] leading-relaxed text-[var(--bw-muted)]">Something else? <Link href="/book?kind=talent" className="font-medium text-[var(--bw-text)] underline underline-offset-4">Ask the founders</Link>.</p>
            </div>
            <Questions items={FAQ} />
          </div>
        </section>

        <Cta title="What do you need built?" body="Meeting people is free. You pay when you hire.">
          <Link href="/signup?as=hiring" className="bw-btn bw-btn-light">Tell us what you need</Link><Link href="/book?kind=talent" className="bw-btn bw-btn-ghost-ink">Talk to us</Link>
        </Cta>
      </main>
    </BwSite>
  );
}
