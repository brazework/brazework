import { NOT_YET, introductionsOn } from "@/lib/introductions";
import { ArrowRight, ArrowUpRight, BadgeCheck, Check, Link2, Paperclip } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Ember } from "@/components/ember/ember";
import { ASKED, FILES, PHOTO, PIC, SIGNER, WORK } from "@/components/front-page/example";
import { SUGGESTS } from "@/components/front-page/words";
import { Seal } from "@/components/home/braid";

// The two doors, each told all the way through (2026-12-31). A builder: what applying feels like now, the page
// they send instead, the opening their work fits, the yes. A company: why résumés stopped helping, whose work shows what
// they need, and the brief, which is one chapter here and the whole of /companies. Every panel is drawn the way the app draws it (opportunities/your-agent.tsx, employers/matches,
// intros/intro-card.tsx, the brief), with example people, and says so. Nothing pins; the panels rise as they're reached.
const SENT = [["Firmware engineer", "Acme Robotics"], ["Test engineer", "Quarry Motors"], ["Hardware engineer", "The Motion Lab"], ["Climate prize", "Northwind Foundation"]] as const;

function Shot({ pic, sizes, children }: { pic: typeof PIC; sizes: string; children?: React.ReactNode }) {
  return (
    <div className="st-shot">
      <Image src={pic.src} alt={pic.alt} fill sizes={sizes} quality={90} />
      <a href={PHOTO.href} target="_blank" rel="noreferrer" className="op-credit">{PHOTO.by}<ArrowUpRight aria-hidden="true" /></a>
      {children}
    </div>
  );
}

function Chapter({ title, say, flip, children }: { title: string; say: string; flip?: boolean; children: React.ReactNode }) {
  return (
    <li className="st-ch" data-flip={flip || undefined}>
      <div className="st-say"><h3>{title}</h3><p>{say}</p></div>
      <div className="st-panel">{children}</div>
    </li>
  );
}

export function BuilderStory() {
  return (
    <section id="builders" aria-labelledby="builders-h" className="st">
      <header className="st-head">
        <p className="st-tag">For builders</p>
        <h2 id="builders-h" className="film-h">You built the thing. Let it speak first.</h2>
      </header>
      <ol className="st-list">
        <Chapter title="You applied. Nobody answered." say="Anyone can write a perfect résumé line now. So the person who really did it sounds like everyone else.">
          <ul className="st-sent" aria-label="Applications with no reply (example)">{SENT.map(([what, who]) => <li key={who}><span><b>{what}</b>{who}</span><em>No reply</em></li>)}</ul>
        </Chapter>
        <Chapter flip title="Send the work instead." say="One link with what you did, the files behind it, and who confirmed it. Anyone can open it, with no account.">
          <figure className="st-page">
            <Shot pic={PIC} sizes="(min-width: 60rem) 34rem, 100vw"><span className="st-stamp"><Seal size={16} />Verified</span></Shot>
            <figcaption>
              <b>{WORK}</b>
              <span><Paperclip aria-hidden="true" />{FILES.join(", ")}</span>
              <span className="st-ink bw-script">{SIGNER}</span>
              <small>{SIGNER}, hydrologist, confirmed the readings</small>
            </figcaption>
            <p className="st-link"><Link2 aria-hidden="true" />brazework.com/v/8f2k4q</p>
          </figure>
        </Chapter>
        <Chapter title="You say yes. Then you talk." say="Torch asks both sides on its own. Two yeses open one chat, and the first question is already about your work.">
          <article className="st-intro">
            <p className="st-torch"><Ember size={26} mood="happy" />Torch, an AI, is introducing you and Hartwell Labs</p>
            <p className="st-big">You both said yes. They offered these times.</p>
            <p className="st-times"><span>Tue 10:00</span><span data-on><Check aria-hidden="true" />Tue 2:00</span><span>Wed 4:00</span></p>
            <p className="st-said"><i className="op-logo" aria-hidden="true">H</i><span>{ASKED}</span></p>
          </article>
        </Chapter>
      </ol>
      <p className="st-go"><Link href="/signup" className="bw-btn">Start your record <ArrowRight className="size-4" aria-hidden="true" /></Link><Link href="/engineers" className="st-more">See it step by step</Link></p>
      <p className="kw-eg">Example people, companies and openings. Nobody can promise you a reply; this makes your work easy to check.{!introductionsOn() && ` ${NOT_YET.builders}`}</p>
    </section>
  );
}

// For someone hiring who won't scroll to the whole story (#hiring): the three things the app does for them, near the top.
const FOR_HIRING = [
  ["Tell us what you need", "A sentence or two about the work. We check your company first."],
  ["Meet people who’ve built it", "Torch, our AI agent, suggests up to three at a time. You see the work first, and who did it when they say yes."],
  ["Pay only when you hire", "Meeting people is free. You pay one flat fee, agreed before your first introduction."],
] as const;

export function HiringShort() {
  return (
    <section id="companies" aria-labelledby="companies-h" className="st hs">
      <div>
        <h2 id="companies-h" className="film-h">Hiring? <br />Start with the&nbsp;work.</h2>
        <p className="st-go"><Link href="/signup?as=hiring" className="bw-btn">Tell us what you need <ArrowRight className="size-4" aria-hidden="true" /></Link><Link href="/companies" className="st-more">See how it works</Link></p>
      </div>
      <div>
        <ul className="hs-list">{FOR_HIRING.map(([what, how]) => <li key={what}><h3>{what}</h3><p>{how}</p></li>)}</ul>
        {!introductionsOn() && <p className="st-soon">{NOT_YET.companies}</p>}
      </div>
    </section>
  );
}

// Three people for one need (a platform team's, 2027-01-01), then a practice problem, then how paying works. No amounts here: they're on /pricing (founders, 2026-11-27).
const THREE = [
  ["Priya N.", "Moved 30 services onto one pipeline, one team at a time", "Confirmed by the staff engineer who reviewed it"],
  ["Marcus T.", "Cut deploys from 40 minutes to 6", "Confirmed by their tech lead"],
  ["Sam O.", "Built the rollback that runs when a canary fails", "Confirmed by the engineer on call that night"],
] as const;

export function CompanyStory() {
  return (
    <section id="hiring" aria-labelledby="hiring-h" className="st st-co-side">
      <header className="st-head">
        <p className="st-tag">For companies</p>
        <h2 id="hiring-h" className="film-h">Meet people whose real work has been checked.</h2>
      </header>
      <ol className="st-list">
        <Chapter flip title="Tell us what you need. Meet three people who’ve built something like it." say="Torch, our AI agent, reads verified work and suggests three builders who asked to be found. You see the work first, and who did it when they say yes.">
          <article className="st-match">
            <p className="st-ask">“We’re moving forty services to one deploy pipeline.”</p>
            <ul className="st-three">{THREE.map(([who, did, by]) => <li key={who}><i aria-hidden="true"><Seal size={15} /></i><span><b>{did}</b><small>{by}</small></span></li>)}</ul>
          </article>
        </Chapter>
        <Chapter title="Or post a practice problem." say="One your team has already solved. A builder solves it their way, your engineer confirms what works, and the builder keeps all of it.">
          <article className="st-open">
            <p className="st-co"><i className="op-logo" aria-hidden="true">H</i><span><b>Get our service to start in under two seconds</b>Hartwell Labs</span></p>
            <p className="st-need"><BadgeCheck aria-hidden="true" /><span><small>Marcus shipped</small>Start-up is down from 9 seconds to 1.6</span></p>
            <div className="st-seam" aria-hidden="true" />
            <div className="st-fit"><span><small>Confirmed by the engineer who ran it</small><b>“Five cold starts in a row, all under two seconds.”</b>Ana Reyes, platform lead at Hartwell Labs</span></div>
          </article>
        </Chapter>
        <Chapter flip title="Meeting people is free. You pay when you hire." say="One flat fee, agreed before your first introduction. Hire nobody, pay nothing. Builders never pay to be found.">
          <dl className="st-bill">
            <div><dt>Meet three people</dt><dd>Free</dd></div>
            <div><dt>Meet three more</dt><dd>Free</dd></div>
            <div data-pay><dt>You hire one of them</dt><dd>One flat fee</dd></div>
          </dl>
        </Chapter>
      </ol>
      <p className="st-go"><Link href="/companies" className="bw-btn">See how it works for companies <ArrowRight className="size-4" aria-hidden="true" /></Link><Link href="/signup?as=hiring" className="st-more">Set up your company</Link></p>
      <p className="kw-eg">Example company, builders and signers. {SUGGESTS}</p>
      {!introductionsOn() && <p className="st-soon">{NOT_YET.companies}</p>}
    </section>
  );
}
