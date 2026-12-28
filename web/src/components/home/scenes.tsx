"use client";
import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/forge";
import { Seal } from "./braid";
import { SceneCount, useScrollScene } from "./scene-stack";


// Why it counts (redesign 2026-12): the same piece of work as a résumé line, as a
// LinkedIn entry, and as LinkedIn with Brazework, one column at a time (it plays, or a chip picks one).
const ROWS = ["Who confirms it", "What it shows", "After you leave"];
const COLS = [
  { id: "resume", name: "A résumé", cells: ["Nobody, until the interview", "One line, in your words", "Out of date by spring"] },
  { id: "linkedin", name: "LinkedIn on its own", cells: ["Whoever endorses it", "A line under Projects", "Up to date, but self-reported"] },
  { id: "brazework", name: "LinkedIn with Brazework", cells: ["The professor, sponsor or manager who saw it", "The work, the proof and each teammate's part", "Signed work on your profile for good"] },
];

export function CompareScene() {
  const { ref, step, go } = useScrollScene(COLS.length);
  return (
    <section id="compare" ref={ref} data-step={step} aria-labelledby="compare-h" className="pin bw-paper">
      <div className="pin-stage flex items-center">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
          <h2 id="compare-h" className="bw-h2 max-w-[20ch]">Bring proof to your LinkedIn and résumé.</h2>
          <p className="mt-4 max-w-[38rem] text-[17px] leading-relaxed text-[var(--bw-muted)]">Give someone reviewing your application a way to see the result, check the evidence and see who signed it.</p>
          <div className="bw-compare-steps mt-6 flex flex-wrap gap-2" role="group" aria-label="Compare types of proof">
            {COLS.map((c, k) => (
              <button key={c.id} type="button" className="bw-chip" aria-pressed={k === step} onClick={() => go(k)}>{c.name}</button>
            ))}
          </div>
          <div className="bw-compare-cards mt-5 grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4">
            {COLS.map((c, k) => {
              const us = c.id === "brazework";
              return (
                <div key={c.id} data-on={k === step || undefined} className={cn("bw-col", us && "bw-col-us")}>
                  <h3 className="flex items-center gap-2 text-[17px] font-medium tracking-[-0.01em]">{us && <Seal size={20} />}{c.name}</h3>
                  <dl className="mt-4 flex flex-col gap-3">
                    {c.cells.map((x, i) => (
                      <div key={ROWS[i]} className={cn(!us && i === 1 && "max-md:hidden")}>
                        <dt className="text-[12.5px] text-[var(--bw-faint)]">{ROWS[i]}</dt>
                        <dd className={cn("mt-0.5 flex items-start gap-2 text-[15px] leading-snug", us ? "font-medium" : "text-[var(--bw-muted)]")}>
                          {us ? <Check className="mt-0.5 size-4 shrink-0 text-[var(--accent-bw)]" aria-hidden="true" /> : <Minus className="mt-0.5 size-4 shrink-0 text-[var(--bw-faint)]" aria-hidden="true" />}{x}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              );
            })}
          </div>
          <p className="mt-6 max-w-[46rem] text-[14px] leading-relaxed text-[var(--bw-muted)]">Add a signed result to Licenses &amp; certifications on LinkedIn. Use the same verification link on your résumé, Handshake or a job application.</p>
        </div>
      </div>
      <SceneCount step={step} total={COLS.length} go={go} />
    </section>
  );
}
