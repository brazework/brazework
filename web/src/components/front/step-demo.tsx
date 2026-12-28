"use client";
import { DESKTOP_MOTION, usePin } from "@/components/home/use-pin";

// Steps on the left, one panel on the right showing the step you're on. On a laptop it turns by itself
// until the visitor picks a step (use-pin.ts); on a phone only the open step says more, so the steps and
// the panel share a screen. The front page's interview and the /for pages use it.
export type DemoStep = { title: string; body: React.ReactNode; view: React.ReactNode };

export function StepDemo({ id, label, steps, hold = 6000 }: { id: string; label: string; steps: DemoStep[]; hold?: number }) {
  const { ref, step, go } = usePin(steps.length, DESKTOP_MOTION, hold);
  return (
    <div ref={ref as React.RefObject<HTMLDivElement | null>} className="fp-demo">
      <div role="tablist" aria-label={label} aria-orientation="vertical" className="fp-steps">
        {steps.map((s, i) => (
          <button key={s.title} type="button" role="tab" id={`${id}-t${i}`} aria-controls={`${id}-p`} aria-selected={i === step} onClick={() => go(i)} className="fp-step">
            <span className="fp-step-t">{s.title}</span>
            <span className="fp-step-b">{s.body}</span>
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-p`} aria-labelledby={`${id}-t${step}`} className="fp-panel">
        {steps.map((s, i) => <div key={s.title} className="fp-view" data-on={i === step || undefined} inert={i !== step}>{s.view}</div>)}
      </div>
    </div>
  );
}
