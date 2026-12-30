import { cn } from "@/lib/forge";
import { Stage, stageTitle } from "./stage";

// The top of every main page, so the app reads as one product: the place's name in large light type
// (stage.tsx), then its balance, one number with what you do here as buttons. Nothing is boxed.

export function PageHero({ eyebrow, title, sub, side, children, label, className }: {
  eyebrow?: React.ReactNode; title: React.ReactNode; sub?: React.ReactNode;
  /** Sits at the right of the title (a chip, a small fact). */
  side?: React.ReactNode;
  /** Under the title: the page's balance (HeroBalance), or anything else. */
  children?: React.ReactNode;
  /** Names it as a region, when the page has no region around it already. */
  label?: string; className?: string;
}) {
  return (
    <Stage role={label ? "region" : undefined} aria-label={label} className={cn("px-5 py-6 sm:px-8 sm:py-8", className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 max-w-2xl">
          {eyebrow && <p className="mb-2 text-[14px] text-muted">{eyebrow}</p>}
          <h1 className={stageTitle}>{title}</h1>
          {sub && <p className="mt-2.5 max-w-[36rem] text-[15px] leading-relaxed text-muted">{sub}</p>}
        </div>
        {side && <div className="flex items-center gap-2">{side}</div>}
      </div>
      {children && <div className="mt-6 border-t border-line pt-6">{children}</div>}
    </Stage>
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
          <span className={cn("text-[2.5rem] leading-none font-semibold tracking-[-0.035em] tabular-nums sm:text-[2.75rem]", tone === "ok" ? "text-ok" : "text-text")}>{value}</span>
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
      {weeks.map((n, i) => <span key={i} className={cn("w-[5px] rounded-full", n ? "bg-text" : "bg-line")} style={{ height: `${n ? 30 + (n / peak) * 70 : 18}%`, opacity: n ? 0.55 + (n / peak) * 0.45 : 1 }} />)}
    </span>
  );
}

// The buttons here: one ink, the rest quiet pills (as on Home).
export const heroInk = "btn-ink inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-medium sm:h-10 sm:px-4 sm:text-sm";
export const heroPill = "inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[13.5px] font-medium text-text transition hover:border-line-strong hover:bg-hover/60 sm:h-10 sm:px-4 sm:text-sm";
