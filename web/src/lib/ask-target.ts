// Where "Ask for a signature" goes (BRA-103, app/(app)/ask/page.tsx). Pure, so it's unit-tested.
export type AskProject = { id: string; title: string; updated_at: string };
export type AskTarget = { kind: "none" } | { kind: "one"; href: string } | { kind: "pick"; projects: AskProject[] };

export function askTarget(rows: AskProject[]): AskTarget {
  const seen = new Set<string>();
  const projects = rows.filter((p) => p?.id && !seen.has(p.id) && seen.add(p.id))
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  if (!projects.length) return { kind: "none" };
  if (projects.length === 1) return { kind: "one", href: `/projects/${projects[0].id}?ask=1#milestones` };
  return { kind: "pick", projects };
}
