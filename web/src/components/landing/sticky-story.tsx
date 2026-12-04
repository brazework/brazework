"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/forge";
import { IPhone, type Island } from "./iphone";

// A story told by scrolling, phone first (2026-11-27; a real iPhone since 2026-12-01): an iPhone
// stays put while the steps scroll past it, and the step being read decides what its screen shows.
// On a phone the iPhone sticks under the nav and each step's words arrive just beneath it, so you
// read one step at a time with nothing empty between them; on a laptop the iPhone sits on the right
// and the steps scroll on the left, with the braze seam beside them (globals.css .seam-v). Nothing
// plays by itself, so it reads the same with reduced motion (the screens just swap).
// Used by the Torch section (one chat that grows, `screen`) and the /for/* pages (a page per step).

export type StoryStep = { title: string; body: React.ReactNode; screen?: React.ReactNode; island?: Island | null };

export function StickyStory({ steps, label, screen }: { steps: StoryStep[]; label: string; screen?: (at: number) => React.ReactNode }) {
  const [at, setAt] = useState(0);
  const marks = useRef<(HTMLLIElement | null)[]>([]);
  const stage = useRef<HTMLDivElement>(null);

  // The step being read: the last one whose top has reached the reading line. On a laptop that's the
  // middle of the screen; on a phone it's just under the iPhone, so the step in view is the one shown.
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const wide = innerWidth >= 1024;
      const under = stage.current?.getBoundingClientRect().bottom ?? 0;
      const line = wide ? innerHeight * 0.5 : under + 24;
      let k = 0;
      marks.current.forEach((m, i) => { if (m && m.getBoundingClientRect().top <= line) k = i; });
      setAt(k);
    };
    const on = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", on); removeEventListener("resize", on); };
  }, [steps.length]);

  const island = steps[at]?.island ?? null;
  return (
    <div className="story relative grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16" style={{ "--seam": (at + 1) / steps.length } as React.CSSProperties}>
      {/* The iPhone: sticky under the nav on a phone, centred on the right on a laptop. */}
      <div ref={stage} className="story-stage sticky self-start top-[var(--story-top)] z-10 -mx-5 flex flex-col items-center bg-bg px-5 pt-1 pb-3 sm:-mx-6 sm:px-6 lg:order-2 lg:top-0 lg:mx-0 lg:h-svh lg:justify-center lg:bg-transparent lg:px-0 lg:pb-0">
        <IPhone label={label} island={island} islandKey={`${at}:${island?.title ?? ""}`} className="iphone-arrive">
          {screen ? (
            <div className="iphone-page is-on">{screen(at)}</div>
          ) : (
            steps.map((s, k) => (
              <div key={s.title} aria-hidden={k !== at} inert={k !== at} data-dir={k < at ? "past" : k > at ? "ahead" : undefined}
                className={cn("iphone-page", k === at && "is-on")}>
                {s.screen}
              </div>
            ))
          )}
        </IPhone>
        {/* Where you are, on a phone: a dot per step. */}
        <div aria-hidden="true" className="mt-3 flex justify-center gap-1.5 lg:hidden">
          {steps.map((s, k) => <span key={s.title} className={cn("h-1 rounded-full transition-all duration-500", k === at ? "w-6 bg-brand" : "w-1.5 bg-line-strong")} />)}
        </div>
      </div>

      <ol className="relative lg:order-1">
        <span aria-hidden="true" className="seam-v absolute top-0 bottom-0 left-0 hidden lg:block"><span className="seam-fill" /><span className="seam-head" /></span>
        {steps.map((s, k) => (
          <li key={s.title} ref={(el) => { marks.current[k] = el; }} data-k={k} className="story-step pt-3 pb-6 lg:flex lg:min-h-[78svh] lg:items-center lg:py-8 lg:pl-10">
            <div className={cn("max-w-[30rem] transition-[opacity,translate] duration-500 motion-reduce:transition-none", k === at ? "opacity-100" : "opacity-35 max-lg:translate-y-1")}>
              <p className="text-[13px] font-medium text-brand tabular-nums">Step {k + 1} of {steps.length}</p>
              <h3 className="mt-1 text-[1.375rem] leading-tight font-semibold tracking-[-0.03em] text-balance sm:text-3xl">{s.title}</h3>
              <div className="mt-2 text-[15px] leading-relaxed text-muted sm:text-[17px]">{s.body}</div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
