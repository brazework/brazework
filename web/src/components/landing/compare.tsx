"use client";
import { Check, Minus } from "lucide-react";
import { Seal } from "@/components/app/verified-seal";
import { cn } from "@/lib/forge";
import { H2 } from "./sections";
import { useScrollRun } from "./use-scroll-run";

// Under the hero: a résumé, LinkedIn on its own, and LinkedIn with Brazework (BRA-10: we work with
// LinkedIn, never against it). LinkedIn is where people look; Brazework is the proof they find when
// they click, in the right section of the profile, linked back to who verified it. Not a learning platform
// (founders, 2026-11-29, BRA-8): it sits beside the school's LMS and never competes with it.
// `pilot` marks what's being built with pilot schools, so the page never sells what isn't there.

type Cell = { text: string; pilot?: boolean };
const ROWS = ["Built for", "Class and club projects", "Projects and teams", "Who confirms it", "Company sponsors", "After the semester"];
const COLS: { id: string; name: string; cells: Cell[] }[] = [
  { id: "resume", name: "A résumé", cells: [{ text: "One page, sent once" }, { text: "A bullet point" }, { text: "Your part, in your words" }, { text: "Nobody, until the interview" }, { text: "A logo, if that" }, { text: "Out of date by spring" }] },
  { id: "linkedin", name: "LinkedIn on its own", cells: [{ text: "Being found" }, { text: "A line under Projects" }, { text: "Your part, in your words" }, { text: "Whoever endorses it" }, { text: "A logo, if that" }, { text: "Up to date, but self-reported" }] },
  { id: "brazework", name: "LinkedIn with Brazework", cells: [{ text: "Being found, with proof one click away" }, { text: "A verified credential, with the files that prove it" }, { text: "Teams with each member's part" }, { text: "The professor, club or sponsor who saw it" }, { text: "Sponsors sign off results by email and meet the team" }, { text: "Verified work on your LinkedIn for good" }] },
];
// On a phone the other two columns keep three rows (what it's for, who confirms it, after); Brazework keeps all six.
const GRID = "md:grid md:grid-rows-[3rem_repeat(6,minmax(3rem,auto))]";

// On a laptop it pins and plays (premium pass, 2026-11-27; use-scroll-run.ts): row by row, the
// the résumé and LinkedIn on its own step back and Brazework comes forward (globals.css .cmp-*). On a
// phone with scroll timelines (2026-12-01) it locks as a deck: the résumé, then LinkedIn slides over
// it, then Brazework, its rows ticking in (globals.css "Phone scenes"). Elsewhere, the table.
export function Compare() {
  const { run, pinned, at } = useScrollRun(ROWS.length);
  const state = (i: number) => (i < at ? "done" : i === at ? "now" : "ahead");
  return (
    <section id="compare" ref={run} aria-labelledby="compare-h" data-pinned={pinned || undefined} className="story-run cmp-run scene-phone scene-cmp scroll-mt-20">
      <div className="story-pin scene-pin py-16 md:py-24">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
        <h2 id="compare-h" className={cn(H2, "scene-arrive max-w-[24ch]")}>The proof behind your LinkedIn.</h2>
        <p className="mt-4 max-w-[42rem] text-lg leading-relaxed text-muted">LinkedIn is where people look. Brazework is what they find when they click: the work, who saw it and each teammate&apos;s part, in the right place on your profile.</p>
        <div className="cmp-stage deck mt-8 grid grid-cols-1 gap-3 md:mt-10 md:grid-cols-[8.5rem_repeat(3,minmax(0,1fr))] md:gap-3">
          <div aria-hidden="true" className={cn("hidden", GRID)}>
            <span />
            {ROWS.map((r, i) => <span key={r} data-state={state(i)} className="cmp-label flex items-center gap-2 border-t border-transparent px-1 text-[12px] text-faint"><span className="cmp-dot size-1.5 shrink-0 rounded-full bg-line-strong" />{r}</span>)}
          </div>
          {COLS.map((c, ci) => {
            const us = c.id === "brazework";
            return (
              <div key={c.id} data-side={us ? "us" : "other"} style={{ "--i": ci } as React.CSSProperties} className={cn("cmp-col deck-card rounded-2xl border", GRID, us ? "border-brand/40 bg-surface ring-1 ring-brand/30" : "border-line bg-surface/60")}>
                <h3 className="flex items-center gap-2 px-4 pt-4 pb-1 text-[15px] font-semibold tracking-tight md:py-0">{us && <Seal size={18} />}{c.name}</h3>
                <dl className="contents">
                  {c.cells.map((x, i) => (
                    <div key={ROWS[i]} data-state={state(i)} style={{ "--r": i } as React.CSSProperties} className={cn("cmp-cell flex items-start gap-2.5 px-4 py-1.5 md:items-center md:border-t md:border-line md:py-2", !us && [1, 2, 4].includes(i) && "max-md:hidden")}>
                      <dt className="sr-only">{ROWS[i]}</dt>
                      {us ? <Check className="mt-0.5 size-4 shrink-0 text-ok md:mt-0" aria-hidden="true" /> : <Minus className="mt-0.5 size-4 shrink-0 text-faint md:mt-0" aria-hidden="true" />}
                      <dd className={cn("text-[14px] leading-snug", us ? "font-medium text-text" : "text-muted")}>
                        <span className="font-mono text-[11px] text-faint md:hidden">{ROWS[i]}: </span>{x.text}
                        {x.pilot && <span className="ml-1.5 inline-block rounded-full border border-line px-1.5 font-mono text-[10px] font-normal whitespace-nowrap text-faint">with pilot schools</span>}
                      </dd>
                    </div>
                  ))}
                </dl>
                <span className="block h-2 md:hidden" />
              </div>
            );
          })}
        </div>
        <p className="cmp-note scene-rise mt-5 max-w-[46rem] text-sm leading-relaxed text-muted">One click puts a verified piece under Licenses &amp; certifications on LinkedIn, issued by Brazework, with a link back to who verified it. The same link works under a job, a school, a project, or on Handshake and a résumé.</p>
      </div>
      </div>
    </section>
  );
}
