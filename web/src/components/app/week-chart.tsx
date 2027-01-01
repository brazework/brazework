"use client";
import { X } from "lucide-react";
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { cn } from "@/lib/forge";
import { weekOf, type Week } from "@/lib/weekly";

// Signed (and waiting) work per week, as stacked columns (components/app/charts.tsx has the rest).
// Colour means proof: solid green is signed, dashed amber is waiting. Hover or focus a week for its
// numbers. Given `entries`, a week is a button: it opens that week's work underneath, each piece linked
// to where it lives (its project, its class, its proof), and the other weeks step back. Bars draw in
// once inside a ChartCard (DrawIn). There's always a table for screen readers.

export type WeekEntry = {
  key: string;
  /** When it counts: signed work by when it was signed, waiting work by when it was asked. */
  at: string;
  title: string;
  meta?: string;
  href?: string;
  waiting?: boolean;
};

const fmtWeek = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const isoDay = (t: number) => new Date(t).toISOString().slice(0, 10);
const SHOW = 8;

export function WeekChart({ weeks, label, waiting = true, height = 132, entries }: { weeks: Week[]; label: string; waiting?: boolean; height?: number; entries?: WeekEntry[] }) {
  const [sel, setSel] = useState<string | null>(null);
  const panelId = useId();
  const byWeek = useMemo(() => {
    const m = new Map<string, WeekEntry[]>();
    for (const e of entries ?? []) {
      const t = Date.parse(e.at);
      if (!Number.isFinite(t) || (e.waiting && !waiting)) continue;
      const k = isoDay(weekOf(t));
      m.set(k, [...(m.get(k) ?? []), e]);
    }
    return m;
  }, [entries, waiting]);
  const total = weeks.reduce((n, w) => n + w.signed + (waiting ? w.waiting : 0), 0);
  if (!total) {
    return <p className="flex items-center justify-center rounded-lg border border-dashed border-line px-4 text-center text-[max(12px,0.8125rem)] text-muted" style={{ height }}>Nothing signed in the last {weeks.length} weeks yet. Signed work shows up here week by week.</p>;
  }
  const max = Math.max(1, ...weeks.map((w) => w.signed + (waiting ? w.waiting : 0)));
  // An even top, so the middle line is a whole number (0, 2, 4 rather than 0, 2, 3).
  const top = max <= 1 ? 1 : Math.ceil(max / 2) * 2;
  const chosen = sel ? weeks.find((w) => w.start === sel) ?? null : null;
  const list = sel ? [...(byWeek.get(sel) ?? [])].sort((a, b) => Number(!!a.waiting) - Number(!!b.waiting) || Date.parse(b.at) - Date.parse(a.at)) : [];
  const interactive = !!entries;

  return (
    <figure className="flex flex-1 flex-col" onKeyDown={(e) => { if (e.key === "Escape" && sel) { e.stopPropagation(); setSel(null); } }}>
      <div className="relative flex flex-1 items-end gap-1 pl-6 sm:gap-1.5" style={{ minHeight: height }} role={interactive ? "group" : "img"}
        aria-label={`${label}: ${weeks.reduce((n, w) => n + w.signed, 0)} signed over ${weeks.length} weeks${interactive ? ". Pick a week to see its work." : ""}`}>
        {[...new Set([0, Math.round(top / 2), top])].map((t) => (
          <div key={t} aria-hidden="true" className="pointer-events-none absolute inset-x-0 flex items-center" style={{ bottom: `${(t / top) * 100}%` }}>
            <span className="w-5 pr-1 text-right font-mono text-[10px] leading-none text-faint tabular-nums">{t}</span>
            <span className={cn("h-px flex-1", t ? "bg-line/60" : "bg-line")} />
          </div>
        ))}
        {weeks.map((w, i) => {
          const n = w.signed + (waiting ? w.waiting : 0);
          const on = sel === w.start;
          const last = i === weeks.length - 1;
          const says = `Week of ${fmtWeek(w.start)}: ${w.signed} signed${waiting && w.waiting ? `, ${w.waiting} waiting` : ""}`;
          const bars = (
            <span className="draw-y flex h-full w-full flex-col items-center justify-end" style={{ "--i": i } as React.CSSProperties}>
              {waiting && w.waiting > 0 && (
                <span className="block w-full max-w-7 rounded-t-[3px] border-[1.5px] border-b-0 border-dashed border-wait/80 bg-wait/5 transition-[height] duration-500 ease-[var(--ease)]" style={{ height: `${(w.waiting / top) * 100}%` }} />
              )}
              {w.signed > 0 && (
                <span className={cn("bar-ok block w-full max-w-7 transition-[height,filter,opacity] duration-500 ease-[var(--ease)] group-hover:brightness-110", waiting && w.waiting > 0 ? "" : "rounded-t-[3px]", last || on ? "opacity-100" : "opacity-85")} style={{ height: `${(w.signed / top) * 100}%` }} />
              )}
            </span>
          );
          const tip = (
            // Anchored to the near edge for the first and last bars, so it never runs off a phone's screen.
            <span aria-hidden="true" className={cn("pointer-events-none invisible absolute bottom-full z-10 mb-2 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] whitespace-nowrap opacity-0 shadow-[var(--shadow-float)] transition group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100", i < 2 ? "left-0" : i >= weeks.length - 3 ? "right-0" : "left-1/2 -translate-x-1/2")}>
              <span className="text-muted">Week of {fmtWeek(w.start)}</span>
              <span className="ml-2 font-medium text-ok tabular-nums">{w.signed} signed</span>
              {waiting && w.waiting > 0 && <span className="ml-2 font-medium text-wait tabular-nums">{w.waiting} waiting</span>}
            </span>
          );
          const cls = cn("group relative z-[1] flex h-full min-w-0 flex-1 flex-col items-center justify-end rounded-t-md outline-none transition-opacity duration-300 ease-[var(--ease)] focus-visible:bg-hover/60", sel && !on && "opacity-30");
          return interactive && n > 0 ? (
            <button key={w.start} type="button" aria-pressed={on} aria-controls={panelId} aria-label={says} onClick={() => setSel(on ? null : w.start)} className={cn(cls, "cursor-pointer")}>
              {bars}{tip}
              <span aria-hidden="true" className={cn("absolute -bottom-[7px] size-1 rounded-full bg-text transition-[opacity,transform] duration-300", on ? "scale-100 opacity-100" : "scale-0 opacity-0")} />
            </button>
          ) : (
            <div key={w.start} tabIndex={n ? 0 : -1} aria-hidden={interactive ? true : undefined} className={cls}>{bars}{tip}</div>
          );
        })}
      </div>
      <figcaption className="mt-2 flex items-center justify-between gap-3 pl-6 font-mono text-[10px] text-faint">
        <span>{fmtWeek(weeks[0].start)}</span>
        {interactive && !sel && <span className="font-sans text-[11px] max-sm:hidden">Pick a week to see its work</span>}
        <span>This week</span>
      </figcaption>

      {interactive && (
        // Opens under the chart: grid rows from 0fr to 1fr, so it grows to its own height.
        <div id={panelId} aria-live="polite" className={cn("grid transition-[grid-template-rows,opacity,margin] duration-300 ease-[var(--ease)]", chosen ? "mt-3 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
          <div className="min-h-0 overflow-hidden">
            {chosen && (
              <div key={chosen.start} className="rounded-lg border border-line bg-surface-2/50 p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[max(12px,0.7812rem)] font-medium text-text">
                    Week of {fmtWeek(chosen.start)}
                    <span className="ml-2 font-normal text-ok tabular-nums">{chosen.signed} signed</span>
                    {waiting && chosen.waiting > 0 && <span className="ml-2 font-normal text-wait tabular-nums">{chosen.waiting} waiting</span>}
                  </p>
                  <button type="button" onClick={() => setSel(null)} aria-label="Close this week" className="-m-1 grid size-7 place-items-center rounded-md text-muted transition hover:bg-hover hover:text-text"><X className="size-3.5" /></button>
                </div>
                {list.length ? (
                  <ul className="mt-2 flex flex-col">
                    {list.slice(0, SHOW).map((e, k) => {
                      const body = (
                        <>
                          <span aria-hidden="true" className={cn("mt-[5px] size-2 shrink-0 rounded-full", e.waiting ? "border-[1.5px] border-dashed border-wait" : "bg-ok")} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[max(12px,0.8125rem)] text-text">{e.title}</span>
                            {e.meta && <span className="block truncate text-[max(12px,0.75rem)] text-muted">{e.waiting ? "Waiting · " : ""}{e.meta}</span>}
                          </span>
                        </>
                      );
                      return (
                        <li key={e.key} className="week-item" style={{ "--i": k } as React.CSSProperties}>
                          {e.href
                            ? <Link href={e.href} className="-mx-1.5 flex items-start gap-2.5 rounded-md px-1.5 py-1.5 transition hover:bg-hover/70">{body}</Link>
                            : <div className="flex items-start gap-2.5 py-1.5">{body}</div>}
                        </li>
                      );
                    })}
                  </ul>
                ) : <p className="mt-2 text-[max(12px,0.7812rem)] text-muted">Nothing to list for this week.</p>}
                {list.length > SHOW && <p className="mt-1 text-[max(12px,0.75rem)] text-faint">And {list.length - SHOW} more this week</p>}
              </div>
            )}
          </div>
        </div>
      )}

      <table className="sr-only">
        <caption>{label}</caption>
        <thead><tr><th scope="col">Week of</th><th scope="col">Signed</th>{waiting && <th scope="col">Waiting</th>}</tr></thead>
        <tbody>{weeks.map((w) => <tr key={w.start}><th scope="row">{fmtWeek(w.start)}</th><td>{w.signed}</td>{waiting && <td>{w.waiting}</td>}</tr>)}</tbody>
      </table>
    </figure>
  );
}
