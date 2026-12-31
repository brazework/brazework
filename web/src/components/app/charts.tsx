import Link from "next/link";
import { CountUp } from "@/components/app/count-up";
import { DrawIn } from "@/components/app/draw-in";
import { cn } from "@/lib/forge";

export { WeekChart, type WeekEntry } from "@/components/app/week-chart";

// The school portal's charts. Colour means proof and nothing else (docs/design/app.md): solid green
// is signed, dashed amber is waiting for a signature, ink is everything neutral. Server-rendered,
// no chart library: bars are boxes, the ring is one SVG circle. Every chart has a table for screen
// readers and says plainly when there's nothing to draw yet. Inside a ChartCard they draw in once, the
// first time they're on screen (DrawIn), and numbers count up (CountUp); never with reduced motion.

/** A card to hold one chart: a quiet title, an optional figure on the right, the chart. */
export function ChartCard({ title, aside, children, className, id }: { title: string; aside?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} aria-label={title} className={cn("panel-raised flex min-w-0 scroll-mt-24 flex-col rounded-xl p-4 sm:p-5", className)}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <h3 className="min-w-0 text-[max(12px,0.8125rem)] font-medium text-text-2">{title}</h3>
        {aside && <div className="text-[max(12px,0.75rem)] text-muted">{aside}</div>}
      </div>
      <DrawIn className="flex flex-1 flex-col">{children}</DrawIn>
    </section>
  );
}

export function Legend({ waiting = true }: { waiting?: boolean }) {
  return (
    <div className="flex items-center gap-3 text-[11.5px] text-muted">
      <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="bar-ok size-2.5 rounded-[3px]" /> Signed</span>
      {waiting && <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-[3px] border-[1.5px] border-dashed border-wait" /> Waiting</span>}
    </div>
  );
}

/** A ring for one share (students with signed work, classes with signed work). */
export function Ring({ part, whole, label, sub, size = 88 }: { part: number; whole: number; label: string; sub?: React.ReactNode; size?: number }) {
  const share = whole > 0 ? Math.min(1, part / whole) : 0;
  const r = 42, c = 2 * Math.PI * r;
  // A gradient id unique to this ring on the page (several rings can share a page).
  const gid = `ring-${label.replace(/[^A-Za-z0-9]/g, "")}-${part}-${whole}`;
  return (
    <div className="flex items-center gap-4">
      <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`${label}: ${part} of ${whole}`} className="shrink-0 -rotate-90">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: "color-mix(in oklab, var(--ok) 65%, white)" }} />
            <stop offset="1" style={{ stopColor: "var(--ok)" }} />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--raised)" strokeWidth="9" />
        {share > 0 && <circle cx="50" cy="50" r={r} fill="none" stroke={`url(#${gid})`} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${Math.max(share * c - 0.01, 0.01)} ${c}`} className="draw-arc" style={{ "--arc": Math.max(share * c - 0.01, 0.01) } as React.CSSProperties} />}
        <text x="50" y="50" textAnchor="middle" dominantBaseline="central" transform="rotate(90 50 50)" className="fill-text font-semibold tabular-nums" style={{ fontSize: 22, letterSpacing: "-0.02em" }}>{Math.round(share * 100)}%</text>
      </svg>
      <div className="min-w-0">
        <p className="text-[max(12px,0.8438rem)] font-medium text-text">{label}</p>
        <p className="mt-0.5 text-[max(12px,0.7812rem)] text-muted tabular-nums">{part} of {whole}</p>
        {sub && <p className="mt-1 text-[max(12px,0.75rem)] text-faint">{sub}</p>}
      </div>
    </div>
  );
}

export type BarRow = { key: string; label: React.ReactNode; meta?: React.ReactNode; signed: number; waiting?: number; href?: string };

/** One row per class, group or person: a bar of signed work, with what waits stacked after it. */
export function BarList({ rows, label, empty }: { rows: BarRow[]; label: string; empty?: string }) {
  if (!rows.length) return <p className="text-[max(12px,0.8125rem)] text-muted">{empty ?? "Nothing to show yet."}</p>;
  const max = Math.max(1, ...rows.map((r) => r.signed + (r.waiting ?? 0)));
  return (
    <ul aria-label={label} className="flex flex-col gap-3">
      {rows.map((r, i) => {
        const body = (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-[max(12px,0.8125rem)] font-medium text-text">{r.label}</span>
              <span className="shrink-0 text-[max(12px,0.75rem)] text-muted tabular-nums">
                <span className="text-ok">{r.signed} signed</span>{r.waiting ? <span className="text-wait"> · {r.waiting} waiting</span> : null}
              </span>
            </div>
            <div className="week-off mt-1.5 flex h-2 overflow-hidden rounded-full" aria-hidden="true">
              {r.signed > 0 && <div className="bar-ok draw-x h-full rounded-full" style={{ width: `${(r.signed / max) * 100}%`, "--i": i } as React.CSSProperties} />}
              {(r.waiting ?? 0) > 0 && <div className="draw-x ml-0.5 h-full rounded-full border-[1.5px] border-dashed border-wait" style={{ width: `${((r.waiting ?? 0) / max) * 100}%`, "--i": i + 0.5 } as React.CSSProperties} />}
            </div>
            {r.meta && <p className="mt-1 truncate text-[max(12px,0.75rem)] text-faint">{r.meta}</p>}
          </>
        );
        return <li key={r.key}>{r.href ? <Link href={r.href} className="-mx-2 block rounded-lg px-2 py-1 transition hover:bg-hover/60">{body}</Link> : <div className="py-1">{body}</div>}</li>;
      })}
    </ul>
  );
}

/** A small figure with its label, for the side of a chart card. */
export function Figure({ value, label, tone, hint }: { value: React.ReactNode; label: string; tone?: "ok" | "wait"; hint?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className={cn("text-[1.375rem] leading-none font-semibold tracking-[-0.02em] tabular-nums", tone === "ok" ? "text-ok" : tone === "wait" ? "text-wait" : "text-text")}>{typeof value === "number" ? <CountUp to={value} /> : value}</p>
      <p className="mt-1.5 text-[max(12px,0.75rem)] text-muted">{label}</p>
      {hint && <p className="mt-0.5 text-[11.5px] text-faint">{hint}</p>}
    </div>
  );
}
