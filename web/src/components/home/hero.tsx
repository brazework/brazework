"use client";
import { ArrowRight, Link2, Paperclip } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cleanBuild, signupHref } from "@/lib/front-door";
import { SceneCount, ScrollTrack, useScrollScene } from "./scene-stack";
import { Seal, Signature } from "./braid";

// The hero (redesign 2026-12, under the forge since BRA-96): Brazework's own line, said once, calmly,
// and the box to start. In the forge band, with the deck of signed work rising out of it: a flight computer,
// a sponsored gripper, a battery result, a hackathon win, an internship rig, a concrete canoe. One
// card at a time comes to the front and its signer's name writes itself in. Built for people who
// build (engineering-led, for the first schools), but it never turns anyone away. What the visitor
// types goes to sign-up as their first piece (?build=, lib/front-door.ts); without JavaScript the
// form still gets there.
// Sparks off the band: left %, drift px, seconds to rise, delay (as components/app/page-hero.tsx).
const SPARKS = [[7, 12, 6.2, 0.4], [18, -10, 7, 2.4], [31, 14, 5.8, 1.1], [44, -14, 6.6, 3.6], [58, 10, 6, 0.9], [71, -12, 7.2, 2.2], [83, 9, 6.4, 4.1], [94, -8, 5.9, 1.7]];

export function Hero() {
  const [typed, setTyped] = useState("");
  return (
    <section id="top" aria-labelledby="top-h" className="bw-hero relative isolate">
      <div className="bw-hero-glow" aria-hidden="true" />
      {/* The forge (BRA-96): the same dark band, heat, sparks and weld seam as the log-in page and the
          top of every page in the app (globals.css .forge-band). Dark in both themes; the bar turns
          light over it (data-tone="ink"). The deck of signed work rises out of it across the seam. */}
      <div data-tone="ink" className="bw-forge forge-band relative isolate mx-2 mt-2 overflow-hidden rounded-[1.75rem] sm:mx-3 sm:mt-3 sm:rounded-[2.25rem]">
      <div aria-hidden="true" className="forge-heat" />
      {SPARKS.map(([x, dx, d, delay], i) => (
        <span key={i} aria-hidden="true" className="forge-spark" style={{ left: `${x}%`, "--dx": `${dx}px`, animationDuration: `${d}s`, animationDelay: `${delay}s` } as React.CSSProperties} />
      ))}
      <div className="relative mx-auto flex w-full max-w-5xl flex-col items-center px-5 pt-[calc(6.5rem+env(safe-area-inset-top))] pb-36 text-center sm:px-6 md:pt-[calc(8.5rem+env(safe-area-inset-top))] md:pb-48">
        <p className="bw-rise text-[14px] font-medium text-[#f3c9a8]">A portfolio of work people can verify</p>
        <h1 id="top-h" className="bw-display bw-rise mt-4 text-[clamp(3rem,7.4vw,6.25rem)] text-[#fff8f1]">Build it. Prove it.<br />Own it.</h1>
        <p className="bw-rise mt-5 max-w-[36rem] text-[clamp(1.05rem,1.5vw,1.2rem)] leading-relaxed text-[#e8c3a6]" style={{ "--i": 1 } as React.CSSProperties}>
          Save what you built and the evidence behind it. Ask a professor, teammate or manager who saw the work to sign by email. Keep a record you can share when you&apos;re ready.
        </p>
        <form action="/signup" onSubmit={(e) => { e.preventDefault(); location.assign(signupHref("", cleanBuild(typed))); }} className="bw-rise mt-7 w-full sm:mt-9 max-w-[32rem]" style={{ "--i": 2 } as React.CSSProperties}>
          <label htmlFor="hero-build" className="sr-only">What did you build?</label>
          <div className="bw-ask">
            <input id="hero-build" name="build" value={typed} maxLength={300} autoComplete="off" enterKeyHint="go" onChange={(e) => setTyped(e.target.value)}
              placeholder="What did you build?" className="min-w-0 flex-1 bg-transparent px-5 text-[16px] outline-none placeholder:text-[var(--bw-faint)]" />
            <button type="submit" className="bw-btn shrink-0">Start your record</button>
          </div>
          <p className="mt-4 text-[13.5px] text-[#e8c3a6]/80">Free to start. The person signing can do it straight from their email.</p>
        </form>
        <Link href="/companies" className="bw-rise bw-hiring mt-7" style={{ "--i": 3 } as React.CSSProperties}><strong className="font-medium">Hiring?</strong> Know what to ask every candidate <ArrowRight className="size-4" aria-hidden="true" /></Link>
      </div>
      </div>
      <ScrollTrack><Deck /></ScrollTrack>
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
// Scroll brings each signed example to the front. The tabs also select an example directly.
function Deck() {
  const { ref, step: now, go } = useScrollScene<HTMLDivElement>(PIECES.length, { belowNav: true });
  const n = PIECES.length;

  return (
    <div ref={ref} className="bw-showcase relative mx-auto w-full max-w-[44rem] px-5 sm:px-6" data-step={now}>
      <figure className="relative">
        <div className="bw-deck" aria-live="polite">
          {PIECES.map((p, k) => {
            const front = k === now;
            return (
              <article key={p.tab} className="bw-sheet bw-deck-card" data-pos={front ? 0 : "gone"} aria-hidden={!front} inert={!front}>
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
          <button key={p.tab} type="button" role="tab" aria-selected={k === now} onClick={() => go(k)} className="bw-deck-tab">
            <span>{p.tab}</span>
            <span aria-hidden="true" className="bw-deck-bar"><span key={k === now ? now : undefined} /></span>
          </button>
        ))}
      </div>
      <p className="mt-4 text-center text-[12px] text-[var(--bw-faint)]">Example work and people</p>
      <SceneCount step={now} total={n} go={go} names={PIECES.map((p) => p.tab)} />
    </div>
  );
}
