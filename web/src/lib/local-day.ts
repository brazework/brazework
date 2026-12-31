// The member's own calendar day as YYYY-MM-DD (Linear BRA-106). `new Date().toISOString().slice(0, 10)`
// is the UTC day, which in US evenings is already tomorrow, so a milestone logged at 8pm Eastern was
// dated the next day. Use this for every date a member picks or sees as "today" in the browser.
export function localDay(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** The day `n` days after `d` on the local calendar (negative goes back). */
export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/**
 * For a server that receives a member's localDay(): whether it can be "today" somewhere, meaning within
 * one day of the server's UTC date. Anything else (an old tab, a typo, a forged request) is ignored and
 * the server's own date is used.
 */
export function plausibleToday(day: unknown, now: Date = new Date()): day is string {
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const t = Date.parse(`${day}T00:00:00Z`);
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== day) return false;
  return Math.abs(t - Date.parse(`${now.toISOString().slice(0, 10)}T00:00:00Z`)) <= 86_400_000;
}
