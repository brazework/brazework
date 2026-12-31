import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { PageFilm } from "@/components/film/page-film";
import { CompanyDeck } from "@/components/front/company-deck";
import { CompanyHow } from "@/components/front/company-how";
import { Cta } from "@/components/front/cta";
import { FieldAsks } from "@/components/front/field-asks";
import { InterviewRoom } from "@/components/front/interview-room";
import { CardPanel } from "@/components/front/panels";
import { SampleBrief } from "@/components/front/report";
import { Questions } from "@/components/home/quiet";
import { Section } from "@/components/home/section";
import { FIX } from "@/components/front-page/words";
import { BwSite } from "@/components/home/site";

// /companies: the front door for companies, in the homepage's manner (2026-12-28). It opens on the glowing band
// with the question to ask rising out of it, then how it goes, an interview the visitor runs themself
// (front/interview-room.tsx), the page their engineer reads, every field, what the candidate gets, and the
// questions companies ask. Job seekers have /engineers.
// Every person and company here is made up; the example work lives in front/cases.ts and front/talks.ts.

export const metadata: Metadata = {
  title: "For companies",
  description: "Know what to ask in every technical interview. Your candidate tells Torch about something they built, and your engineer gets one page with the two questions to ask.",
  alternates: { canonical: "/companies" },
};

const GETS = [
  { title: "They choose what to show", body: "One piece of work, in their own words. None of it reaches you until they press Send." },
  { title: "No score and no ranking", body: "Torch never scores or rejects anyone. Your people read, ask and decide." },
  { title: "They keep the card", body: "It shows what they explained. They can send it to any company, and turn the link off." },
];

const FAQ: [string, React.ReactNode][] = [
  ["What does Brazework do for a company?", "It helps you interview people about work they've really done. You send a link, Torch asks about one thing they built, and your engineer gets one page: what was explained, what wasn't, and two questions to ask."],
  ["What is Torch?", "The AI built into Brazework. It asks candidates about their own decisions and writes the page your engineer reads. It never scores, ranks or rejects anyone. Your team decides."],
  ["What if a candidate used AI to prepare?", "That's fine. Anyone can prepare a good first answer. The next two questions are about their own choices, and your engineer hears how they answer."],
  ["What does a candidate need?", "Something they worked on and about ten minutes. There's no account to make, and it's always free for them."],
  ["Can we find people on Brazework too?", "Yes. Search people by signed work and field, then message them. It works on top of interviews or on its own."],
  ["What does it cost?", <>You start with a 90-day pilot around one open role. Three briefs are free; after that it&apos;s $250 for the rest of that role, and $1,000 a role when Brazework finds the people. Nothing is charged before it&apos;s agreed in writing. The plans are on <Link key="p" href="/pricing" className="font-medium text-[var(--bw-text)] underline underline-offset-4">the pricing page</Link>.</>],
];

export default function CompaniesPage() {
  return (
    <BwSite>
      <main>
        <PageFilm hid="top-h" build="arm" mode="twins" title="Know what to ask."
          callouts={{ elbow: "“We swapped this gearbox twice.”", grip: "“It kept dropping parts.”", "claim-elbow": "“It just worked.”" }} example="Example answers"
          lead={<>{FIX} Send candidates one link; Torch asks about something they built, and your engineer gets the two questions to ask next.</>}
          actions={<><Link href="/signup?as=hiring" className="bw-btn">Set up your company <ArrowRight className="size-4" aria-hidden="true" /></Link><Link href="/book?kind=talent" className="bw-btn bw-btn-ghost">Talk to us</Link></>}
          beats={[
            { say: "Two résumés. The same robot arm.", more: "Both sound right. AI can polish anyone’s first answer." },
            { say: "So take the work apart.", more: "Torch asks about the choices behind it, and gives your engineer the two questions worth asking." },
            { say: "Now you know where to dig.", more: "Your team asks, listens and decides. Torch never scores anyone." },
          ]} />

        <section aria-labelledby="deck-h" className="bw-paper pt-10 md:pt-14">
          <h2 id="deck-h" className="bw-h2 mx-auto mb-8 max-w-[18ch] px-5 text-center md:mb-10">What your engineer walks in with.</h2>
          <CompanyDeck />
        </section>

        <CompanyHow />

        <Section id="ai" hid="ai-h" tone="warm" title="What comes after the first answer?" lead="Two candidates have the same line on their résumé. AI can help anyone prepare a good first answer. Ask the next two questions and see what changes.">
          <InterviewRoom />
          <p className="mx-auto mt-6 max-w-[42rem] text-center text-[max(13px,0.875rem)] leading-relaxed text-pretty text-[var(--bw-muted)]">Example people and answers. Using AI to write is fine, and Brazework never guesses who did. Your engineer listens, and your team decides.</p>
        </Section>

        <Section id="brief" hid="brief-h" tone="two" title="Walk in ready." lead="This is the page your engineer reads before the call. It’s one page, written for someone whose field is something else.">
          <SampleBrief />
        </Section>

        <Section id="fields" hid="fields-h" title="Pick the kind of work you hire for." lead="Software, hardware, labs and trades. Torch asks about the work in front of it.">
          <FieldAsks />
        </Section>

        <section id="candidates" aria-labelledby="candidates-h" className="bw-paper bw-paper-2 py-20 md:py-28">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 px-5 sm:px-6 lg:grid-cols-2 lg:gap-16">
            <div>
              <h2 id="candidates-h" className="bw-h2">Fair to candidates.</h2>
              <p className="mt-4 max-w-[30rem] text-[1.0625rem] leading-relaxed text-pretty text-[var(--bw-muted)]">They talk about work they&rsquo;re proud of, and leave with something they can use again.</p>
              <ul className="mt-8 border-t border-[var(--bw-hair)]">
                {GETS.map((g) => <li key={g.title} className="border-b border-[var(--bw-hair)] py-5"><h3 className="text-[1.15rem] font-medium tracking-[-0.015em]">{g.title}</h3><p className="mt-1 text-[1rem] leading-relaxed text-pretty text-[var(--bw-muted)]">{g.body}</p></li>)}
              </ul>
              <p className="mt-6"><Link href="/engineers" className="bw-link text-[0.9375rem] font-medium">What candidates see</Link></p>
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

        <Cta title="Who&rsquo;s your next interview?" body="Your first three briefs are free. After that, $250 covers every candidate for that role.">
          <Link href="/signup?as=hiring" className="bw-btn bw-btn-light">Set up your company</Link><Link href="/book?kind=talent" className="bw-btn bw-btn-ghost-ink">Talk to us</Link>
        </Cta>
      </main>
    </BwSite>
  );
}
