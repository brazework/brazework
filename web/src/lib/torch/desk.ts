import { KINDS, type Kind } from "./brief";

// The company's desk, as plain rules: whose interview is next, the one thing to do about each candidate,
// and what the team's own marks add up to. Pure, so it's tested (tests/torch-brief.test.ts).
export type DeskRow = {
  id: string; email: string; role_id: string; role_title: string; status: string; result: string | null; title: string; answers: (boolean | null)[];
  has_brief: boolean; marked: number; meets_at: string | null; created_at: string; reported_at: string | null;
};
export type KindStat = { kind: string; asked: number; held_up: number; partly: number; did_not: number };

/** The moment a page is being read, for the rules below. */
export const readAt = () => Date.now();

const CALL = 30 * 60_000; // still "next" for the first half hour of the call
const at = (r: DeskRow) => (r.meets_at ? Date.parse(r.meets_at) : null);
const past = (r: DeskRow, now: number) => { const t = at(r); return t !== null && t + CALL < now; };

export function stepOf(r: DeskRow, now: number): { id: "mark" | "read" | "wait" | "done"; label: string; do: boolean } {
  if (r.status !== "reported") return { id: "wait", label: "Waiting", do: false };
  if (!r.has_brief) return { id: "read", label: "Read the report", do: true };
  if (r.marked >= 2) return { id: "done", label: "Marked", do: false };
  if (r.marked > 0 || past(r, now)) return { id: "mark", label: "Mark answers", do: true };
  return { id: "read", label: "Read the brief", do: true };
}

/** What needs doing first: calls to mark, then briefs to read. Then everyone we're waiting on. In each, the
 *  soonest interview leads. A brief that's ready is never below someone who hasn't answered yet. */
export function deskOrder(rows: DeskRow[], now: number): DeskRow[] {
  const rank = (r: DeskRow) => { const s = stepOf(r, now).id; return s === "mark" ? 0 : s === "read" ? 1 : s === "wait" && r.status !== "expired" ? 2 : 3; };
  const soon = (r: DeskRow) => { const k = rank(r); return (k === 1 || k === 2) && at(r) !== null && !past(r, now) ? at(r)! : Infinity; };
  const newest = (r: DeskRow) => Date.parse(r.reported_at ?? r.created_at);
  return [...rows].sort((a, b) => rank(a) - rank(b) || (soon(a) === soon(b) ? 0 : soon(a) - soon(b)) || newest(b) - newest(a));
}

/** The one on the bench: the soonest interview still to come, or else the newest brief nobody has marked. */
export function nextUp(rows: DeskRow[], now: number): DeskRow | null {
  const soon = rows.filter((r) => at(r) !== null && !past(r, now) && r.status !== "expired" && r.marked < 2).sort((a, b) => at(a)! - at(b)!)[0];
  return soon ?? rows.filter((r) => r.has_brief && r.marked === 0 && !past(r, now)).sort((a, b) => Date.parse(b.reported_at!) - Date.parse(a.reported_at!))[0] ?? null;
}

/** Counts in words. Never a rate until there's enough to mean something, and never about a person. */
export function toldYou(stats: KindStat[]) {
  return stats.filter((s) => s.asked > 0 && s.kind in KINDS).map((s) => ({
    ...s, label: KINDS[s.kind as Kind],
    line: [s.held_up && `${s.held_up} held up`, s.partly && `${s.partly} partly`, s.did_not && `${s.did_not} didn't`].filter(Boolean).join(", ") + (s.asked < 10 ? ". Too few to learn from yet." : "."),
  }));
}
