// A list of dated things grouped by day for an activity feed (BRA-79, school/student-home.tsx):
// "Today", "Yesterday", then the date, newest first. Days are UTC, like the rest of the record.

export type Activity = { id: string; title: string; where: string; status: string; at: string; href: string };

/** Rows grouped under Today, Yesterday, or the date, newest first. */
export function groupByDay(rows: Activity[], now: number): [string, Activity[]][] {
  const key = (t: number) => new Date(t).toISOString().slice(0, 10);
  const today = key(now), yesterday = key(now - 86_400_000);
  const out = new Map<string, Activity[]>();
  for (const r of [...rows].sort((a, b) => b.at.localeCompare(a.at))) {
    const k = key(Date.parse(r.at));
    const label = k === today ? "Today" : k === yesterday ? "Yesterday" : new Date(`${k}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
    out.set(label, [...(out.get(label) ?? []), r]);
  }
  return [...out];
}
