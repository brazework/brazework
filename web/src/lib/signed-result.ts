import { roleLabel } from "@/lib/verify-public";

// One signed result, read the same way in School, Record and Talent (BRA-100): what was achieved, who
// signed it and in what role, and when. Pure, so the wording is tested (tests/signed-result.test.ts).
// The card that draws it is components/app/signed-result.tsx.

// The roles a signature carries. The evidence export says "faculty", "officer" or "sponsor"; a
// milestone's reviewer_role is the signer's role where they signed ("professor", "club president"…).
const EXPORT_ROLES: Record<string, string> = { faculty: "Faculty", officer: "Club officer", sponsor: "Sponsor" };

// A signature in a class carries the signer's role in that class (verification.sql: my_role): its
// professor is the class's owner or admin, a teaching assistant its moderator. Read as a club's, an
// owner would be a "club president", which a professor isn't.
const CLASS_ROLES: Record<string, string> = { owner: "Faculty", admin: "Faculty", moderator: "Teaching assistant" };

/** The signer's role in a few words, capitalised: "Faculty", "Club president", "Teaching assistant".
 *  `inClass`: it was signed in a class, so a class role reads as faculty, never as a club's. */
export function signerRole(role: string | null | undefined, inClass = false): string {
  const r = (role ?? "").trim().toLowerCase();
  if (!r) return "";
  const words = (inClass ? CLASS_ROLES[r] : undefined) ?? EXPORT_ROLES[r] ?? roleLabel(r);
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Which of these groups were classes, so someone who signed there reads as faculty (classes went away, their signatures didn't). */
export async function classesAmong(supabase: { from: (t: "communities") => unknown }, ids: (string | null | undefined)[]): Promise<Set<string>> {
  const some = [...new Set(ids.filter((x): x is string => !!x))];
  if (!some.length) return new Set();
  const q = supabase.from("communities") as { select: (c: string) => { eq: (a: string, b: string) => { in: (a: string, b: string[]) => PromiseLike<{ data: { id: string }[] | null }> } } };
  const { data } = await q.select("id").eq("type", "class").in("id", some);
  return new Set((data ?? []).map((c) => c.id));
}

/** A signature's date, "Dec 2, 2026", from a day ("2026-12-02") or a timestamp. Empty when there's none. */
export function signedOn(at: string | null | undefined): string {
  if (!at) return "";
  const d = new Date(at.length === 10 ? `${at}T12:00:00Z` : at);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** The line under a signature: "Signed by Elena Ruiz · Faculty · Dec 2, 2026". */
export function signedByLine(signer: string | null | undefined, role?: string | null, at?: string | null): string {
  return [`Signed by ${signer?.trim() || "an officer"}`, signerRole(role), signedOn(at)].filter(Boolean).join(" · ");
}

/** Where a recruiter checks one result: its public verify page (supabase/verify-links.sql). That page
 *  shows it only while it's signed and its owner keeps it and its project public, and never shows
 *  evidence the owner kept private (files, videos, club events: only counted). */
export const evidenceHref = (milestoneId: string) => `/v/${encodeURIComponent(milestoneId)}`;
