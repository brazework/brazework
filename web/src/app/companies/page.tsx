import type { Metadata } from "next";
import Link from "next/link";
import { Cta } from "@/components/front/cta";
import { Faceoff } from "@/components/front/faceoff";
import { FieldAsks } from "@/components/front/field-asks";
import { Hero } from "@/components/front/hero";
import { InterviewDemo } from "@/components/front/interview-demo";
import { SampleBrief } from "@/components/front/report";
import { Routes } from "@/components/front/routes";
import { StartBox } from "@/components/front/start-box";
import { RevealOnScroll } from "@/components/home/reveal";
import { BwSite } from "@/components/home/site";

// /companies: the front door for companies. People have the homepage (app/page.tsx); the two meet here and at
// "Hiring?" there. It opens on someone's work and the question to ask (front/hero.tsx), then the brief, what to do
// about AI, how it goes, every field, and where one piece of work can take a person.
// Every person and company here is made up; the example work lives in front/cases.ts and front/talks.ts.

export const metadata: Metadata = {
  title: "For companies",
  description: "Know what to ask in every technical interview. Your candidate tells Torch about something they built, and your engineer gets one page with the two questions to ask.",
  alternates: { canonical: "/companies" },
};

export default function CompaniesPage() {
  return (
    <BwSite>
      <RevealOnScroll />
      <main className="fp">
        <Hero title="Know what to ask."
          lead={<>Candidates show Torch something they built. Your engineer gets the two questions to ask next.</>}
          actions={<><Link href="/signup?as=hiring" className="cop">Set up your company</Link><Link href="/book?kind=talent" className="sh-link">Talk to us</Link></>} />

        <section id="brief" aria-labelledby="brief-h" className="fp-sec">
          <div className="fp-wrap">
            <div className="fp-mid">
              <h2 id="brief-h" className="fp-big">Walk in ready.</h2>
              <p className="fp-p">Your engineer reads one page before the call. It takes two minutes, even when the work isn&rsquo;t their field.</p>
            </div>
            <div data-reveal><SampleBrief /></div>
          </div>
        </section>

        <section id="ai" aria-labelledby="ai-h" data-tone="ink" className="fp-sec is-ink">
          <div className="fp-wrap">
            <div className="fp-duo">
              <h2 id="ai-h" className="fp-big">Assume they used AI.</h2>
              <p className="fp-p">It can polish any résumé and prepare any answer. It wasn&rsquo;t there when the work happened. So every question comes with one thing to change, and something to ask to see.</p>
            </div>
            <div data-reveal><Faceoff /></div>
            <p className="fp-small">Example answers. Using AI to write is fine, and Brazework never guesses who did. Your engineer listens, and your team decides.</p>
          </div>
        </section>

        <section id="how" aria-labelledby="how-h" className="fp-sec scroll-mt-0">
          <div className="fp-wrap">
            <div className="fp-duo">
              <h2 id="how-h" className="fp-big">One link does it.</h2>
              <p className="fp-p">Send it with the interview invite. Your candidate needs no account, and you see nothing until they press Send.</p>
            </div>
            <div data-reveal><InterviewDemo /></div>
          </div>
        </section>

        <section id="fields" aria-labelledby="fields-h" className="fp-sec is-tint">
          <div className="fp-wrap">
            <h2 id="fields-h" className="fp-big mb-[clamp(2.5rem,6vw,4.5rem)]">A question for every kind of work.</h2>
            <div data-reveal><FieldAsks /></div>
          </div>
        </section>

        <section id="candidates" aria-labelledby="candidates-h" className="fp-sec scroll-mt-0">
          <div className="fp-wrap">
            <div className="fp-duo">
              <h2 id="candidates-h" className="fp-big">One piece of work.<br />Three ways in.</h2>
              <p className="fp-p">Looking for your next opportunity? Show Torch something you built and keep the card. Your work gets you in front of companies, not just your r&eacute;sum&eacute;.</p>
            </div>
            <div data-reveal><Routes /></div>
          </div>
        </section>

        <section aria-labelledby="show-h" className="doors">
          <div className="door">
            <h2 id="show-h" className="door-h">Start with one thing you built.</h2>
            <p className="door-p">A work project, a class project, a repair or lab work. Torch asks three questions, and you keep the card. It&rsquo;s always free.</p>
            <StartBox cta="Show Torch" />
            <p className="door-more"><Link href="/engineers" className="fp-link">How it works for you</Link></p>
          </div>
          <div className="door is-warm">
            <h3 className="door-h">Can&rsquo;t show it? Describe it.</h3>
            <div>
              <p className="fp-before"><span className="fp-tag">What you wrote</span>Cut alignment on <s>Orion-7</s> from 3 hours to 40 minutes with fixture <s>P/N 88-4471</s>.</p>
              <p className="fp-after"><span className="fp-tag">What a company reads</span>Cut alignment on a star tracker from 3 hours to 40 minutes with a new fixture.</p>
            </div>
          </div>
        </section>

        <Cta title="Who&rsquo;s your next interview?" body="Setting up takes about two minutes. Torch prepares, and your people decide.">
          <Link href="/book?kind=talent" className="sh-link">Talk to us</Link><Link href="/signup?as=hiring" className="cop is-light">Set up your company</Link>
        </Cta>
      </main>
    </BwSite>
  );
}
