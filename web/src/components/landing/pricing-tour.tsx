"use client";
import { Check } from "lucide-react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/forge";
import { AUDIENCES, tiersFor, type Audience } from "@/lib/pricing";
import { TierCta, TierGrid } from "./pricing";
import { useScrollRun } from "./use-scroll-run";

// /pricing as a journey (2026-12-02), like /schools' tours: each audience's plans lock on screen and
// the scroll walks them one at a time. The row of plans across the top keeps every price in view, the
// one you're on lit, and a seam runs under it; tap a plan to go to it. A plan taller than the screen
// (a phone's Department) rolls up through its stretch, so every line and its button pass by. Where
// nothing locks (a short screen, reduced motion) it's the plain panel of plans side by side.
const STOP = 80; // svh of scrolling for each plan

export function PricingTour({ audience }: { audience: Audience }) {
  const a = AUDIENCES.find((x) => x.id === audience)!;
  const tiers = tiersFor(audience);
  const { run, pinned, at, go } = useScrollRun(tiers.length, { phone: true });
  const stage = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);

  // A link to this audience (/pricing#pricing-companies): the browser found the heading before the
  // scenes locked and the page grew (or it's inside the locked screen), so land where this one
  // starts, on its first plan.
  useEffect(() => {
    if (!pinned) return;
    const land = () => { if (location.hash === `#pricing-${audience}` && run.current) scrollTo({ top: run.current.getBoundingClientRect().top + scrollY, behavior: "instant" }); };
    land();
    addEventListener("hashchange", land);
    return () => removeEventListener("hashchange", land);
  }, [pinned, audience, run]);

  // The roll: how far through its own stretch you are moves a too-tall plan up, after a beat at its top.
  useEffect(() => {
    if (!pinned) return;
    let frame = 0;
    const list = cards.current;
    const read = () => {
      frame = 0;
      const el = run.current, box = stage.current;
      if (!el || !box) return;
      const length = el.offsetHeight - innerHeight;
      const p = length > 0 ? Math.min(1, Math.max(0, -el.getBoundingClientRect().top / length)) : 0;
      const n = tiers.length, k = Math.min(n - 1, Math.floor(p * n));
      const local = Math.min(1, Math.max(0, (p * n - k - 0.12) / 0.72));
      let more = false;
      list.forEach((c, i) => {
        if (!c) return;
        const over = Math.max(0, c.offsetHeight - box.clientHeight);
        const t = i < k ? 1 : i > k ? 0 : local;
        c.style.translate = over ? `0 ${(-over * t).toFixed(1)}px` : "";
        if (i === k && over && t < 0.97) more = true;
      });
      box.toggleAttribute("data-more", more);
    };
    const on = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => {
      cancelAnimationFrame(frame); removeEventListener("scroll", on); removeEventListener("resize", on);
      list.forEach((c) => c && (c.style.translate = ""));
    };
  }, [pinned, run, tiers.length]);

  const head = (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
      <h3 id={`pricing-${a.id}`} className="scroll-mt-24 text-xl font-semibold tracking-tight sm:text-2xl">{a.label}</h3>
      <p className="tier-line text-[15px] text-muted">{a.line}</p>
    </div>
  );

  if (!pinned) {
    return (
      <section ref={run} aria-labelledby={`pricing-${a.id}`} className="tier-run reveal">
        {head}
        <TierGrid tiers={tiers} />
      </section>
    );
  }

  return (
    <section ref={run} aria-labelledby={`pricing-${a.id}`} data-pinned style={{ "--tour-len": `${tiers.length * STOP + 100}svh` } as React.CSSProperties} className="tour-run tier-run">
      <div className="tour-pin">
        <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-col px-5 sm:px-6">
          {head}
          <div role="tablist" aria-label={`${a.label} plans`} className="mt-4 grid gap-1.5 sm:mt-5 sm:gap-2" style={{ gridTemplateColumns: `repeat(${tiers.length}, minmax(0, 1fr))` }}>
            {tiers.map((t, i) => (
              <button key={t.id} type="button" role="tab" id={`plan-tab-${t.id}`} aria-selected={at === i} aria-controls={`plan-${t.id}`} onClick={() => go(i, 0.06)}
                className={cn("tier-tab flex min-w-0 flex-col items-start rounded-xl border px-2.5 py-2 text-left transition active:scale-[0.98] sm:px-4 sm:py-3",
                  at === i ? "border-line-strong bg-surface" : "border-transparent text-muted hover:bg-hover")}>
                <span className="w-full truncate text-[12px] sm:text-[13px]">{t.short ? <><span className="sm:hidden">{t.short}</span><span className="hidden sm:inline">{t.name}</span></> : t.name}</span>
                <span className={cn("w-full text-[14px] leading-tight font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-lg", at === i ? "text-text" : "text-text-2")}>{t.price}</span>
              </button>
            ))}
          </div>
          <div aria-hidden="true" className="seam mt-3" data-live><span className="seam-fill" /><span className="seam-head" /></div>
          <div ref={stage} className="tier-stage mt-4 grid min-h-0 items-start sm:mt-6">
            {tiers.map((t, i) => (
              <div key={t.id} ref={(el) => { cards.current[i] = el; }} id={`plan-${t.id}`} role="tabpanel" aria-labelledby={`plan-tab-${t.id}`}
                inert={at !== i} data-state={i < at ? "done" : i > at ? "ahead" : "now"} data-featured={t.featured || undefined}
                className="tier-card panel-raised rounded-[1.25rem] p-5 sm:p-8 md:grid md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] md:gap-x-10">
                <div className="flex flex-col">
                  <h4 className="text-sm font-medium text-muted">{t.name}</h4>
                  <p className="mt-1.5 text-3xl font-semibold tracking-tight sm:text-4xl">{t.price}</p>
                  <p className="mt-1.5 text-[13px] leading-snug text-muted sm:text-sm">{t.note}</p>
                  <TierCta t={t} className="mt-6 hidden md:inline-flex" />
                </div>
                <ul className={cn("mt-5 text-[14px] leading-snug text-text-2 sm:text-[15px] md:mt-0 md:self-center", t.points.length > 5 && "lg:columns-2 lg:gap-x-8")}>
                  {t.points.map((x, j) => (
                    <li key={x} className="tier-point mb-2 flex break-inside-avoid gap-2.5 last:mb-0" style={{ "--j": j } as React.CSSProperties}><Check className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden="true" />{x}</li>
                  ))}
                </ul>
                <TierCta t={t} className="mt-6 w-full md:hidden" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
