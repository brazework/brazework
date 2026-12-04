"use client";
import { BadgeCheck, FolderGit2, GraduationCap, House, Link2, Paperclip, ScrollText, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cleanBuild, signupHref } from "@/lib/front-door";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/forge";
import { Seal, Signature } from "./braid";

// The hero (redesign 2026-12): Brazework's own line, said once, calmly, and the box to start. On
// paper, behind frosted glass that shows the product itself (Frost, BRA-83), warmed from below by a copper glow, with a deck of signed work under it: a flight computer,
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
      {/* Soft lights of brazing heat behind the glass: copper, amber, a cool steel. */}
      <div className="bw-orbs" aria-hidden="true"><span /><span /><span /><span /></div>
      <Frost />
      <div className="relative mx-auto flex w-full max-w-5xl flex-col items-center px-5 pt-36 text-center sm:px-6 md:pt-44">
        {/* Phones: no product panes. The headline sits on one sheet of frosted glass over the lights. */}
        <div className="bw-glass" aria-hidden="true" />
        <h1 id="top-h" className="bw-display bw-rise text-[clamp(3rem,7.4vw,6.25rem)]">Build it. Prove it.<br />Own it.</h1>
        <p className="bw-rise mt-7 max-w-[36rem] text-[clamp(1.05rem,1.5vw,1.2rem)] leading-relaxed text-[var(--bw-muted)]" style={{ "--i": 1 } as React.CSSProperties}>
          Log what you build, and the professor, sponsor or manager who saw it signs it with their name. A record of your real work, and it&apos;s yours for good.
        </p>
        <form action="/signup" onSubmit={(e) => { e.preventDefault(); location.assign(signupHref("", cleanBuild(typed))); }} className="bw-rise mt-10 w-full max-w-[32rem]" style={{ "--i": 2 } as React.CSSProperties}>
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
  const still = useReducedMotion();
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
  const running = !still && !held && seen;
  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => setNow((k) => (k + 1) % PIECES.length), HOLD);
    return () => clearTimeout(t);
  }, [running, now]);
  const n = PIECES.length;

  return (
    <div ref={ref} className="bw-showcase relative mx-auto mt-16 w-full max-w-[44rem] px-5 sm:px-6 md:mt-20"
      onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <figure className="bw-rise relative" style={{ "--i": 3 } as React.CSSProperties}>
        <div className="bw-deck" aria-live="polite">
          {PIECES.map((p, k) => {
            const pos = (k - now + n) % n;
            const front = pos === 0;
            return (
              <article key={p.tab} className="bw-sheet bw-deck-card" data-pos={pos < 3 ? pos : "gone"} aria-hidden={!front} inert={!front}>
                <p className="flex items-center justify-between gap-3 text-[13px] text-[var(--bw-muted)]">
                  <span className="truncate">{p.where}</span>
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

// Behind the headline, the product itself under frosted glass (BRA-83): the sidebar, Home's balance
// card, a signed result and the moment someone signs, drawn with the app's own tokens so they follow
// the theme. Nearer panes are sharper, farther ones softer, and they drift a little as the page
// scrolls on a scroll timeline (home.css), which the browser runs on the compositor. Decoration only:
// hidden from assistive tech, and every name and number is an example.
function Frost() {
  return (
    <div aria-hidden="true" className="bw-frost">
      <div className="fp fp-side fp-far">
        <p className="flex items-center gap-2 px-2 pb-3 text-[13px] font-semibold tracking-[-0.01em]"><span className="fp-mark" />Brazework</p>
        {[[House, "Home"], [GraduationCap, "School"], [FolderGit2, "Projects"], [Users, "Clubs"], [ScrollText, "Record"]].map(([I, t], k) => {
          const Icon = I as typeof House;
          return <p key={t as string} className={cn("fp-row", k === 0 && "is-on")}><Icon className="size-3.5" />{t as string}</p>;
        })}
      </div>
      <div className="fp fp-balance">
        <p className="text-[11.5px] text-[var(--bw-muted)]">Signed results on your record</p>
        <p className="mt-1 text-[2.6rem] leading-none font-[300] tracking-[-0.05em]">12</p>
        <p className="mt-1 text-[11px] text-[var(--accent-bw)]">+3 this term</p>
        <svg viewBox="0 0 200 52" className="mt-3 h-12 w-full" preserveAspectRatio="none">
          <defs><linearGradient id="fp-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--accent-bw)" stopOpacity="0.22" /><stop offset="1" stopColor="var(--accent-bw)" stopOpacity="0" /></linearGradient></defs>
          <path d="M0 46 L18 44 L36 44 L54 38 L72 38 L90 33 L108 30 L126 30 L144 22 L162 18 L180 12 L200 8 L200 52 L0 52 Z" fill="url(#fp-fill)" />
          <path d="M0 46 L18 44 L36 44 L54 38 L72 38 L90 33 L108 30 L126 30 L144 22 L162 18 L180 12 L200 8" fill="none" stroke="var(--accent-bw)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
        </svg>
        <p className="mt-3 flex gap-1.5"><span className="fp-pill is-ink">Log work</span><span className="fp-pill">Ask to sign</span></p>
      </div>
      <div className="fp fp-piece fp-far">
        <p className="flex items-center justify-between text-[10.5px] text-[var(--bw-muted)]"><span>Battery Lab</span><span className="inline-flex items-center gap-1 text-[var(--accent-bw)]"><Seal size={12} />Signed</span></p>
        <p className="mt-1.5 text-[13.5px] leading-snug font-medium tracking-[-0.01em]">Kept 92% of capacity after 500 cycles</p>
        <p className="bw-script mt-2.5 text-[1.35rem] text-[var(--pen)]">Priya Nair</p>
      </div>
      <div className="fp fp-note">
        <span className="fp-face">LM</span>
        <span className="min-w-0"><span className="block truncate text-[12.5px] font-medium">L. Moreau signed your result</span><span className="block text-[11px] text-[var(--bw-muted)]">Soft gripper trial · just now</span></span>
        <BadgeCheck className="size-4 shrink-0 text-[var(--accent-bw)]" />
      </div>
    </div>
  );
}
