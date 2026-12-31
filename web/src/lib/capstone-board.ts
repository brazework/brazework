import type { BoardRow } from "@/lib/class-signoff-board";

// The capstone view on the school portal (/school?tab=capstone): for each class, each team's project
// with the professor's signature on its plan and its result, and the company sponsoring it. It joins two
// reads the database already allows (supabase/class-signoffs.sql class_signoff_board and
// supabase/capstone-sponsors.sql class_sponsors): the class's members and the school's admins, and only
// projects the reader may already read. Never a sponsor's email or the work itself. Pure, so it's
// unit-tested (tests/capstone-board.test.ts).

export type SponsorRow = { company: string; project_id: string | null; project: string | null; signed: number };
export type CapstoneTeam = BoardRow & { sponsors: string[]; sponsorSigned: number };
export type CapstoneClass = { id: string; name: string; course: string; term: string };

/** Each team's row with its sponsors beside it. A sponsor on a project the reader can't read (no
 * project_id) can't be matched to a team, so it's left out here; the school's own sponsor list counts it. */
export function capstoneTeams(board: BoardRow[], sponsors: SponsorRow[]): CapstoneTeam[] {
  const by = new Map<string, { names: string[]; signed: number }>();
  for (const s of sponsors) {
    if (!s.project_id) continue;
    const e = by.get(s.project_id) ?? { names: [], signed: 0 };
    if (!e.names.includes(s.company)) e.names.push(s.company);
    e.signed = Math.max(e.signed, s.signed);
    by.set(s.project_id, e);
  }
  return board.map((r) => ({ ...r, sponsors: by.get(r.project_id)?.names ?? [], sponsorSigned: by.get(r.project_id)?.signed ?? 0 }));
}

/** One line under a class's name: how far its teams are. */
export function capstoneSummary(teams: CapstoneTeam[]): string {
  if (!teams.length) return "No team projects yet";
  const n = teams.length;
  const plans = teams.filter((t) => t.plan_state === "signed").length;
  const ends = teams.filter((t) => t.results_signed > 0).length;
  const sponsored = teams.filter((t) => t.sponsors.length > 0).length;
  return `${n} ${n === 1 ? "team" : "teams"} · ${plans} ${plans === 1 ? "plan" : "plans"} signed · ${ends} signed at the end · ${sponsored} sponsored`;
}

/** This term's classes first, then the rest, each group by course code; one row per class. */
export function capstoneClasses(classes: CapstoneClass[], term: string): CapstoneClass[] {
  const seen = new Set<string>();
  return classes
    .filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)))
    .sort((a, b) => Number(b.term === term) - Number(a.term === term) || a.course.localeCompare(b.course) || a.name.localeCompare(b.name));
}
