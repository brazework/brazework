// What Torch found when it checked a milestone (lib/torch-check.ts), as stored in torch_checks.found and
// shown on the milestone, the sign page and the proof card. Plain data: no model, no database.

export type Seen = "yes" | "partly" | "no";
export type Checked = {
  /** The claim in checkable pieces, and what the evidence shows of each. */
  claims: { claim: string; seen: Seen; where: string; saw: string }[];
  /** Each thing Torch read, and what it shows. */
  read: { what: string; shows: string }[];
  /** What nothing attached shows. */
  missing: string[];
  /** One line for the record. */
  line: string;
  /** What was put in front of Torch. */
  counts: { photos: number; links: number; github: boolean };
  checked_at?: string;
};

const clean = (s: unknown, max: number) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim().slice(0, max) : "");

export function parseTorchCheck(raw: string | null, counts: Checked["counts"]): Checked | null {
  if (!raw) return null;
  let j: Record<string, unknown>;
  try { j = JSON.parse(raw); } catch { return null; }
  const claims = (Array.isArray(j.claims) ? j.claims : []).slice(0, 5).map((c) => {
    const x = (c ?? {}) as Record<string, unknown>, seen = x.seen === "yes" || x.seen === "partly" ? x.seen : "no";
    return { claim: clean(x.claim, 160), seen: seen as Seen, where: clean(x.where, 80), saw: clean(x.saw, 240) };
  }).filter((c) => c.claim);
  const read = (Array.isArray(j.read) ? j.read : []).slice(0, 8).map((r) => { const x = (r ?? {}) as Record<string, unknown>; return { what: clean(x.what, 80), shows: clean(x.shows, 200) }; }).filter((r) => r.what);
  const missing = (Array.isArray(j.missing) ? j.missing : []).slice(0, 6).map((s) => clean(s, 140)).filter(Boolean);
  const line = clean(j.line, 220);
  if (!claims.length || !line) return null;
  return { claims, read, missing, line, counts };
}

/** "Torch saw 2 of 3 claims", for a row. */
export function checkedSummary(c: Checked): string {
  const yes = c.claims.filter((x) => x.seen === "yes").length, partly = c.claims.filter((x) => x.seen === "partly").length, n = c.claims.length;
  if (yes === n) return n === 1 ? "Torch saw it in the evidence" : `Torch saw all ${n} claims in the evidence`;
  if (!yes && !partly) return "Torch couldn't see it in the evidence";
  return `Torch saw ${yes}${partly ? ` (and ${partly} in part)` : ""} of ${n} claims`;
}
