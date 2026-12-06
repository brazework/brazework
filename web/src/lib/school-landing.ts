import type { SupabaseClient } from "@supabase/supabase-js";

// Where a school admin lands (Linear BRA-101). A dean, department admin or campus admin who isn't also a
// student or a signer gets nothing from the student Home ("Your record starts here", "Join your club",
// the student tour): they land on /school, and the student tour doesn't start for them. Anyone who also
// builds (owns a project) or is in a club or class (as a member, officer or its professor) keeps Home,
// with School one tap away. Brazework's own admins count as staff at every school, so they keep Home.
export type LandingFacts = { staff: boolean; forgeAdmin: boolean; projects: number; memberships: number };

export function landsOnSchool(f: LandingFacts): boolean {
  return f.staff && !f.forgeAdmin && f.projects === 0 && f.memberships === 0;
}

export async function schoolOnlyAdmin(supabase: SupabaseClient, uid: string): Promise<boolean> {
  const school = (await supabase.rpc("my_school")).data as { domain?: string } | null;
  if (!school?.domain) return false;
  const [staff, forge, projects, members] = await Promise.all([
    supabase.rpc("is_school_staff", { p_domain: school.domain }),
    supabase.rpc("is_forge_admin"),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", uid),
    supabase.from("community_members").select("uid", { count: "exact", head: true }).eq("uid", uid),
  ]);
  if (staff.error || members.error || projects.error) return false;
  return landsOnSchool({ staff: staff.data === true, forgeAdmin: forge.data === true, projects: projects.count ?? 0, memberships: members.count ?? 0 });
}
