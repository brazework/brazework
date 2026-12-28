import type { Metadata } from "next";
import Link from "next/link";
import { Cta } from "@/components/front/cta";
import { CardPanel } from "@/components/front/panels";
import { Routes } from "@/components/front/routes";
import { SplitHero } from "@/components/front/split-hero";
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
  { title: "Answer three questions", body: "Torch asks about your decisions, one at a time. About ten minutes. It never scores or rejects anyone." },
  { title: "Keep the card", body: "It shows what you explained. Send it to any company, and turn the link off whenever you like." },
];

export default function EngineersPage() {
  return (
    <BwSite>
      <main className="fp">
        <SplitHero hid="eng-h" title={<span className="is-long">Show your work once.<br />Use it everywhere.</span>}
          lead={<>Torch asks about one thing you built, and you keep the card. Use it for any job or internship you go after. It&rsquo;s always free.</>}
          actions={<><Link href="/signup" className="cop">Show Torch what you built</Link><Link href="/#how" className="sh-link">Get it signed</Link></>}>
          <CardPanel />
        </SplitHero>

        <section aria-labelledby="tell-h" className="fp-sec">
          <div className="fp-wrap">
            <h2 id="tell-h" className="fp-h2">Three questions, one card.</h2>
            <ol className="fp-cols mt-10 mb-[clamp(5rem,10vw,8.5rem)] md:mt-14">{TELL.map((s) => <li key={s.title}><h3 className="fp-h3">{s.title}</h3><p>{s.body}</p></li>)}</ol>
            <h2 className="fp-h2 mb-10 md:mb-14">Three ways to your next opportunity.</h2>
            <Routes />
          </div>
        </section>

        <section aria-labelledby="ways-h" className="fp-sec">
          <div className="fp-wrap fp-split">
            <h2 id="ways-h" className="fp-h2">Two ways to back up your work.</h2>
            <dl className="fp-rows">
              <div><dt className="fp-h3">Someone who saw it signs it</dt><dd>The strongest proof there is. Best when a lead, colleague or client is a quick email away.</dd></div>
              <div><dt className="fp-h3">Torch interviews you about it</dt><dd>Best when nobody can sign yet. Answer three questions about your own decisions, and keep the card. <Link href="/companies#how" className="fp-link text-[1em]!">See how it goes</Link></dd></div>
            </dl>
          </div>
        </section>

        <Cta title="What did you build?" body="Free for candidates and students, for good.">
          <Link href="/signup" className="cop is-light">Show Torch what you built</Link>
        </Cta>
      </main>
    </BwSite>
  );
}
