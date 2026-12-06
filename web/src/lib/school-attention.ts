// Which classes need attention, for the people who run a school (BRA-100). From the school's totals
// only (school_overview), never the work itself: a class's projects, its signed work, and how many
// teams' results the professor has signed at the end (class-signoffs.sql, BRA-9). Each class project
// ends in one result the professor signs; the ones not yet signed are the results awaiting signatures.
// Pure, so it's tested (tests/school-attention.test.ts).

export type ClassTotals = { id: string; name: string; term: string; members: number; projects: number; verified: number; plans_signed?: number; results_signed?: number };
export type Attention = ClassTotals & { awaiting: number; reason: string };

/** Classes that need someone's attention, most first: results not yet signed at the end, a class with
 *  projects and nothing signed, or a class with students and no project yet. On-track classes are left out. */
export function classesNeedingAttention(rows: readonly ClassTotals[]): Attention[] {
  const out: Attention[] = [];
  for (const c of rows) {
    const students = Math.max(0, c.members - 1);
    // Where the database has class sign-offs, a project's result is awaiting until the professor signs it.
    const awaiting = c.results_signed === undefined ? 0 : Math.max(0, c.projects - c.results_signed);
    let reason = "";
    if (awaiting > 0) reason = `${awaiting} ${awaiting === 1 ? "team result" : "team results"} not signed at the end yet`;
    else if (c.projects > 0 && c.verified === 0) reason = "Projects started, nothing signed yet";
    else if (c.projects === 0 && students > 0) reason = "No class project yet";
    if (reason) out.push({ ...c, awaiting, reason });
  }
  const weight = (a: Attention) => (a.awaiting > 0 ? 2 : a.projects > 0 ? 1 : 0);
  return out.sort((a, b) => weight(b) - weight(a) || b.awaiting - a.awaiting || a.name.localeCompare(b.name));
}

/** All the results awaiting a signature at the end, across these classes. */
export const awaitingTotal = (rows: readonly Attention[]) => rows.reduce((n, r) => n + r.awaiting, 0);
