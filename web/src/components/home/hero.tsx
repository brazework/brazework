"use client";
import { Link2, Paperclip } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cleanBuild, signupHref } from "@/lib/front-door";
import { cn } from "@/lib/forge";
import { DESKTOP_MOTION, useMedia } from "./use-pin";
import { Seal, Signature } from "./braid";

// The hero (redesign 2026-12): Brazework's own line, said once, calmly, and the box to start. On
// paper, with diffused copper light and a deck of signed work below: a flight computer,
// a sponsored gripper, a battery result, a hackathon win, an internship rig, a concrete canoe. One
// card at a time comes to the front and its signer's name writes itself in. Built for people who
// build (engineering-led, for the first schools), but it never turns anyone away. What the visitor
// types goes to sign-up as their first piece (?build=, lib/front-door.ts); without JavaScript the
// form still gets there.
export function Hero() {
  const [typed, setTyped] = useState("");
  return (
    <section id="top" aria-labelledby="top-h" className="bw-hero relative isolate">
      <div className="bw-hero-glow" aria-hidden="true" />
      <div className="relative mx-auto flex w-full max-w-5xl flex-col items-center px-5 pt-[calc(7rem+env(safe-area-inset-top))] text-center sm:px-6 md:pt-[calc(9rem+env(safe-area-inset-top))]">
        <h1 id="top-h" className="bw-display bw-rise text-[clamp(3rem,7.4vw,6.25rem)]">Build it. Prove it.<br />Own it.</h1>
        <p className="bw-rise mt-5 max-w-[36rem] text-[clamp(1.05rem,1.5vw,1.2rem)] leading-relaxed text-[var(--bw-muted)]" style={{ "--i": 1 } as React.CSSProperties}>
          Log what you build, and the professor, sponsor or manager who saw it signs it with their name. A record of your real work, and it&apos;s yours for good.
        </p>
        <form action="/signup" onSubmit={(e) => { e.preventDefault(); location.assign(signupHref("", cleanBuild(typed))); }} className="bw-rise mt-7 w-full sm:mt-9 max-w-[32rem]" style={{ "--i": 2 } as React.CSSProperties}>
          <label htmlFor="hero-build" className="sr-only">What did you build?</label>
          <div className="bw-ask">
            <input id="hero-build" name="build" value={typed} maxLength={300} autoComplete="off" enterKeyHint="go" onChange={(e) => setTyped(e.target.value)}
              placeholder="What did you build?" className="min-w-0 flex-1 bg-transparent px-5 text-[16px] outline-none placeholder:text-[var(--bw-faint)]" />
            <button type="submit" className="bw-btn shrink-0">Start your record</button>
          </div>
          <p className="mt-4 text-[13.5px] text-[var(--bw-faint)]">Free for students and professionals. The person who signs never needs an account.</p>
        </form>
      </div>
      <Deck />
    </section>
  );
}

// Things worth signing. Every piece, name and place is an example, and the page says so.
type Piece = { tab: string; where: string; work: string; proof: [string, string]; signer: string; role: string; date: string; notes: [string, string] };
const PIECES: Piece[] = [
  { tab: "Rocketry", where: "Rocketry Club, Spring 2026", work: "The flight computer fired both parachutes on all four test flights",
    proof: ["flight-log-04.csv", "deploy-video.mp4"], signer: "A. Novak", role: "Club president", date: "May 9, 2026", notes: ["Added to LinkedIn", "Viewed by 3 employers"] },
  { tab: "Senior design", where: "Senior design, sponsored by Brightline Robotics", work: "A soft gripper that sorted 1,200 parts an hour for a week without a drop",
    proof: ["sort-trial-1200.mp4", "gripper-v3.step"], signer: "L. Moreau", role: "Sponsor engineer", date: "Dec 2, 2026", notes: ["Signed by email, no account", "Shared with 2 recruiters"] },
  { tab: "Research", where: "Battery Lab, undergraduate research", work: "Found the electrolyte mix that kept 92% of its capacity after 500 cycles",
    proof: ["cycle-data.csv", "poster-2026.pdf"], signer: "Dr. Priya Nair", role: "Principal investigator", date: "Apr 18, 2026", notes: ["In a grad school application", "Linked from a résumé"] },
  { tab: "Hackathon", where: "Spring Hackathon, 36 hours", work: "First place: a wildfire sensor mesh that runs on a solar cell the size of a stamp",
    proof: ["github.com/ember-mesh", "demo-day.mp4"], signer: "K. Alvarez", role: "Head judge", date: "Mar 3, 2026", notes: ["Added to LinkedIn", "Viewed by 5 employers"] },
  { tab: "Internship", where: "Northwind Aero, summer internship", work: "A vision rig that cut wing-panel inspection from 40 minutes to 6",
    proof: ["inspection-trial.csv", "rig-design.pdf"], signer: "R. Okoro", role: "Staff engineer", date: "Aug 22, 2026", notes: ["Return offer", "Added to LinkedIn"] },
  { tab: "Competition", where: "Concrete Canoe team, regional finals", work: "Poured a 180 lb concrete canoe that floated, raced and placed second",
    proof: ["mix-design.xlsx", "race-day.mp4"], signer: "M. Diaz", role: "Faculty advisor", date: "Apr 26, 2026", notes: ["On the department showcase", "Viewed by 4 employers"] },
];
const HOLD = 5200;

// The deck: the front card is the one being read; the next two wait behind it. Every few seconds
// the front card drops away and the next one rises, its signature writing in. It waits while the
// visitor points at it or it's off screen, and doesn't turn by itself with reduced motion. The tabs
// under it pick a card; the active tab fills as its time runs. Every card shares one grid cell, so
// the deck is as tall as its tallest card and none is ever cut off.
function Deck() {
  const autoplay = useMedia(DESKTOP_MOTION);
  const [now, setNow] = useState(0);
  const [held, setHeld] = useState(false);
  const [seen, setSeen] = useState(true);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const running = autoplay && !held && seen;
  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => setNow((k) => (k + 1) % PIECES.length), HOLD);
    return () => clearTimeout(t);
  }, [running, now]);
  const n = PIECES.length;

  return (
    <div ref={ref} className="bw-showcase relative mx-auto mt-10 w-full max-w-[44rem] px-5 sm:px-6 md:mt-20"
      onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <figure className="bw-rise relative" style={{ "--i": 3 } as React.CSSProperties}>
        <div className="bw-deck" aria-live="polite">
          {PIECES.map((p, k) => {
            const pos = (k - now + n) % n;
            const front = pos === 0;
            return (
              <article key={p.tab} className="bw-sheet bw-deck-card" data-pos={pos < 3 ? pos : "gone"} aria-hidden={!front} inert={!front}>
                <p className="flex items-center justify-between gap-3 text-[13px] text-[var(--bw-muted)]">
                  <span className="min-w-0">{p.where}</span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[var(--accent-bw)]"><Seal size={16} />Signed</span>
                </p>
                <p className="mt-3 text-left text-[clamp(1.25rem,2.6vw,1.75rem)] leading-[1.18] font-[420] tracking-[-0.025em] text-balance">{p.work}</p>
                <ul aria-label="Proof" className="mt-5 flex flex-wrap gap-2">
                  {/* A file has an extension; anything else is a link (a repo). Only picks the icon. */}
                  {p.proof.map((f) => <li key={f} className="bw-file">{/\.[a-z0-9]{2,5}$/i.test(f) ? <Paperclip className="size-3.5" aria-hidden="true" /> : <Link2 className="size-3.5" aria-hidden="true" />}{f}</li>)}
                </ul>
                {/* The front card's signature writes itself in each time it comes round. */}
                <Signature key={front ? `on-${now}` : "off"} name={p.signer} role={p.role} date={p.date} write={front} className="mt-7 text-left" />
              </article>
            );
          })}
        </div>
        <p aria-hidden="true" key={`a-${now}`} className="bw-float bw-float-a"><Link2 className="size-4" />{PIECES[now].notes[0]}</p>
        <p aria-hidden="true" key={`b-${now}`} className="bw-float bw-float-b"><Seal size={16} className="text-[var(--accent-bw)]" />{PIECES[now].notes[1]}</p>
        <figcaption className="sr-only">Examples of signed work. Every piece, person and place is an example.</figcaption>
      </figure>
      <div role="tablist" aria-label="Signed work" className="bw-deck-tabs mt-7">
        {PIECES.map((p, k) => (
          <button key={p.tab} type="button" role="tab" aria-selected={k === now} onClick={() => setNow(k)} className={cn("bw-deck-tab", k === now && running && "is-running")}
            style={{ "--hold": `${HOLD}ms` } as React.CSSProperties}>
            <span>{p.tab}</span>
            <span aria-hidden="true" className="bw-deck-bar"><span key={k === now ? now : undefined} /></span>
          </button>
        ))}
      </div>
      <p className="mt-4 text-center text-[12px] text-[var(--bw-faint)]">Example work and people</p>
    </div>
  );
}
