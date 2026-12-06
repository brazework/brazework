// The proof graph's trend line (components/profile/proof-graph.tsx): signed results added up over
// time, like a balance. Pure, so it's tested (tests/proof-trend.test.ts).
import type { ProofFacts } from "@/lib/proof-graph";

export type TrendPoint = { day: string; total: number };
export type Trend = { points: TrendPoint[]; total: number; recent: number; undated: number };

const DAY = 86_400_000;

/** One point per day something was signed, counting up; results with no date are counted from the start. */
export function proofTrend(facts: ProofFacts, today = new Date(), recentDays = 90): Trend {
  const days = new Map<string, number>();
  let undated = 0;
  for (const p of facts) for (const m of p.milestones) {
    const d = m.achieved_on?.slice(0, 10);
    if (d && /^\d{4}-\d{2}-\d{2}$/.test(d)) days.set(d, (days.get(d) ?? 0) + 1);
    else undated++;
  }
  const sorted = [...days.entries()].sort(([a], [b]) => a.localeCompare(b));
  let total = undated;
  const points = sorted.map(([day, n]) => ({ day, total: (total += n) }));
  const since = new Date(today.getTime() - recentDays * DAY).toISOString().slice(0, 10);
  const recent = sorted.filter(([d]) => d >= since).reduce((s, [, n]) => s + n, 0);
  return { points, total, recent, undated };
}

export type Plot = { line: string; area: string; dots: { x: number; y: number; day: string; total: number }[]; ticks: { x: number; label: string }[]; grid: number[] };

/**
 * The drawing: a smooth line that never overshoots (monotone, so a running total never dips) and the
 * area under it, in a w×h box with `pad` room at the top. A record with a single day starts from zero
 * a month earlier, so there's still a line.
 */
export function plotTrend(t: Trend, w: number, h: number, pad = 12): Plot | null {
  if (!t.points.length) return null;
  const pts = t.points.length === 1
    ? [{ day: shift(t.points[0].day, -30), total: t.undated }, t.points[0]]
    : t.undated ? [{ day: shift(t.points[0].day, -14), total: t.undated }, ...t.points] : [{ day: shift(t.points[0].day, -14), total: 0 }, ...t.points];
  const t0 = Date.parse(pts[0].day), t1 = Date.parse(pts[pts.length - 1].day);
  const max = Math.max(1, ...pts.map((p) => p.total));
  const top = niceCeil(max);
  const X = (d: string) => (t1 === t0 ? w : ((Date.parse(d) - t0) / (t1 - t0)) * w);
  const Y = (v: number) => pad + (1 - v / top) * (h - pad);
  const xy = pts.map((p) => [X(p.day), Y(p.total)] as const);
  const line = monotonePath(xy);
  const area = `${line} L${r(xy[xy.length - 1][0])},${h} L${r(xy[0][0])},${h} Z`;
  const dots = pts.slice(1).map((p) => ({ x: r(X(p.day)), y: r(Y(p.total)), day: p.day, total: p.total }));
  const ticks = [pts[0].day, pts[Math.floor((pts.length - 1) / 2)].day, pts[pts.length - 1].day]
    .filter((d, i, a) => a.indexOf(d) === i)
    .map((d) => ({ x: r(X(d)), label: monthLabel(d) }))
    .filter((tk, i, a) => a.findIndex((o) => o.label === tk.label) === i);
  const grid = [0.25, 0.5, 0.75].map((f) => r(pad + f * (h - pad)));
  return { line, area, dots, ticks, grid };
}

function monotonePath(p: readonly (readonly [number, number])[]): string {
  const n = p.length;
  if (n < 2) return `M${r(p[0][0])},${r(p[0][1])}`;
  const dx = (i: number) => p[i + 1][0] - p[i][0];
  const s = (i: number) => (dx(i) === 0 ? 0 : (p[i + 1][1] - p[i][1]) / dx(i));
  const m: number[] = [];
  for (let i = 0; i < n; i++) {
    if (i === 0) m.push(s(0));
    else if (i === n - 1) m.push(s(n - 2));
    else { const a = s(i - 1), b = s(i); m.push(a * b <= 0 ? 0 : (3 * (dx(i - 1) + dx(i))) / ((2 * dx(i) + dx(i - 1)) / a + (dx(i) + 2 * dx(i - 1)) / b)); }
  }
  let d = `M${r(p[0][0])},${r(p[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx(i) / 3;
    d += ` C${r(p[i][0] + h)},${r(p[i][1] + m[i] * h)} ${r(p[i + 1][0] - h)},${r(p[i + 1][1] - m[i + 1] * h)} ${r(p[i + 1][0])},${r(p[i + 1][1])}`;
  }
  return d;
}

const r = (v: number) => Math.round(v * 10) / 10;
const shift = (day: string, days: number) => new Date(Date.parse(day) + days * DAY).toISOString().slice(0, 10);
function niceCeil(v: number): number {
  const steps = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const mag = 10 ** Math.floor(Math.log10(v));
  return (steps.find((s) => s * mag >= v * 1.15) ?? 10) * mag;
}
export function monthLabel(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}
