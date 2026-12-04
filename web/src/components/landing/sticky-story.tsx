"use client";
import { usePin } from "@/components/home/use-pin";
import { cn } from "@/lib/forge";
import { IPhone, type Island } from "./iphone";

// A story told on an iPhone (2026-11-27; a real iPhone since 2026-12-01; a scene since 2026-12-03,
// like Torch on the landing page): the section locks, and scrolling walks its steps while the
// iPhone's screen follows. On a laptop the steps are a numbered list beside the iPhone; on a phone
// the step being read sits under it with a dot per step. Every step is a button, so it reads the
// same with reduced motion or on a short screen, where nothing locks. Used by the /for/* pages.

export type StoryStep = { title: string; body: React.ReactNode; screen?: React.ReactNode; island?: Island | null };

export function StickyStory({ steps, label, heading }: { steps: StoryStep[]; label: string; heading?: React.ReactNode }) {
  const { ref, pinned, step: at, go } = usePin(steps.length);
  const island = steps[at]?.island ?? null;
  return (
    <div ref={ref as React.RefObject<HTMLDivElement>} className="bw-story pin" style={{ "--steps": steps.length } as React.CSSProperties} data-pinned={pinned || undefined} data-step={at}>
      <div className="pin-stage flex items-center">
        <div className="relative mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-4 px-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-16">
          <div className="min-w-0">
            {heading}
            <ol className="bw-view-steps mt-8 flex flex-col gap-1 max-lg:hidden" aria-label="Step by step">
              {steps.map((s, k) => (
                <li key={s.title} data-k={k} data-state={k === at ? "now" : k < at ? "done" : "ahead"}>
                  <h3 className="text-[17px] tracking-[-0.01em]">
                    <button type="button" onClick={() => go(k)} className="flex w-full items-center gap-3 text-left"><span aria-hidden="true" className="bw-step-n">{k + 1}</span>{s.title}</button>
                  </h3>
                  <div className="bw-view-body pl-9"><div className="overflow-hidden"><div className="pt-1 text-[14.5px] leading-relaxed text-[var(--bw-muted)]">{s.body}</div></div></div>
                </li>
              ))}
            </ol>
          </div>

          <div className="bw-torch-stage relative flex min-w-0 flex-col items-center">
            <span aria-hidden="true" className="bw-torch-halo" />
            <IPhone label={label} island={island} islandKey={`${at}:${island?.title ?? ""}`} className="bw-torch-phone">
              {steps.map((s, k) => (
                <div key={s.title} aria-hidden={k !== at} inert={k !== at} data-dir={k < at ? "past" : k > at ? "ahead" : undefined} className={cn("iphone-page", k === at && "is-on")}>
                  {s.screen}
                </div>
              ))}
            </IPhone>
            <span aria-hidden="true" className="bw-torch-floor" />
            {/* On a phone: the step being read, under the iPhone, with a dot per step. */}
            <div className="mt-4 w-full max-w-[22rem] text-center lg:hidden" aria-live="polite">
              <p className="text-[17px] leading-snug tracking-[-0.01em]">{steps[at].title}</p>
              <div className="mt-1 text-[14px] leading-relaxed text-[var(--bw-muted)]">{steps[at].body}</div>
              <div className="mt-1 flex justify-center">
                {steps.map((s, k) => (
                  <button key={s.title} type="button" aria-label={`Step ${k + 1}: ${s.title}`} aria-current={k === at ? "step" : undefined} onClick={() => go(k)} className="grid h-11 min-w-11 place-items-center px-1">
                    <span aria-hidden="true" className={cn("block h-1.5 rounded-full transition-all duration-500", k === at ? "w-6 bg-[var(--bw-text)]" : "w-1.5 bg-[var(--bw-hair)]")} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
