"use client";
import { NOT_YET, introductionsOn } from "@/lib/introductions";
import { ArrowRight, Check, Circle, Link2, Paperclip, RotateCcw } from "lucide-react";
import { Fire } from "@/components/front/fire";
import { Seal } from "@/components/home/braid";
import Link from "next/link";
import { useState } from "react";
import { SUGGESTS, TO_COMPANIES } from "@/components/front-page/words";
import { HIRE, PLUS } from "@/lib/pricing";
import { JORDAN } from "./cases";

// How /companies and /pricing open (2027-01-01: no 3D render, but a good design): the words on the left and the
// product itself on the right, as the homepage opens. On /companies the visitor walks one candidate through the loop
// a company sees: send the link, Torch asks, the brief, the interview. On /pricing the card is the bill for one role, or
// what a person pays (nothing), with the numbers from lib/pricing.ts so the page can't drift from the list below it.
// Jordan and the work are made up, and the page says so.

function Rail({ steps, at, go, label }: { steps: readonly string[]; at: number; go: (i: number) => void; label: string }) {
  return (
    <ol className="po-steps" aria-label={label}>
      {steps.map((s, i) => <li key={s} data-on={i <= at || undefined} data-now={i === at || undefined}><button type="button" onClick={() => go(i)} aria-current={i === at ? "step" : undefined}>{s}</button></li>)}
    </ol>
  );
}

const CO_STEPS = ["Your need", "Three people", "They say yes", "You hire"] as const;
const THREE = [
  { who: "Priya N.", did: "Moved 30 services onto one pipeline, one team at a time", by: "Confirmed by the staff engineer who reviewed it" },
  { who: "Marcus T.", did: "Cut deploys from 40 minutes to 6", by: "Confirmed by their tech lead" },
  { who: "Sam O.", did: "Built the rollback that runs when a canary fails", by: "Confirmed by the engineer on call that night" },
] as const;

export function CompanyOpening() {
  const [step, setStep] = useState(0), [who, setWho] = useState(0);
  const next = () => setStep((s) => Math.min(3, s + 1)), one = THREE[who], first = one.who.split(" ")[0];
  return (
    <section id="top" aria-labelledby="top-h" className="nt po">
      <div className="po-in">
        <div className="po-words">
          <h1 id="top-h" className="bw-display po-h po-h-long">{TO_COMPANIES}</h1>
          <p className="po-lead">Every piece of work shows what’s backed up and what isn’t. Meeting people is free. You pay {HIRE.line} when you hire, agreed before your first introduction.</p>
          {!introductionsOn() && <p className="po-soon">{NOT_YET.companies}</p>}
          <div className="po-doors">
            <Link href="/signup?as=hiring" className="bw-btn">Tell us what you need <ArrowRight className="size-4" aria-hidden="true" /></Link>
            <Link href="/book?kind=talent" className="bw-btn bw-btn-quiet">Talk to us</Link>
          </div>
          <p className="po-note">{SUGGESTS}</p>
        </div>

        <div className="po-stage" role="group" aria-label="From what you need to a hire">
          <Fire say={["Your need", "Three people", "They said yes", "You hire"][step]} />
          <article className="po-card" data-step={step}>
            <header className="po-head">
              <div><p className="po-who">Platform engineer</p><p className="po-work">We’re moving forty services to one deploy pipeline</p></div>
              <span className="po-tag">Example</span>
            </header>
            {step === 0 && (
              <div className="po-act" key="s0">
                <ul className="po-brief" aria-label="Past work to look for">{["Moved teams to a new pipeline", "Kept production up while doing it", "Made deploys faster"].map((x) => <li key={x}><Circle aria-hidden="true" /><span>{x}</span></li>)}</ul>
                <p>Two sentences is enough. Torch, our AI agent, turns them into the past work to look for, and you change anything you like.</p>
                <button type="button" onClick={next} className="bw-btn">Meet three people <ArrowRight className="size-4" aria-hidden="true" /></button>
              </div>
            )}
            {step === 1 && (
              <div className="po-act" key="s1">
                <ul className="po-three" aria-label="Three people">{THREE.map((p, i) => <li key={p.who}><button type="button" onClick={() => { setWho(i); next(); }}><i aria-hidden="true">{i + 1}</i><span><b>{p.did}</b><small><Seal size={13} />{p.by}</small></span><ArrowRight aria-hidden="true" /></button></li>)}</ul>
                <p>They all asked to be found. You see the work first, and the name when they say yes.</p>
              </div>
            )}
            {step === 2 && (
              <div className="po-act" key="s2">
                <p className="po-q"><span className="po-you" aria-hidden="true">You</span><span>We’d like to talk about the time you {one.did[0].toLowerCase()}{one.did.slice(1)}.</span></p>
                <p className="po-said">Happy to. Tuesday at 2 works.</p>
                <p>{one.who} said yes, so now you know who it is and one chat opens. You talk about the work they showed you.</p>
                <button type="button" onClick={next} className="bw-btn">You hire {first} <ArrowRight className="size-4" aria-hidden="true" /></button>
              </div>
            )}
            {step === 3 && (
              <div className="po-act" key="s3">
                <dl className="po-rows w-full !mt-0 !border-t-0"><div><dt>Meeting three people</dt><dd>Free</dd></div><div><dt>Hiring {first}</dt><dd>{HIRE.line}</dd></div></dl>
                <p>One flat fee, once you both say it happened. Hire nobody, pay nothing.</p>
                <div className="po-end">
                  <Link href="/signup?as=hiring" className="bw-btn">Tell us what you need <ArrowRight className="size-4" aria-hidden="true" /></Link>
                  <button type="button" onClick={() => setStep(0)} className="po-again"><RotateCcw aria-hidden="true" />Start over</button>
                </div>
              </div>
            )}
          </article>
          <Rail steps={CO_STEPS} at={step} go={setStep} label="Steps" />
          <p className="po-eg">Example need, builders and signers.</p>
        </div>
      </div>
    </section>
  );
}

const WHO = ["Companies", "People"] as const;
const BILL: Record<(typeof WHO)[number], { title: string; sub: string; rows: [string, string, string?][]; foot: string }> = {
  Companies: {
    title: "You pay when you hire", sub: "Meeting people is free",
    rows: [["Meet people who’ve built it", "Free"], ["Hire one of them", HIRE.line], ["Post a practice problem", "Free"]],
    foot: "One flat fee a hire, agreed in writing before your first introduction.",
  },
  People: {
    title: "Your record", sub: "Everyone who builds, and clubs",
    rows: [["Your record, every project", "Free"], ["Getting it verified", "Free"], ["Being found and introduced", "Free"], [`${PLUS.name}, for more of Torch`, `$${PLUS.everyone}/mo`]],
    foot: "Nobody pays to be found. Introductions wait while you have Plus.",
  },
};

export function PricingOpening() {
  const [who, setWho] = useState<(typeof WHO)[number]>("Companies");
  const bill = BILL[who];
  return (
    <section aria-labelledby="pricing-h" className="nt po">
      <div className="po-in">
        <div className="po-words">
          <h1 id="pricing-h" className="bw-display po-h po-h-long">Meeting people is free. You pay when you hire.</h1>
          <p className="po-lead">Builders never pay to be found. Your record, getting it verified and every introduction are free.</p>
          {!introductionsOn() && <p className="po-soon">Introductions aren’t open yet. Your record, getting it verified and practice problems are.</p>}
          <div className="po-doors">
            <Link href="/signup?as=hiring" className="bw-btn">Set up your company <ArrowRight className="size-4" aria-hidden="true" /></Link>
            <Link href="/signup" className="bw-btn bw-btn-quiet">Start your record</Link>
          </div>
          <p className="po-note">No contract. Nothing is charged until it&apos;s agreed in writing.</p>
        </div>
        <div className="po-stage" aria-label="What it costs">
          <Fire say={who === "Companies" ? "Free to meet" : "Free to build"} />
          <article className="po-card po-bill" key={who}>
            <header className="po-head">
              <div>
                <p className="po-who">{bill.sub}</p>
                <p className="po-work">{bill.title}</p>
              </div>
              <span className="po-tag">{who}</span>
            </header>
            <dl className="po-rows">
              {bill.rows.map(([k, v, tag]) => <div key={k}><dt>{k}</dt><dd>{v}{tag && <small>{tag}</small>}</dd></div>)}
            </dl>
            <p className="po-foot">{bill.foot}</p>
          </article>
          <Rail steps={WHO} at={WHO.indexOf(who)} go={(i) => setWho(WHO[i])} label="Who pays" />
          <p className="po-eg">The whole list is below, with every plan and its button.</p>
        </div>
      </div>
    </section>
  );
}

// /engineers: the candidate's side of the same loop. Show one thing, Torch asks, you keep the card, you send it.
const ENG_STEPS = ["Show", "Torch asks", "Your card", "Send it"] as const;

export function EngineerOpening() {
  const [step, setStep] = useState(0);
  const next = () => setStep((s) => Math.min(3, s + 1));
  return (
    <section id="top" aria-labelledby="eng-h" className="nt po">
      <div className="po-in">
        <div className="po-words">
          <h1 id="eng-h" className="bw-display po-h">Show your work once. Use it everywhere.</h1>
          <p className="po-lead">Torch, our AI agent, helps you explain one thing you built, and you keep the card. Use it for any internship, lab, competition or job. It&rsquo;s always free.</p>
          <div className="po-doors">
            <Link href="/signup" className="bw-btn">Show Torch what you built <ArrowRight className="size-4" aria-hidden="true" /></Link>
            <Link href="/#builders" className="bw-btn bw-btn-quiet">See how it works</Link>
          </div>
          <p className="po-note">About ten minutes. Torch never scores you, and nothing reaches a company until you press Send.</p>
        </div>
        <div className="po-stage" aria-label="One piece of work, from showing it to sending it">
          <Fire say={["Show it", "Explain it", "Your card", "Send it"][step]} />
          <article className="po-card" data-step={step}>
            <header className="po-head">
              <div>
                <p className="po-who">{JORDAN.name} · {JORDAN.role}</p>
                <p className="po-work">{JORDAN.work}</p>
              </div>
              <span className="po-tag">Example</span>
            </header>
            <p className="po-files">{JORDAN.files.map((f) => <span key={f}><Paperclip aria-hidden="true" />{f}</span>)}</p>
            {step === 0 && (
              <div className="po-act" key="s0">
                <p>Pick something you really worked on: something from work, a side project, a repair or lab work. A photo, a report or a few sentences is enough.</p>
                <p className="po-said">{JORDAN.said}</p>
                <button type="button" onClick={next} className="bw-btn">Torch asks about it <ArrowRight className="size-4" aria-hidden="true" /></button>
              </div>
            )}
            {step === 1 && (
              <div className="po-act" key="s1">
                <p className="po-q"><span className="po-t" aria-hidden="true">T</span><span><span className="sr-only">Torch asks: </span>{JORDAN.talk[0][0]}</span></p>
                <p className="po-said">{JORDAN.talk[0][1]}</p>
                <p className="po-q"><span className="po-t" aria-hidden="true">T</span><span><span className="sr-only">Torch asks: </span>{JORDAN.talk[1][0]}</span></p>
                <p>Three questions about your own decisions, one at a time. You can stop any time.</p>
                <button type="button" onClick={next} className="bw-btn">See the card you keep <ArrowRight className="size-4" aria-hidden="true" /></button>
              </div>
            )}
            {step === 2 && (
              <div className="po-act" key="s2">
                <ul className="po-brief" aria-label="What you explained">
                  {JORDAN.held.map((h) => <li key={h} data-clear><Check aria-hidden="true" /><span>{h}</span></li>)}
                </ul>
                <p>It shows what you explained, in your words. No score, no rank.</p>
                <button type="button" onClick={next} className="bw-btn">Send it to a company <ArrowRight className="size-4" aria-hidden="true" /></button>
              </div>
            )}
            {step === 3 && (
              <div className="po-act" key="s3">
                <p className="po-link"><Link2 aria-hidden="true" />brazework.com/v/8f2k4q</p>
                <p>One link for every company you want to talk to, on a résumé or an application. Turn it off whenever you like.</p>
                <div className="po-end">
                  <Link href="/signup" className="bw-btn">Show Torch what you built <ArrowRight className="size-4" aria-hidden="true" /></Link>
                  <button type="button" onClick={() => setStep(0)} className="po-again"><RotateCcw aria-hidden="true" />Start over</button>
                </div>
              </div>
            )}
          </article>
          <Rail steps={ENG_STEPS} at={step} go={setStep} label="Steps" />
          <p className="po-eg">Example person, work and answers.</p>
        </div>
      </div>
    </section>
  );
}

// /ai: your assistant drafts the result from evidence, you say yes, a person who saw it signs.
const AI_STEPS = ["Ask", "Draft", "Your yes", "Verified"] as const;
const AI = {
  ask: "Draft a result for the analysis I finished.",
  draft: "Cut the nightly report from 3 hours to 40 minutes by batching the reads. Checked against the run logs from the last two weeks.",
  files: ["run-log-week-50.csv", "report-timing.md"],
  signer: "Dana Ruiz",
};

export function AiOpening() {
  const [step, setStep] = useState(0);
  const next = () => setStep((s) => Math.min(3, s + 1));
  return (
    <section id="top" aria-labelledby="ai-h" className="nt po">
      <div className="po-in">
        <div className="po-words">
          <h1 id="ai-h" className="bw-display po-h">Build with your AI. It writes up what you did.</h1>
          <p className="po-lead">Ask in your own words, like &ldquo;draft a result for the analysis I finished&rdquo;. Your assistant can use evidence you give it or tools you connect. Review the draft, save it, and choose who can confirm it.</p>
          <div className="po-doors">
            <a href="#setup" className="bw-btn">Set it up <ArrowRight className="size-4" aria-hidden="true" /></a>
            <Link href="/signup" className="bw-btn bw-btn-quiet">Sign up free</Link>
          </div>
          <p className="po-note">Works with Claude, ChatGPT, Cursor and more. It can write. It can&rsquo;t say it saw you.</p>
        </div>
        <div className="po-stage" aria-label="From your ask to a verified result">
          <Fire say={["Ask for it", "A draft", "Your yes", "Verified"][step]} />
          <article className="po-card" data-step={step}>
            <header className="po-head">
              <div>
                <p className="po-who">Your assistant · in Brazework</p>
                <p className="po-work">A result, drafted from your evidence</p>
              </div>
              <span className="po-tag">Example</span>
            </header>
            <p className="po-files">{AI.files.map((f) => <span key={f}><Paperclip aria-hidden="true" />{f}</span>)}</p>
            {step === 0 && (
              <div className="po-act" key="s0">
                <p className="po-said">{AI.ask}</p>
                <p>Say it in Claude, ChatGPT, Cursor or any assistant you&rsquo;ve connected. It reads the files and tools you already use.</p>
                <button type="button" onClick={next} className="bw-btn">It drafts <ArrowRight className="size-4" aria-hidden="true" /></button>
              </div>
            )}
            {step === 1 && (
              <div className="po-act" key="s1">
                <p className="po-q"><span className="po-t" aria-hidden="true">AI</span><span>{AI.draft}</span></p>
                <p>A draft, with its proof. It waits in Brazework and goes nowhere on its own.</p>
                <button type="button" onClick={next} className="bw-btn">Read it over <ArrowRight className="size-4" aria-hidden="true" /></button>
              </div>
            )}
            {step === 2 && (
              <div className="po-act" key="s2">
                <ul className="po-brief" aria-label="Before anything goes out">
                  <li data-clear><Check aria-hidden="true" /><span>You read the draft and change anything you like</span></li>
                  <li data-clear><Check aria-hidden="true" /><span>You pick who can confirm it</span></li>
                  <li><Circle aria-hidden="true" /><span>Nothing is posted, sent or changed without your yes</span></li>
                </ul>
                <button type="button" onClick={next} className="bw-btn">Yes, ask {AI.signer.split(" ")[0]} to sign <ArrowRight className="size-4" aria-hidden="true" /></button>
              </div>
            )}
            {step === 3 && (
              <div className="po-act" key="s3">
                <p className="po-signed"><Seal size={18} />Signed by Prof. {AI.signer} · Dec 11, 2026</p>
                <p>A person who was there put their name to it. Now it&rsquo;s on your record, wherever you go next.</p>
                <div className="po-end">
                  <a href="#setup" className="bw-btn">Set it up <ArrowRight className="size-4" aria-hidden="true" /></a>
                  <button type="button" onClick={() => setStep(0)} className="po-again"><RotateCcw aria-hidden="true" />Start over</button>
                </div>
              </div>
            )}
          </article>
          <Rail steps={AI_STEPS} at={step} go={setStep} label="Steps" />
          <p className="po-eg">Example ask, draft and signer. Your assistant only does what you say yes to.</p>
        </div>
      </div>
    </section>
  );
}
