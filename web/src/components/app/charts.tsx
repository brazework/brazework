import Link from "next/link";
import { cn } from "@/lib/forge";
import type { Week } from "@/lib/school-analytics";

// The school portal's charts. Colour means proof and nothing else (docs/design/app.md): solid green
// is signed, dashed amber is waiting for a signature, ink is everything neutral. Server-rendered,
// no chart library: bars are boxes, the ring is one SVG circle. Every chart has a table for screen
// readers and says plainly when there's nothing to draw yet.

const fmtWeek = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** A card to hold one chart: a quiet title, an optional figure on the right, the chart. */
export function ChartCard({ title, aside, children, className, id }: { title: string; aside?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} aria-label={title} className={cn("panel-raised flex min-w-0 scroll-mt-24 flex-col rounded-xl p-4 sm:p-5", className)}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="text-[13px] font-medium text-text-2">{title}</h3>
        {aside && <div className="shrink-0 text-[12px] text-muted">{aside}</div>}
      </div>
      <div className="flex flex-1 flex-col">{children}</div>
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

/** Signed (and waiting) per week, as stacked columns. Hover or focus a week for its numbers. */
export function WeekChart({ weeks, label, waiting = true, height = 132 }: { weeks: Week[]; label: string; waiting?: boolean; height?: number }) {
  const total = weeks.reduce((n, w) => n + w.signed + (waiting ? w.waiting : 0), 0);
  if (!total) {
    return <p className="flex items-center justify-center rounded-lg border border-dashed border-line px-4 text-center text-[13px] text-muted" style={{ height }}>Nothing signed in the last {weeks.length} weeks yet. Signed work shows up here week by week.</p>;
  }
  const max = Math.max(1, ...weeks.map((w) => w.signed + (waiting ? w.waiting : 0)));
  // An even top, so the middle line is a whole number (0, 2, 4 rather than 0, 2, 3).
  const top = max <= 1 ? 1 : Math.ceil(max / 2) * 2;
  return (
    <figure className="flex flex-1 flex-col">
      <div className="relative flex flex-1 items-end gap-1 pl-6 sm:gap-1.5" style={{ minHeight: height }} role="img" aria-label={`${label}: ${weeks.reduce((n, w) => n + w.signed, 0)} signed over ${weeks.length} weeks`}>
        {[...new Set([0, Math.round(top / 2), top])].map((t) => (
          <div key={t} aria-hidden="true" className="pointer-events-none absolute inset-x-0 flex items-center" style={{ bottom: `${(t / top) * 100}%` }}>
            <span className="w-5 pr-1 text-right font-mono text-[10px] leading-none text-faint tabular-nums">{t}</span>
            <span className={cn("h-px flex-1", t ? "bg-line/60" : "bg-line")} />
          </div>
        ))}
        {weeks.map((w, i) => {
          const last = i === weeks.length - 1;
          return (
            <div key={w.start} tabIndex={0} className="group relative z-[1] flex h-full flex-1 flex-col items-center justify-end outline-none">
              {waiting && w.waiting > 0 && (
                <div className="w-full max-w-7 rounded-t-[3px] border-[1.5px] border-b-0 border-dashed border-wait/80 bg-wait/5" style={{ height: `${(w.waiting / top) * 100}%` }} />
              )}
              {w.signed > 0 && (
                <div className={cn("bar-ok w-full max-w-7 transition group-hover:brightness-110", waiting && w.waiting > 0 ? "" : "rounded-t-[4px]", last ? "opacity-100" : "opacity-85")} style={{ height: `${(w.signed / top) * 100}%` }} />
              )}
              {/* Anchored to the near edge for the first and last bars, so it never runs off a phone's screen. */}
              <div className={cn("pointer-events-none invisible absolute bottom-full z-10 mb-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] whitespace-nowrap opacity-0 shadow-[var(--shadow-float)] transition group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100", i < 2 ? "left-0" : i >= weeks.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2")}>
                <span className="text-muted">Week of {fmtWeek(w.start)}</span>
                <span className="ml-2 font-medium text-ok tabular-nums">{w.signed} signed</span>
                {waiting && w.waiting > 0 && <span className="ml-2 font-medium text-wait tabular-nums">{w.waiting} waiting</span>}
              </div>
            </div>
          );
        })}
      </div>
      <figcaption className="mt-2 flex items-center justify-between gap-3 pl-6 font-mono text-[10px] text-faint">
        <span>{fmtWeek(weeks[0].start)}</span>
        <span>This week</span>
      </figcaption>
      <table className="sr-only">
        <caption>{label}</caption>
        <thead><tr><th scope="col">Week of</th><th scope="col">Signed</th>{waiting && <th scope="col">Waiting</th>}</tr></thead>
        <tbody>{weeks.map((w) => <tr key={w.start}><th scope="row">{fmtWeek(w.start)}</th><td>{w.signed}</td>{waiting && <td>{w.waiting}</td>}</tr>)}</tbody>
      </table>
    </figure>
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
        {share > 0 && <circle cx="50" cy="50" r={r} fill="none" stroke={`url(#${gid})`} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${Math.max(share * c - 0.01, 0.01)} ${c}`} />}
        <text x="50" y="50" textAnchor="middle" dominantBaseline="central" transform="rotate(90 50 50)" className="fill-text font-semibold tabular-nums" style={{ fontSize: 22, letterSpacing: "-0.02em" }}>{Math.round(share * 100)}%</text>
      </svg>
      <div className="min-w-0">
        <p className="text-[13.5px] font-medium text-text">{label}</p>
        <p className="mt-0.5 text-[12.5px] text-muted tabular-nums">{part} of {whole}</p>
        {sub && <p className="mt-1 text-[12px] text-faint">{sub}</p>}
      </div>
    </div>
  );
}

export type BarRow = { key: string; label: React.ReactNode; meta?: React.ReactNode; signed: number; waiting?: number; href?: string };

/** One row per class, group or person: a bar of signed work, with what waits stacked after it. */
export function BarList({ rows, label, empty }: { rows: BarRow[]; label: string; empty?: string }) {
  if (!rows.length) return <p className="text-[13px] text-muted">{empty ?? "Nothing to show yet."}</p>;
  const max = Math.max(1, ...rows.map((r) => r.signed + (r.waiting ?? 0)));
  return (
    <ul aria-label={label} className="flex flex-col gap-3">
      {rows.map((r) => {
        const body = (
          <>
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-[13px] font-medium text-text">{r.label}</span>
              <span className="shrink-0 text-[12px] text-muted tabular-nums">
                <span className="text-ok">{r.signed} signed</span>{r.waiting ? <span className="text-wait"> · {r.waiting} waiting</span> : null}
              </span>
            </div>
            <div className="week-off mt-1.5 flex h-2 overflow-hidden rounded-full" aria-hidden="true">
              {r.signed > 0 && <div className="bar-ok h-full rounded-full" style={{ width: `${(r.signed / max) * 100}%` }} />}
              {(r.waiting ?? 0) > 0 && <div className="ml-0.5 h-full rounded-full border-[1.5px] border-dashed border-wait" style={{ width: `${((r.waiting ?? 0) / max) * 100}%` }} />}
            </div>
            {r.meta && <p className="mt-1 truncate text-[12px] text-faint">{r.meta}</p>}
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
      <p className={cn("text-[22px] leading-none font-semibold tracking-[-0.02em] tabular-nums", tone === "ok" ? "text-ok" : tone === "wait" ? "text-wait" : "text-text")}>{value}</p>
      <p className="mt-1.5 text-[12px] text-muted">{label}</p>
      {hint && <p className="mt-0.5 text-[11.5px] text-faint">{hint}</p>}
    </div>
  );
}
