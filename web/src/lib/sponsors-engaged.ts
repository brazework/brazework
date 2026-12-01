// "Sponsors engaged" on a class and a school (supabase/capstone-sponsors.sql, Linear BRA-32): each
// sponsor company, the projects it sponsors and the results its people signed. Only names and counts:
// a project's title is there only where the reader may already read that project. Pure, so it's
// unit-tested (tests/sponsors-engaged.test.ts).

export type ClassSponsorRow = { company: string; project_id: string | null; project: string | null; signed: number };
export type SponsorGroup = { company: string; projects: number; signed: number; named: { id: string; title: string }[] };

/** One group per company (case-insensitive, first spelling wins), most projects first. */
export function groupSponsors(rows: ClassSponsorRow[]): SponsorGroup[] {
  const by = new Map<string, SponsorGroup>();
  for (const r of rows) {
    const key = r.company.trim().toLowerCase();
    const g = by.get(key) ?? { company: r.company.trim(), projects: 0, signed: 0, named: [] };
    g.projects++;
    g.signed += r.signed;
    if (r.project_id && r.project) g.named.push({ id: r.project_id, title: r.project });
    by.set(key, g);
  }
  return [...by.values()].sort((a, b) => b.projects - a.projects || b.signed - a.signed || a.company.localeCompare(b.company));
}

/** "2 projects · 3 signed by sponsors" for a section's note. */
export function sponsorNote(groups: { projects: number; signed: number }[]): string {
  const projects = groups.reduce((n, g) => n + g.projects, 0);
  const signed = groups.reduce((n, g) => n + g.signed, 0);
  return `${projects} sponsored project${projects === 1 ? "" : "s"} · ${signed} signed by sponsors`;
}
