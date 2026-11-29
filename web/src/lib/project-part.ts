// A person's part on a project (supabase/project-roles.sql, Linear FIX-319): typed by hand, like
// "Suspension lead" or "Data analysis", never picked from a list. Separate from their access
// (admin / teammate / viewer). Pure, so the team list and the server actions clean it the same way.

export const PART_MAX = 60;

/** One line, single spaces, no spaces at the ends, at most PART_MAX characters ("" clears it). */
export function cleanPart(text: string): string {
  return String(text ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, PART_MAX).trim();
}
