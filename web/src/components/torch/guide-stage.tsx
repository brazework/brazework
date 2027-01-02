"use client";
import { useState } from "react";
import { Ember } from "@/components/ember/ember";
import { ResultPlate } from "@/components/work/result-plate";
import type { Guide } from "@/lib/torch/guide";
import "./guide-stage.css";

/** What the company said, large, in its own words. Picking part of it brings up the signed work that answers it, and Torch says
 *  what to do with that. `words` is a sentence with parts of it live (a number is the part's place in `guide`); without it, each need is a line. */
export function GuideStage({ guide, words, children, label = "What you need, and the signed work that answers it" }: { guide: readonly Guide[]; words?: readonly (string | readonly [number, string])[]; /** What to do next, given the part that's picked. */ children?: React.ReactNode | ((at: number) => React.ReactNode); label?: string }) {
  const [at, setAt] = useState(0), g = guide[at];
  const part = (i: number, text: string) => <span key={text} role="button" tabIndex={0} aria-pressed={i === at} data-none={!guide[i].title || undefined} onClick={() => setAt(i)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setAt(i); } }}>{text}</span>; // a real button can't wrap with the sentence
  return (
    <section className="gs" aria-label={label}>
      <div className="gs-words">
        <h2>You say what you need</h2>
        {words ? <p className="gs-say">{words.map((w) => (typeof w === "string" ? w : part(w[0], w[1])))}</p>
          : <ul className="gs-say">{guide.map((x, i) => <li key={x.need}>{part(i, x.need[0].toUpperCase() + x.need.slice(1))}</li>)}</ul>}
        <div className="gs-torch" aria-live="polite"><Ember size={34} mood="idle" /><p key={at}>{g.say}</p></div>
      </div>
      <div className="gs-work">
        <h2>Torch finds who has done it</h2>
        {g.title ? <ResultPlate key={`w${at}`} title={g.title} by={g.by ?? ""} /> : <div className="gs-none"><p>Nothing signed yet</p></div>}
        {typeof children === "function" ? children(at) : children}
      </div>
    </section>
  );
}
