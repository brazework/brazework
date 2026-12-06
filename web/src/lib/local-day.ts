// The member's own calendar day as YYYY-MM-DD (Linear BRA-106). `new Date().toISOString().slice(0, 10)`
// is the UTC day, which in US evenings is already tomorrow, so a milestone logged at 8pm Eastern was
// dated the next day. Use this for every date a member picks or sees as "today" in the browser.
export function localDay(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
