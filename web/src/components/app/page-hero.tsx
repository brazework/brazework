import { cn } from "@/lib/forge";

// The top of every main page (BRA-84), so the app reads as one product: Home's hero, calmer. The same
// filled card: a dark forge band where the page's name sits, lit from below, a few sparks and the
// weld seam along its foot (globals.css .forge-band, .forge-calm), and under the seam the page's
// balance in large light type with what you do here as buttons. Home keeps the full fire.

const SPARKS = [[12, 10, 5.6, 0.4], [34, -12, 6.6, 2.2], [57, 14, 5.2, 1.1], [78, -10, 6.2, 3.3], [91, 8, 5.8, 0.2]];

export function PageHero({ eyebrow, title, sub, side, children, label, className }: {
  eyebrow?: React.ReactNode; title: React.ReactNode; sub?: React.ReactNode;
  /** Sits at the right of the band (a chip, a small fact). */
  side?: React.ReactNode;
  /** Under the seam: the page's balance (HeroBalance), or anything else. */
  children?: React.ReactNode;
  /** Names the card as a region, when the page has no region around it already. */
  label?: string; className?: string;
}) {
  return (
    <div role={label ? "region" : undefined} aria-label={label} className={cn("home-hero overflow-hidden rounded-3xl border border-line bg-surface", className)}>
      <div className="forge-band forge-calm relative isolate overflow-hidden px-6 pt-6 pb-7 sm:px-8 sm:pt-7 sm:pb-8">
        <div aria-hidden="true" className="forge-heat" />
        {SPARKS.map(([x, dx, d, delay], i) => (
          <span key={i} aria-hidden="true" className="forge-spark" style={{ left: `${x}%`, "--dx": `${dx}px`, animationDuration: `${d}s`, animationDelay: `${delay}s` } as React.CSSProperties} />
        ))}
        <div className="relative flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0 max-w-2xl">
            {eyebrow && <p className="text-[13px] font-medium text-[#f3c9a8]">{eyebrow}</p>}
            <h1 className="mt-1.5 text-[1.875rem] leading-[1.08] font-[380] tracking-[-0.035em] text-balance text-[#fff8f1] sm:text-[2.5rem]">{title}</h1>
            {sub && <p className="mt-2 text-[14px] leading-relaxed text-[#e8c3a6]">{sub}</p>}
          </div>
          {side && <div className="flex items-center gap-2">{side}</div>}
        </div>
      </div>
      {children && <div className="record-flush px-6 pt-6 pb-6 sm:px-8 sm:pt-7 sm:pb-7">{children}</div>}
    </div>
  );
}

export type HeroStat = { value: React.ReactNode; label: React.ReactNode; tone?: "ok" | "wait" };

// A page's balance: one number in large light type, the few that go with it in a line under it, a
// small picture beside the number (bars, a row of faces), and what you do here at the right.
export function HeroBalance({ label, value, stats = [], beside, actions, ariaLabel, tone }: {
  label: React.ReactNode; value: React.ReactNode; stats?: HeroStat[]; beside?: React.ReactNode; actions?: React.ReactNode; ariaLabel?: string; tone?: "ok";
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
      <dl aria-label={ariaLabel} className="min-w-0">
        <dt className="text-[13px] text-muted">{label}</dt>
        <dd className="mt-2 flex items-end gap-5">
          <span className={cn("text-[3.25rem] leading-[0.9] font-[300] tracking-[-0.055em] tabular-nums sm:text-[4rem]", tone === "ok" ? "text-ok" : "text-text")}>{value}</span>
          {beside}
        </dd>
        {stats.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-muted">
            {stats.map((s, i) => (
              <dd key={i}><b className={cn("font-medium tabular-nums", s.tone === "ok" ? "text-ok" : s.tone === "wait" ? "text-wait" : "text-text")}>{s.value}</b> {s.label}</dd>
            ))}
          </div>
        )}
      </dl>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// Twelve weeks as small bars, the way a project card draws its work (projects/bench-card.tsx).
export function WeekBars({ weeks, className }: { weeks: number[]; className?: string }) {
  const peak = Math.max(1, ...weeks);
  return (
    <span aria-hidden="true" className={cn("mb-1 flex h-10 items-end gap-[3px]", className)}>
      {weeks.map((n, i) => <span key={i} className={cn("w-[5px] rounded-full", n ? "bg-[var(--brand)]" : "bg-line")} style={{ height: `${n ? 30 + (n / peak) * 70 : 18}%`, opacity: n ? 0.55 + (n / peak) * 0.45 : 1 }} />)}
    </span>
  );
}

// The buttons under the seam: one ink, the rest quiet pills (as on Home).
export const heroInk = "btn-ink inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-medium sm:h-10 sm:px-4 sm:text-sm";
export const heroPill = "inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[13.5px] font-medium text-text transition hover:border-line-strong hover:bg-hover/60 sm:h-10 sm:px-4 sm:text-sm";
