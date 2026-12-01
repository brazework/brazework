// Numbers behind the school portal's charts (dean, faculty, students). Pure, so they're tested
// (tests/school-analytics.test.ts). Weeks start on Monday in UTC, like the rest of Brazework.

export type Week = { start: string; signed: number; waiting: number };
export type Mark = { status: string; created_at: string; reviewed_at?: string | null };

const DAY = 86_400_000;

/** Monday 00:00 UTC of the week holding `t`. */
export function weekOf(t: number): number {
  const d = new Date(t);
  const day = (d.getUTCDay() + 6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day);
}

/** The last `n` weeks, oldest first, each with what was signed in it and what was asked in it and still waits. */
export function weekly(marks: Mark[], now: number, n = 12): Week[] {
  const last = weekOf(now);
  const weeks: Week[] = Array.from({ length: n }, (_, i) => ({ start: new Date(last - (n - 1 - i) * 7 * DAY).toISOString().slice(0, 10), signed: 0, waiting: 0 }));
  const at = (t: number) => {
    const i = n - 1 - Math.round((last - weekOf(t)) / (7 * DAY));
    return i >= 0 && i < n ? weeks[i] : null;
  };
  for (const m of marks) {
    if (m.status === "verified" && m.reviewed_at) { const w = at(Date.parse(m.reviewed_at)); if (w) w.signed++; }
    else if (m.status === "pending" || m.status === "disputed") { const w = at(Date.parse(m.created_at)); if (w) w.waiting++; }
  }
  return weeks;
}

/** Signed dates only (the school's evidence export has no requests): one series. */
export function weeklySigned(dates: (string | null | undefined)[], now: number, n = 12): Week[] {
  return weekly(dates.filter((d): d is string => !!d).map((d) => ({ status: "verified", created_at: d, reviewed_at: d })), now, n);
}

/** Median hours from asking to signed, over signed work that has both times; null with none. */
export function medianHoursToSign(marks: Mark[]): number | null {
  const hours = marks
    .filter((m) => m.status === "verified" && m.reviewed_at)
    .map((m) => (Date.parse(m.reviewed_at!) - Date.parse(m.created_at)) / 3_600_000)
    .filter((h) => Number.isFinite(h) && h >= 0)
    .sort((a, b) => a - b);
  if (!hours.length) return null;
  const mid = Math.floor(hours.length / 2);
  return hours.length % 2 ? hours[mid] : (hours[mid - 1] + hours[mid]) / 2;
}

/** "45 min", "5 h", "2.5 days". */
export function fmtHours(h: number | null): string {
  if (h === null) return "–";
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
  if (h < 48) return `${Math.round(h)} h`;
  const d = h / 24;
  return `${d < 10 ? Math.round(d * 10) / 10 : Math.round(d)} days`;
}

/** Weeks in a row, ending this week or last, with something signed. */
export function signedStreak(weeks: Week[]): number {
  let i = weeks.length - 1;
  if (i >= 0 && !weeks[i].signed) i--; // this week isn't over: a streak through last week still counts
  let n = 0;
  for (; i >= 0 && weeks[i].signed > 0; i--) n++;
  return n;
}

/** This week against the average of the weeks before it, as a short hint: "+3 signed this week", "1 waiting this week". */
export function weekHint(weeks: Week[]): string {
  if (!weeks.length) return "";
  const { signed, waiting } = weeks[weeks.length - 1];
  return signed ? `+${signed} signed this week` : waiting ? `${waiting} waiting this week` : "Nothing signed yet this week";
}

/** Share as a whole percent, 0 when there's nothing to divide by. */
export const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
