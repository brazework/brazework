"use client";
import { ArrowRight, ArrowUpRight, Check, Paperclip, Pause, Play, RotateCcw } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Ember } from "@/components/ember/ember";
import { HAND, KINDS, PHOTO } from "@/components/front-page/example";
import { Pipeline } from "@/components/front-page/pipeline";
import { BOTH, PAIN } from "@/components/front-page/words";
import { Seal } from "@/components/home/braid";
import { cleanBuild, signupHref } from "@/lib/front-door";

// The homepage's opening (Josh, 2026-12-31 night: show what Brazework really is, not only the brief). The pain, one line,
// two doors, and one piece of work growing on the right: it's built with Torch, a signature lands on it, a company asks
// about it, and both sides say yes. Nothing is swapped out: each thing lands on top of the last, which is the point of a
// record. It plays once when it's in view, can be paused, and stops for good when the visitor takes over. What they type
// becomes the work, and goes along to sign-up (?build=, lib/front-door.ts); the form works without JavaScript. Every
// name and answer is an example and the page says so (example.ts).
const LAST = 3, BEAT = [1900, 2800, 3200];
const NEXT = ["Ask someone who saw it to sign", "Let a company ask about it", "Say yes to talking"] as const;

export function Opening() {
  const [typed, setTyped] = useState("");
  const [name, setName] = useState("");
  const [kind, setKind] = useState(0);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const stage = useRef<HTMLDivElement>(null), began = useRef(false);
  const eg = KINDS[kind], built = cleanBuild(typed) || eg.work, signer = name.trim() || eg.signer, own = Boolean(cleanBuild(typed));

  // It starts itself once, when it's on screen. With reduced motion it's simply all there.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || began.current) return;
      began.current = true;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) setStep(LAST); else setPlaying(true);
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => { setStep(step + 1); if (step + 1 >= LAST) setPlaying(false); }, BEAT[step]);
    return () => clearTimeout(t);
  }, [playing, step]);
  const take = (to?: number) => { began.current = true; setPlaying(false); if (to !== undefined) setStep(to); };
  const has = (n: number) => step >= n || undefined;

  return (
    <section id="top" aria-labelledby="top-h" className="op">
      <div className="op-in">
        <div className="op-words">
          <h1 id="top-h" className="film-h ff-h1 op-h">{PAIN}</h1>
          <p className="film-p op-both">{BOTH}</p>
          <form action="/signup" onSubmit={(e) => { e.preventDefault(); location.assign(signupHref("", cleanBuild(typed))); }} className="ff-form">
            <label htmlFor="hero-build" className="sr-only">What did you build?</label>
            <div className="bw-ask">
              <input id="hero-build" name="build" value={typed} maxLength={300} autoComplete="off" enterKeyHint="go" placeholder="What did you build?"
                onChange={(e) => { setTyped(e.target.value); take(0); }}
                className="min-w-0 flex-1 bg-transparent px-5 text-[16px] outline-none placeholder:text-[var(--bw-faint)]" />
              <button type="submit" className="bw-btn shrink-0">Start your record</button>
            </div>
            <p className="ff-note" aria-live="polite">{own ? "That’s your first piece. Now watch it grow." : "Free to start. No account needed to sign."}</p>
          </form>
          <p className="op-doors"><a href="#builders">For builders <ArrowRight aria-hidden="true" /></a><a href="#hiring">For companies <ArrowRight aria-hidden="true" /></a></p>
        </div>

        <div id="record" ref={stage} className="op-stage" data-step={step} role="group" aria-label="One piece of work, growing">
          <article className="op-card">
            <div className="op-shot">
              {eg.id === "hand" ? <>
                <Image src={HAND.src} alt={HAND.alt} fill priority sizes="(min-width: 60rem) 34rem, 100vw" />
                <a href={PHOTO.href} target="_blank" rel="noreferrer" className="op-credit">{PHOTO.by}<ArrowUpRight aria-hidden="true" /></a>
              </> : <Pipeline />}
              <p className="op-kinds" role="group" aria-label="Show an example in">{KINDS.map((k, i) => <button key={k.id} type="button" aria-pressed={i === kind} onClick={() => { setKind(i); setTyped(""); setName(""); began.current = true; setStep(0); setPlaying(!matchMedia("(prefers-reduced-motion: reduce)").matches); }}>{k.label}</button>)}</p>
            </div>
            <div className="op-body">
              <p className="op-by"><Ember size={22} mood={playing ? "thinking" : "idle"} />You built it. Torch wrote it up.</p>
              <p className="op-work" key={own ? "own" : "eg"}>{built}</p>
              <p className="op-files">{own ? <span><Paperclip aria-hidden="true" />Next you’d add a photo, a file or a link</span> : eg.files.map((f) => <span key={f}><Paperclip aria-hidden="true" />{f}</span>)}</p>
            </div>
          </article>

          <ol className="op-grow" aria-label="What landed on it" aria-live="polite">
            <li className="op-land op-sig" data-on={has(1)} aria-hidden={!has(1)} inert={!has(1)}>
              <div className="op-pen"><span aria-hidden="true">x</span><b className="bw-script">{signer}</b></div>
              <p><b><Seal size={16} />Signed</b> by {signer}, who {own ? "saw it" : eg.saw}</p>
              <label htmlFor="hero-name" className="sr-only">Type a name to sign it</label>
              <input id="hero-name" value={name} maxLength={24} autoComplete="off" onFocus={() => take()} onChange={(e) => setName(e.target.value)} placeholder="Try it: type a name" className="op-name" />
            </li>
            <li className="op-land op-co" data-on={has(2)} aria-hidden={!has(2)} inert={!has(2)}>
              <i className="op-logo" aria-hidden="true">H</i>
              <p><b>Hartwell Labs asked about it</b>“{own ? "What was the hardest part to get right?" : eg.asked}”</p>
            </li>
            <li className="op-land op-yes" data-on={has(3)} aria-hidden={!has(3)} inert={!has(3)}>
              <span className="op-pair" aria-hidden="true"><i>You</i><i className="op-logo">H</i></span>
              <p><b><Check aria-hidden="true" />You both said yes</b>Torch introduced you, and one chat is open.</p>
            </li>
          </ol>

          <div className="op-run">
            {step < LAST
              ? <button type="button" onClick={() => take(step + 1)} className="bw-btn">{NEXT[step]} <ArrowRight className="size-4" aria-hidden="true" /></button>
              : <Link href={signupHref("", cleanBuild(typed))} className="bw-btn">Start yours <ArrowRight className="size-4" aria-hidden="true" /></Link>}
            {step > 0 && !playing && <button type="button" onClick={() => { take(0); setName(""); }} className="op-again"><RotateCcw aria-hidden="true" />Start over</button>}
            {step < LAST && (playing ? <button type="button" onClick={() => take()} className="op-again"><Pause aria-hidden="true" />Pause</button>
              : <button type="button" onClick={() => { began.current = true; setPlaying(true); }} className="op-again"><Play aria-hidden="true" />Play</button>)}
          </div>
          <p className="op-eg">Example work, people and answers. {eg.id === "hand" && <>The photo is somebody’s real build, cropped, under <a href={PHOTO.licence} target="_blank" rel="noreferrer">CC BY-SA 4.0</a>. They aren’t a member.</>}</p>
        </div>
      </div>
    </section>
  );
}
