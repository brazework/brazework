import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Cta } from "@/components/front/cta";
import { CardPanel } from "@/components/front/panels";
import { Routes } from "@/components/front/routes";
import { StartBox } from "@/components/front/start-box";
import { PageFilm } from "@/components/film/page-film";
import { Section } from "@/components/home/section";
import { BwSite } from "@/components/home/site";

export const metadata: Metadata = {
  title: "For candidates",
  description: "Show your work once and use it for every opportunity you go after. Torch asks about one thing you built, and you keep a card to send to any company. Free.",
  alternates: { canonical: "/engineers" },
};

// /engineers: Torch interviews for someone with work to show: three questions, the card they keep, and where it
// can take them. The signature is still the homepage's story. Companies have /companies.

const TELL = [
  { title: "Show what you built", body: "A photo, a report or a few sentences. A work problem, a class project, a repair or lab work. Pick something you really worked on." },
  { title: "Answer three questions", body: "Torch, our career engine, asks about your decisions, one at a time. About ten minutes. It never scores or rejects anyone." },
  { title: "Keep the card", body: "It shows what you explained. Send it to any company, and turn the link off whenever you like." },
];
const BACK = [
  { title: "Someone who saw it signs it", body: "The strongest proof on Brazework. Best when a lead, colleague or client is a quick email away.", href: "/#how", link: "How signing works" },
  { title: "Torch interviews you about it", body: "Best when nobody can sign yet. Answer three questions about your own decisions, and keep the card.", href: "/companies#how", link: "See how it goes" },
];

export default function EngineersPage() {
  return (
    <BwSite>
      <main>
        <PageFilm hid="eng-h" build="drone" mode="open" callouts={{ arm: "Why carbon here?", motor: "How did you pick it?", stack: "What happens if it fails?" }} example="Example questions" title={<>Show your work once.<br />Use it everywhere.</>}
          lead={<>Torch, our career engine, asks about one thing you built, and you keep the card. Use it for any job or internship you go after. It&rsquo;s always free.</>}
          actions={<><Link href="/signup" className="bw-btn">Show Torch what you built <ArrowRight className="size-4" aria-hidden="true" /></Link><Link href="/#how" className="bw-btn bw-btn-ghost">Get it signed</Link></>}
          beats={[
            { say: "You know every part of it.", more: "Why it’s that shape. What you tried first. What broke at two in the morning." },
            { say: "Torch asks three questions.", more: "About your own decisions, one at a time. It takes about ten minutes, and it never scores you." },
            { say: "You keep what you explained.", more: "One card, for every company you want to talk to. Turn a link off whenever you like." },
          ]} />

        <section aria-label="The card you keep" className="bw-paper pt-8 pb-20 md:pt-12"><div className="mx-auto w-full max-w-[40rem] px-5 sm:px-6"><CardPanel /></div></section>

        <Section hid="tell-h" tone="two" title="Three questions, one card.">
          <ol className="pg-three">
            {TELL.map((s, i) => <li key={s.title} className="bw-col"><span aria-hidden="true" className="bw-step-num">{i + 1}</span><h3>{s.title}</h3><p>{s.body}</p></li>)}
          </ol>
        </Section>

        <Section hid="routes-h" title="Three ways to your next opportunity." lead="One card works for all of them.">
          <Routes />
        </Section>

        <Section hid="ways-h" tone="two" title="Two ways to back up your work.">
          <ul className="pg-two">
            {BACK.map((b) => <li key={b.title} className="bw-col"><h3>{b.title}</h3><p>{b.body}</p><Link href={b.href} className="bw-link mt-4 inline-block text-[0.9375rem] font-medium">{b.link}</Link></li>)}
          </ul>
        </Section>

        <Section hid="hide-h" title="Can&rsquo;t show it? Describe it." lead="Leave out names, files and numbers you can’t share. The result still reads clearly.">
          <div className="bw-record mx-auto max-w-[46rem]">
            <p className="text-[max(12px,0.8438rem)] text-[var(--bw-muted)]">What you know</p>
            <p className="pg-say text-[var(--bw-muted)]">Cut alignment on <s>Orion-7</s> from 3 hours to 40 minutes with fixture <s>P/N 88-4471</s>.</p>
            <p className="mt-6 border-t border-[var(--bw-hair)] pt-6 text-[max(12px,0.8438rem)] font-medium text-[var(--accent-bw)]">What a company reads</p>
            <p className="pg-say">Cut alignment on a star tracker from 3 hours to 40 minutes with a new fixture.</p>
          </div>
        </Section>

        <Cta title="What did you build?" body="Start with one thing. It&rsquo;s free for candidates and students, for good.">
          <div className="w-full text-left sm:w-[32rem]"><StartBox cta="Show Torch" /></div>
        </Cta>
      </main>
    </BwSite>
  );
}
