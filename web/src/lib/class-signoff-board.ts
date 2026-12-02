// How a class project's two signatures read in a line (supabase/class-signoffs.sql class_signoff_board,
// Linear BRA-9): the plan at the start, the result at the end, with who signed and when. Pure, so it's
// unit-tested (tests/class-signoffs.test.ts).

export type BoardRow = {
  project_id: string; project: string;
  plan_state: "none" | "asked" | "signed" | "declined" | "expired" | "withdrawn"; plan_signer: string; plan_signed_at: string | null;
  results_signed: number; results_waiting: number; result_signer: string; result_signed_at: string | null;
};

export const shortDay = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : "");

export function signoffLine(r: BoardRow): string {
  const plan = r.plan_state === "signed" ? `Plan signed by ${r.plan_signer}, ${shortDay(r.plan_signed_at)}`
    : r.plan_state === "asked" ? "Plan waiting for the professor"
    : "Plan not signed yet";
  const result = r.results_signed > 0 ? `${r.results_signed === 1 ? "result" : `${r.results_signed} results`} signed by ${r.result_signer}, ${shortDay(r.result_signed_at)}`
    : r.results_waiting > 0 ? `${r.results_waiting === 1 ? "a result" : `${r.results_waiting} results`} waiting`
    : "result not signed yet";
  return `${plan} · ${result}`;
}

/** The counts for the section's note: how many plans are signed and how many projects were signed at the end. */
export function signoffCounts(rows: BoardRow[]) {
  return { plans: rows.filter((r) => r.plan_state === "signed").length, ends: rows.filter((r) => r.results_signed > 0).length };
}

/** The evidence export's "Class sign-off" column (school_evidence's signoff): which signature a row is. */
export function signoffLabel(v: string | null | undefined): string {
  return v === "plan" ? "Plan, signed at the start" : v === "result" ? "Result, signed at the end" : "";
}
