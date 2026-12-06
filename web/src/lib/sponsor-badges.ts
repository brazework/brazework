import type { SupabaseClient } from "@supabase/supabase-js";

// "Sponsored by [Company]" (supabase/sponsor-listings.sql, Linear BRA-108). The database answers only for
// clubs and projects the caller can already see, so this is safe on public pages too. Before the step has
// run, or on any error, there are simply no badges.
export type SponsorBadges = { projects: Map<string, string>; clubs: Map<string, string> };

export async function sponsorBadges(supabase: SupabaseClient, ids: { projects?: string[]; clubs?: string[] }): Promise<SponsorBadges> {
  const projects = [...new Set(ids.projects ?? [])].slice(0, 200);
  const clubs = [...new Set(ids.clubs ?? [])].slice(0, 200);
  const out: SponsorBadges = { projects: new Map(), clubs: new Map() };
  if (!projects.length && !clubs.length) return out;
  const { data, error } = await supabase.rpc("sponsor_badges", { p_projects: projects, p_clubs: clubs });
  if (error || !Array.isArray(data)) return out;
  for (const row of data as { kind: string; id: string; company: string }[]) {
    (row.kind === "club" ? out.clubs : out.projects).set(row.id, row.company);
  }
  return out;
}

/** The badge's words. */
export const sponsoredBy = (company: string) => `Sponsored by ${company}`;
