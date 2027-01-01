"use client";
import { useId, useMemo, useState } from "react";
import { CountUp } from "@/components/app/count-up";
import { cn } from "@/lib/forge";

// A student's record as a balance (BRA-79), in the manner of a bank's home: the signed total in
// large light type, and under it the record growing week by week as one smooth line. Hover, touch or
// the arrow keys scrub the line, and the number above reads that week. Draws itself in once; still
// with reduced motion. Every point is a real week (lib/weekly.ts weekly()).

export type CurveWeek = { start: string; signed: number; waiting: number };

const W = 640;
const H = 168;
const PAD_TOP = 18;

export function RecordCurve({ weeks, total, waiting, label = "Signed results on your record", actions, note, compact, flush, ghost, className }: {
  weeks: CurveWeek[]; total: number; waiting: number; label?: string; actions?: React.ReactNode;
  /** Replaces the "N waiting" line under the number. */
  note?: React.ReactNode;
  /** A shorter line, for a page where the card isn't the whole point (Home). */
  compact?: boolean;
  /** Standing on a page's stage (Home): no edge, corners or fill of its own. */
  flush?: boolean;
  /** With nothing signed, a faint outline of the line to come, addressed to the member. Only on their
   *  own record: someone else's empty record stays a plain 0. */
  ghost?: boolean; className?: string;
}) {
  const id = useId();
  const [at, setAt] = useState<number | null>(null);
  // The running total at the end of each week: what was signed before the window, then each week's.
  const points = useMemo(() => {
    const inWindow = weeks.reduce((n, w) => n + w.signed, 0);
    const before = Math.max(0, total - inWindow);
    return weeks.map((_, i) => before + weeks.slice(0, i + 1).reduce((n, w) => n + w.signed, 0));
  }, [weeks, total]);
  const n = points.length;
  const lo = Math.min(...points);
  const hi = Math.max(...points);
  // The line sits in the card's upper two thirds; a flat record still reads as a line, not the floor.
  const y = (v: number) => (hi === lo ? H * 0.55 : PAD_TOP + (1 - (v - lo) / (hi - lo)) * (H * 0.78 - PAD_TOP));
  // This week sits a little in from the right edge, and the line runs on flat to the edge from it.
  const x = (i: number) => (n === 1 ? W / 2 : (i / (n - 1)) * (W - 24));
  const line = `${smooth(points.map((v, i) => [x(i), y(v)] as const))} L${W},${y(points[n - 1] ?? 0)}`;
  const area = `${line} L${W},${H} L0,${H} Z`;
  const gained = n ? points[n - 1] - (points[0] - weeks[0].signed) : 0;
  // Nothing signed yet: no line along the floor, just the number and what to do first.
  const empty = !n || (points[n - 1] ?? 0) === 0;

  const shown = at ?? n - 1;
  const week = weeks[shown];
  const fmt = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const scrub = (clientX: number, box: DOMRect) => setAt(Math.max(0, Math.min(n - 1, Math.round(((clientX - box.left) / box.width) * (n - 1)))));

  return (
    <section aria-labelledby={`${id}-h`} className={cn("relative overflow-hidden", flush ? "" : "record-balance rounded-3xl border border-line bg-surface", className)}>
      <div className={cn("flex flex-wrap items-end justify-between gap-x-8 gap-y-4 px-5 sm:px-8", !flush && "pt-6 sm:pt-7")}>
        {/* Reading the line never moves anything around it: this column's width doesn't depend on
            its text (flex-1 from a fixed basis), the week's reading stays on one line and is cut
            short rather than wrapping, and the number keeps the width of its widest value. Before,
            the longer "by the week of…" reading pushed the buttons onto a new line and back as you
            moved along the line. */}
        <div className="min-w-0 flex-1 basis-[15rem]">
          <h2 id={`${id}-h`} className="text-[max(12px,0.8125rem)] text-muted">{label}</h2>
          <p className="mt-2 flex min-w-0 items-baseline gap-3">
            <span style={{ minWidth: `${String(Math.max(hi, total)).length * 0.6}em` }} className="shrink-0 text-[2.75rem] leading-none font-semibold tracking-[-0.035em] text-text tabular-nums sm:text-[3.25rem]">
              {at === null ? <CountUp to={points[n - 1] ?? total} /> : points[at]}
            </span>
            <span aria-live="polite" className="min-w-0 truncate text-[max(12px,0.8125rem)] whitespace-nowrap text-muted">
              {empty ? null : at === null
                ? gained > 0 ? <><b className="font-medium text-ok">+{gained}</b> in {n} weeks</> : `Nothing new in ${n} weeks`
                : <>by the week of {fmt(week.start)}{week.signed ? <>, <b className="font-medium text-ok">+{week.signed}</b> that week</> : ""}</>}
            </span>
          </p>
          <p className="mt-2 text-[max(12px,0.8125rem)] text-faint">{note ?? (waiting ? `${waiting} waiting to be signed` : "Nothing waiting to be signed")}</p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>

      {empty && !ghost ? <div className="pb-6 sm:pb-7" /> : empty ? (
        // Nothing signed yet: the shape a record takes, faint and dashed, so the card shows what's
        // coming instead of a blank. It isn't data, so it can't be scrubbed and has no dot or reading.
        <>
          <div className="relative mt-4">
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={cn("curve-ghost block w-full", compact ? "h-[6.5rem] sm:h-[7.5rem]" : "h-[9.5rem] sm:h-[10.5rem]")} aria-hidden="true">
              <defs>
                <linearGradient id={`${id}-ghost`} x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0" stopColor="var(--faint)" stopOpacity="0" />
                  <stop offset="0.35" stopColor="var(--faint)" stopOpacity="0.55" />
                  <stop offset="1" stopColor="var(--faint)" stopOpacity="0.7" />
                </linearGradient>
              </defs>
              <path d={GHOST} fill="none" stroke={`url(#${id}-ghost)`} strokeWidth="1.75" strokeDasharray="5 7" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <p className="pointer-events-none absolute top-[12%] left-6 max-w-[80%] text-[max(12px,0.8125rem)] whitespace-nowrap text-muted sm:left-8">Your first signature starts the line</p>
          </div>
          <div aria-hidden="true" className="flex justify-between px-6 pt-2 pb-5 text-[max(12px,0.75rem)] tabular-nums text-faint sm:px-8">
            <span>{weeks[0] ? fmt(weeks[0].start) : "12 weeks ago"}</span>
            <span>This week</span>
          </div>
        </>
      ) : (
        <>
        {/* The line. A focusable group: arrows move week by week, Escape lets go. */}
        <div
          role="group"
          tabIndex={0}
          aria-label={`Your record over the last ${n} weeks. Use the arrow keys to read week by week.`}
          onPointerMove={(e) => scrub(e.clientX, e.currentTarget.getBoundingClientRect())}
          onPointerDown={(e) => scrub(e.clientX, e.currentTarget.getBoundingClientRect())}
          onPointerLeave={() => setAt(null)}
          onBlur={() => setAt(null)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") { e.preventDefault(); setAt((a) => Math.max(0, (a ?? n - 1) - 1)); }
            else if (e.key === "ArrowRight") { e.preventDefault(); setAt((a) => Math.min(n - 1, (a ?? n - 1) + 1)); }
            else if (e.key === "Escape") setAt(null);
          }}
          className="relative mt-4 touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-inset"
        >
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={cn("curve-svg block w-full", compact ? "h-[6.5rem] sm:h-[7.5rem]" : "h-[9.5rem] sm:h-[10.5rem]")} aria-hidden="true">
            <defs>
              <linearGradient id={`${id}-fill`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="var(--ok)" stopOpacity="0.22" />
                <stop offset="1" stopColor="var(--ok)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={area} fill={`url(#${id}-fill)`} />
            <path d={line} fill="none" stroke="var(--ok)" strokeWidth="2.25" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {/* The reading: a hairline and a dot on the week, drawn in HTML so they keep their shape. */}
          <span aria-hidden="true" className={cn("pointer-events-none absolute inset-y-0 w-px bg-line-strong transition-opacity duration-150", at === null && "opacity-0")} style={{ left: `${(x(shown) / W) * 100}%` }} />
          <span aria-hidden="true" className="curve-dot pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-ok shadow-[0_0_0_4px_color-mix(in_oklab,var(--ok)_18%,transparent)] transition-[left,top] duration-150 ease-out"
            style={{ left: `${(x(shown) / W) * 100}%`, top: `${(y(points[shown] ?? 0) / H) * 100}%` }} />
        </div>
        <div aria-hidden="true" className="flex justify-between px-6 pt-2 pb-5 text-[max(12px,0.75rem)] tabular-nums text-faint sm:px-8">
          <span>{weeks[0] ? fmt(weeks[0].start) : ""}</span>
          <span>{weeks[Math.floor(n / 2)] ? fmt(weeks[Math.floor(n / 2)].start) : ""}</span>
          <span>This week</span>
        </div>
        </>
      )}
    </section>
  );
}

// The empty record's ghost: a record rising in steps, as signed work usually arrives, ending at this week.
const GHOST = smooth([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => [(i / 11) * (W - 24), H * (0.82 - [0, 0, 0.06, 0.06, 0.06, 0.2, 0.2, 0.28, 0.28, 0.28, 0.46, 0.58][i])] as const)) + ` L${W},${H * 0.24}`;

// A smooth line through points that never overshoots them (monotone cubic), so a record that only
// grows is never drawn dipping.
function smooth(p: (readonly [number, number])[]): string {
  if (p.length < 2) return p.length ? `M${p[0][0]},${p[0][1]}` : "";
  const d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0]));
  const m = p.map((_, i) => (i === 0 ? d[0] : i === p.length - 1 ? d[i - 1] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  for (let i = 0; i < d.length; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], h = a * a + b * b;
    if (h > 9) { const t = 3 / Math.sqrt(h); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  let s = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const dx = (p[i + 1][0] - p[i][0]) / 3;
    s += ` C${(p[i][0] + dx).toFixed(1)},${(p[i][1] + m[i] * dx).toFixed(1)} ${(p[i + 1][0] - dx).toFixed(1)},${(p[i + 1][1] - m[i + 1] * dx).toFixed(1)} ${p[i + 1][0].toFixed(1)},${p[i + 1][1].toFixed(1)}`;
  }
  return s;
}
