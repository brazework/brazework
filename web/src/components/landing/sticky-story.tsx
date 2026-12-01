"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/forge";

// A story told by scrolling, made for a phone first (2026-11-27): a screen stays put while the steps
// scroll past it, and the step in the middle of the screen decides what the screen shows. On an iPhone
// the screen sticks under the nav and each step's words scroll up beneath it; on a laptop the screen
// sits in a phone on the right and the steps scroll on the left, with the braze seam beside them
// (globals.css .seam-v). Nothing plays by itself, so it reads the same with reduced motion (the
// screens just swap without moving). Used by the Torch section and the /for/* pages.

export type StoryStep = { title: string; body: React.ReactNode; screen: React.ReactNode };

export function StickyStory({ steps, label }: { steps: StoryStep[]; label: string }) {
  const [at, setAt] = useState(0);
  const marks = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { setAt(Number((e.target as HTMLElement).dataset.k)); }
    }, { rootMargin: "-48% 0px -48% 0px" });
    marks.current.forEach((m) => m && io.observe(m));
    return () => io.disconnect();
  }, [steps.length]);

  return (
    <div className="relative grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16" style={{ "--seam": (at + 1) / steps.length } as React.CSSProperties}>
      {/* The screen: sticky under the nav on a phone, in a phone on a laptop. */}
      <div className="story-stage sticky self-start top-[calc(env(safe-area-inset-top)+4.75rem)] z-10 -mx-5 bg-bg px-5 pb-4 sm:-mx-6 sm:px-6 lg:order-2 lg:top-0 lg:mx-0 lg:flex lg:h-svh lg:items-center lg:justify-center lg:bg-transparent lg:px-0 lg:pb-0">
        <figure aria-label={label} className="story-device iphone relative mx-auto h-[min(23rem,46svh)] w-full max-w-[26rem] lg:h-[min(40rem,84svh)] lg:w-auto lg:max-w-none lg:aspect-[9/19.5]">
          {/* An iPhone on a laptop (globals.css .iphone-*): a brazed-copper titanium band with its
              buttons, a black bezel, the Dynamic Island, the status bar and the home indicator. On a
              phone it's just the screen, since the visitor is already holding one. */}
          <span aria-hidden="true" className="iphone-btn iphone-btn-action max-lg:hidden" />
          <span aria-hidden="true" className="iphone-btn iphone-btn-up max-lg:hidden" />
          <span aria-hidden="true" className="iphone-btn iphone-btn-down max-lg:hidden" />
          <span aria-hidden="true" className="iphone-btn iphone-btn-side max-lg:hidden" />
          <div className="iphone-screen relative h-full overflow-hidden bg-surface">
            <div aria-hidden="true" className="iphone-status max-lg:hidden">
              <span className="iphone-time">9:41</span>
              <span className="iphone-island" />
              <span className="iphone-icons">
                <svg viewBox="0 0 18 12" className="h-[11px]"><rect x="0" y="8" width="3" height="4" rx="1" /><rect x="5" y="5.5" width="3" height="6.5" rx="1" /><rect x="10" y="3" width="3" height="9" rx="1" /><rect x="15" y="0" width="3" height="12" rx="1" /></svg>
                <svg viewBox="0 0 16 12" className="h-[11px]"><path d="M8 2.4c2.3 0 4.4.9 6 2.4l1.2-1.3A10.4 10.4 0 0 0 8 .6C5.2.6 2.7 1.7.8 3.5L2 4.8a8.6 8.6 0 0 1 6-2.4Zm0 3.6c1.3 0 2.5.5 3.4 1.3l1.2-1.3A6.7 6.7 0 0 0 8 4.2c-1.8 0-3.4.7-4.6 1.8l1.2 1.3C5.5 6.5 6.7 6 8 6Zm0 3.6c.4 0 .8.2 1.1.4L8 11.4 6.9 10c.3-.2.7-.4 1.1-.4Z" /></svg>
                <span className="iphone-battery"><span /></span>
              </span>
            </div>
            {steps.map((s, k) => (
              <div key={s.title} aria-hidden={k !== at} inert={k !== at} data-dir={k < at ? "past" : k > at ? "ahead" : undefined}
                className={cn("iphone-page absolute inset-0", k === at && "is-on")}>
                {s.screen}
              </div>
            ))}
            <span aria-hidden="true" className="iphone-home max-lg:hidden" />
            <span aria-hidden="true" className="iphone-glare max-lg:hidden" />
          </div>
        </figure>
        {/* Where you are, on a phone: a dot per step. */}
        <div aria-hidden="true" className="mt-3 flex justify-center gap-1.5 lg:hidden">
          {steps.map((s, k) => <span key={s.title} className={cn("h-1 rounded-full transition-all duration-500", k === at ? "w-6 bg-brand" : "w-1.5 bg-line-strong")} />)}
        </div>
      </div>

      <ol className="relative lg:order-1">
        <span aria-hidden="true" className="seam-v absolute top-0 bottom-0 left-0 hidden lg:block"><span className="seam-fill" /><span className="seam-head" /></span>
        {steps.map((s, k) => (
          <li key={s.title} ref={(el) => { marks.current[k] = el; }} data-k={k} className="flex min-h-[58svh] items-center py-8 lg:min-h-[78svh] lg:pl-10">
            <div className={cn("max-w-[30rem] transition-opacity duration-500 motion-reduce:transition-none", k === at ? "opacity-100" : "opacity-40")}>
              <p className="text-[13px] font-medium text-brand tabular-nums">Step {k + 1} of {steps.length}</p>
              <h3 className="mt-2 text-[1.625rem] leading-tight font-semibold tracking-[-0.03em] text-balance sm:text-3xl">{s.title}</h3>
              <div className="mt-3 text-[16px] leading-relaxed text-muted sm:text-[17px]">{s.body}</div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
