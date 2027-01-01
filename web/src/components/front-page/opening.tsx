"use client";
import { ArrowRight, ArrowUpRight, Link2, Mail, Paperclip, RotateCcw } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BOTH, PAIN } from "@/components/front-page/words";
import { Seal } from "@/components/home/braid";
import { cleanBuild, signupHref } from "@/lib/front-door";

// The homepage's opening (Josh, 2026-12-31 night: no robot arm, cleaner, something to touch). The pain, one line for
// both sides, the two doors, and the product itself on the right: a record that goes through the whole loop with the
// visitor's own words. They type what they built and watch it become a piece of work; press, and someone who saw it
// signs; press again, and Torch asks about it; press once more, and it's one link to send. Every name and answer is an
// example and the page says so. What's typed goes along to sign-up (?build=, lib/front-door.ts); the form works without
// JavaScript. The picture is real open work from the web, credited; its makers aren't members and nothing here is signed.
const WORK = "Made a steel gear for our rover’s drive after the plastic one stripped";
const SIGNER = "Dana Ruiz";
const ROVER = { href: "https://github.com/nasa-jpl/open-source-rover", by: "NASA JPL Open Source Rover" };
const STEPS = ["Build", "Sign", "Ask", "Send"] as const;
const ASKS = {
  torch: "What stripped the plastic gear first, the load or the fit?",
  answer: "The fit. The bore was a hair wide, so it rocked under load and chewed the teeth.",
  next: ["Why steel, and not a stronger plastic?", "How long did it run on the new gear?"],
};

export function Opening() {
  const [typed, setTyped] = useState("");
  const [name, setName] = useState("");
  const [step, setStep] = useState(0);
  const [inked, setInked] = useState(false);
  const built = cleanBuild(typed) || WORK, signer = name.trim() || SIGNER;
  const own = Boolean(cleanBuild(typed));
  // The signature draws itself a beat after the sign step opens.
  useEffect(() => { if (step !== 1) return; const t = setTimeout(() => setInked(true), 250); return () => clearTimeout(t); }, [step]);
  const go = (to: number) => { setInked(false); setStep(to); };
  const next = () => go(Math.min(3, step + 1));

  return (
    <section id="top" aria-labelledby="top-h" className="op">
      <div className="op-in">
        <div className="op-words">
          <h1 id="top-h" className="film-h ff-h1 op-h">{PAIN}</h1>
          <p className="film-p op-both">{BOTH}</p>
          <div className="ff-doors">
            <a href="#record" className="bw-btn">Get asked about what you built</a>
            <Link href="/companies" className="bw-btn bw-btn-quiet">Know what to ask <ArrowRight className="size-4" aria-hidden="true" /></Link>
          </div>
          <form action="/signup" onSubmit={(e) => { e.preventDefault(); location.assign(signupHref("", cleanBuild(typed))); }} className="ff-form">
            <label htmlFor="hero-build" className="sr-only">What did you build?</label>
            <div className="bw-ask">
              <input id="hero-build" name="build" value={typed} maxLength={300} autoComplete="off" enterKeyHint="go" placeholder="What did you build?"
                onChange={(e) => { setTyped(e.target.value); if (step > 0) go(0); }}
                className="min-w-0 flex-1 bg-transparent px-5 text-[16px] outline-none placeholder:text-[var(--bw-faint)]" />
              <button type="submit" className="bw-btn shrink-0">Start your record</button>
            </div>
            <p className="ff-note" aria-live="polite">{own ? "That’s your first piece. Watch it go through on the right." : "Free to start. No account needed to sign."}</p>
          </form>
        </div>

        <div id="record" className="op-stage" aria-label="How it works, with your own words">
          <ol className="op-steps" aria-label="Steps">
            {STEPS.map((s, i) => <li key={s} data-on={i <= step || undefined} data-now={i === step || undefined}><button type="button" onClick={() => go(i)} aria-current={i === step ? "step" : undefined}>{s}</button></li>)}
          </ol>
          <article className="op-card" data-step={step}>
            <div className="op-shot">
              <Image src="/open/rover-1.jpg" alt="A small steel gear with a worn hub on a cutting mat, next to a caliper" fill priority sizes="(min-width: 60rem) 34rem, 100vw" />
              <a href={ROVER.href} target="_blank" rel="noreferrer" className="op-credit">Open project, from the web · {ROVER.by}<ArrowUpRight aria-hidden="true" /></a>
              {step >= 1 && <span className="op-stamp" data-on={inked || undefined}><Seal size={18} />Signed</span>}
            </div>
            <div className="op-body">
              <p className="op-work" key={own ? "own" : "eg"}>{built}</p>
              <p className="op-files">{own ? <span><Paperclip aria-hidden="true" />Next you’d add a photo, a file or a link</span> : <><span><Paperclip aria-hidden="true" />gear-v2.step</span><span><Paperclip aria-hidden="true" />run-log-dec-9.csv</span></>}</p>

              {step === 0 && (
                <div className="op-act">
                  <p>This is your record: what you did, with the files that show it.</p>
                  <button type="button" onClick={next} className="bw-btn">Ask someone who saw it to sign <ArrowRight className="size-4" aria-hidden="true" /></button>
                </div>
              )}
              {step === 1 && (
                <div className="op-act">
                  <p className="op-mail"><Mail aria-hidden="true" />An email goes to the person who saw it. They read it and sign their own name. No account.</p>
                  <div className="op-pen" data-on={inked || undefined} aria-hidden="true"><span>x</span><b className="bw-script">{signer}</b><i /></div>
                  <label htmlFor="hero-name" className="sr-only">Type a name to sign it</label>
                  <input id="hero-name" value={name} maxLength={24} autoComplete="off" onChange={(e) => setName(e.target.value)} placeholder="Type a name to sign it" className="op-name" />
                  <p className="op-by">Prof. {signer} · Robotics professor · Dec 11, 2026</p>
                  <button type="button" onClick={next} className="bw-btn">Now a company asks about it <ArrowRight className="size-4" aria-hidden="true" /></button>
                </div>
              )}
              {step === 2 && (
                <div className="op-act">
                  <p className="op-q"><span className="bw-torch-mark" aria-hidden="true">T</span><span><span className="sr-only">Torch asks: </span>{ASKS.torch}</span></p>
                  <p className="bw-said">{ASKS.answer}</p>
                  <p className="op-next"><b>Two questions for your engineer</b>{ASKS.next.map((q) => <span key={q}>{q}</span>)}</p>
                  <button type="button" onClick={next} className="bw-btn">Send it <ArrowRight className="size-4" aria-hidden="true" /></button>
                </div>
              )}
              {step === 3 && (
                <div className="op-act">
                  <p className="op-link"><Link2 aria-hidden="true" />brazework.com/v/8f2k4q</p>
                  <p>One link. Anyone can open it, see the work and who signed, with no account. Put it on LinkedIn, your résumé or an application.</p>
                  <div className="op-end">
                    <Link href={signupHref("", cleanBuild(typed))} className="bw-btn">Start your record <ArrowRight className="size-4" aria-hidden="true" /></Link>
                    <button type="button" onClick={() => { go(0); setName(""); }} className="op-again"><RotateCcw aria-hidden="true" />Start over</button>
                  </div>
                </div>
              )}
            </div>
          </article>
          <p className="op-eg">Example work, people and answers. The photo is real open work, credited; its makers aren’t members.</p>
        </div>
      </div>
    </section>
  );
}
