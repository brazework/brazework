"use client";
import { Check, Clock, FileText, TriangleAlert } from "lucide-react";
import { Seal } from "@/components/home/braid";
import { useScrollScene } from "@/components/home/scene-stack";
import { TALKS } from "./talks";

// What rises out of the band on /companies: the homepage's deck (home/hero.tsx), from the company's side. Each
// card is someone's work, what they told Torch, and the question your engineer asks next. It turns by itself on a
// laptop until you pick a kind of work. Every person and piece of work is made up, and the page says so.
export function CompanyDeck() {
  const { ref, step: now, go } = useScrollScene<HTMLDivElement>(TALKS.length);
  return (
    <div ref={ref} className="bw-showcase relative mx-auto w-full max-w-[46rem] px-5 sm:px-6" data-step={now}>
      <figure className="relative">
        <div className="bw-deck" aria-live="polite">
          {TALKS.map((t, k) => {
            const front = k === now;
            return (
              <article key={t.id} className="bw-sheet bw-deck-card text-left" data-pos={front ? 0 : "gone"} aria-hidden={!front} inert={!front}>
                <p className="flex items-center justify-between gap-3 text-[13px] text-[var(--bw-muted)]">
                  <span className="min-w-0">{t.who}</span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[var(--accent-bw)]"><Seal size={16} />Explained to Torch</span>
                </p>
                <p className="mt-3 text-[1.125rem] font-medium tracking-[-0.015em]">{t.work}</p>
                <p className="mt-1.5 text-[15.5px] leading-relaxed text-pretty text-[var(--bw-muted)]">&ldquo;{t.a}&rdquo;</p>
                <div className="cd-ask">
                  <p className="text-[13px] font-medium text-[var(--accent-bw)]">Ask them this</p>
                  <p className="mt-1.5 text-[clamp(1.5rem,3.2vw,2.15rem)] leading-[1.12] font-[400] tracking-[-0.032em] text-balance">{t.ask}</p>
                </div>
                <div className="cd-hear">
                  <p><b><Check className="size-4 text-ok" aria-hidden="true" />Good answer</b>{t.good}</p>
                  <p><b><TriangleAlert className="size-4 text-[var(--accent-bw)]" aria-hidden="true" />Worry if</b>{t.worry}</p>
                </div>
              </article>
            );
          })}
        </div>
        <p aria-hidden="true" className="bw-float bw-float-a"><Clock className="size-4" />10 minutes with Torch</p>
        <p aria-hidden="true" className="bw-float bw-float-b"><FileText className="size-4 text-[var(--accent-bw)]" />2 minutes to read</p>
        <figcaption className="sr-only">Examples of what an engineer gets before an interview. Every person and piece of work is an example.</figcaption>
      </figure>
      <div role="tablist" aria-label="Kinds of work" className="bw-deck-tabs mt-7">
        {TALKS.map((t, k) => (
          <button key={t.id} type="button" role="tab" aria-selected={k === now} onClick={() => go(k)} className="bw-deck-tab">
            <span>{t.field}</span>
            <span aria-hidden="true" className="bw-deck-bar"><span key={k === now ? now : undefined} /></span>
          </button>
        ))}
      </div>
      <p className="mt-4 text-center text-[12.5px] text-[var(--bw-muted)]">Example work and people</p>
    </div>
  );
}
