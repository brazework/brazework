// What a company agrees to pay when it hires someone it met here (supabase/hiring-loop.sql, which writes the terms and keeps
// what was agreed). Pure: the words around the amounts.
export type HireTerms = { fee_first: number; fee_experienced: number; lines: string[]; agreed_name: string | null; agreed_role: string | null; agreed_at: string | null };
export type HireLevel = "first" | "experienced";
export const LEVEL: Record<HireLevel, string> = { first: "Internship or first job", experienced: "More experience" };
export const dollars = (n: number) => `$${n.toLocaleString("en-US")}`;

/** Where a hire's fee stands, as the company reads it. */
export function feeSays(h: { state: string; fee: number | null }): string {
  const amount = h.fee ? dollars(h.fee) : "";
  if (h.state === "waived") return "Nothing to pay";
  if (h.state === "paid") return amount ? `${amount}, paid` : "Paid";
  if (h.state === "invoiced") return amount ? `Invoice sent for ${amount}` : "Invoice sent";
  return amount ? `${amount}. We'll send the invoice` : "Which one is it?";
}
