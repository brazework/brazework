// The signing rate on the admin page (supabase/signing-rate.sql, admin_signing_rate(), Linear BRA-114):
// of the asks to sign a result, what share were signed within 7 days, and how fast. Turned into rows
// here, pure, so the arithmetic is tested (tests/signing-rate.test.ts).

export type RateStats = {
  asked: number; signed: number; signed_7d: number; declined: number; expired: number; open: number;
  settled: number; median_hours: number | null;
};
export type SigningRate = { days: number; enough: number; current: Partial<Record<Who, RateStats>>; prior: Partial<Record<Who, RateStats>> };
export type Who = "all" | "person" | "professor" | "club";

export const WHO_LABEL: Record<Who, string> = { all: "Every ask", person: "A person, by email", professor: "A professor", club: "A club" };

export type RateRow = {
  who: Who; label: string; asked: number; rate: string; trend: string; median: string;
  declined: number; expired: number; open: number; thin: boolean;
};

/** Share signed within 7 days, of the asks old enough to have had 7 days (or already signed). */
export function rate7(s: RateStats | undefined): number | null {
  if (!s || !s.settled) return null;
  return Math.round((s.signed_7d / s.settled) * 100);
}

/** "3 h", "2.5 d", "–". */
export function duration(hours: number | null | undefined): string {
  if (hours == null) return "–";
  if (hours < 48) return `${Math.round(hours * 10) / 10} h`;
  return `${Math.round((hours / 24) * 10) / 10} d`;
}

/** The change in points from the 30 days before: "+12 pts", "−5 pts", "0 pts", or "–" when either has nothing. */
export function trend(cur: number | null, prev: number | null): string {
  if (cur == null || prev == null) return "–";
  const d = cur - prev;
  return d > 0 ? `+${d} pts` : d < 0 ? `−${Math.abs(d)} pts` : "0 pts";
}

/** One row per kind of ask that has any, "Every ask" first. Thin: fewer settled asks than `enough`. */
export function rateRows(m: SigningRate): RateRow[] {
  const order: Who[] = ["all", "person", "professor", "club"];
  return order.flatMap((who) => {
    const s = m.current[who];
    const p = m.prior[who];
    if (!s?.asked && who !== "all") return [];
    const r = rate7(s);
    return [{
      who, label: WHO_LABEL[who], asked: s?.asked ?? 0,
      rate: r == null ? "–" : `${r}%`, trend: trend(r, rate7(p)), median: duration(s?.median_hours),
      declined: s?.declined ?? 0, expired: s?.expired ?? 0, open: s?.open ?? 0,
      thin: (s?.settled ?? 0) < m.enough,
    }];
  });
}

/** The line under the panel: plain about whether the number means anything yet. */
export function rateVerdict(m: SigningRate): string {
  const all = m.current.all;
  const settled = all?.settled ?? 0;
  if (!all?.asked) return `No asks to sign in the last ${m.days} days yet.`;
  if (settled < m.enough) return `Too little to go on: ${settled} ask${settled === 1 ? "" : "s"} old enough to judge, and it takes ${m.enough} before this rate means much.`;
  return `${rate7(all)}% of asks were signed within 7 days, over ${settled} asks in the last ${m.days} days.`;
}
