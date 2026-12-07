import type { SupabaseClient } from "@supabase/supabase-js";

// Where a company's recruiter lands (Linear BRA-126), as a school admin does (lib/school-landing.ts,
// BRA-101). Someone who runs a company on Brazework and doesn't build gets nothing from the builder
// Home ("Your record starts here", "Log work", the builder tour): they land on their company's hiring
// home (/org). A student, or anyone who owns a project or is in a club, keeps Home, with Company in
// the sidebar (BRA-125).
export type CompanyLandingFacts = { companyAdmin: boolean; student: boolean; projects: number; memberships: number };

export function landsOnCompany(f: CompanyLandingFacts): boolean {
  return f.companyAdmin && !f.student && f.projects === 0 && f.memberships === 0;
}

export async function companyOnlyAdmin(supabase: SupabaseClient, uid: string, accountType: string | null | undefined): Promise<boolean> {
  if (accountType !== "professional") return false;
  const [admin, projects, members] = await Promise.all([
    supabase.from("organization_admins").select("org_id, organizations!inner(type)", { count: "exact", head: true }).eq("uid", uid).eq("organizations.type", "company"),
    supabase.from("projects").select("id", { count: "exact", head: true }).eq("owner_id", uid),
    supabase.from("community_members").select("uid", { count: "exact", head: true }).eq("uid", uid),
  ]);
  if (admin.error || projects.error || members.error) return false;
  return landsOnCompany({ companyAdmin: (admin.count ?? 0) > 0, student: false, projects: projects.count ?? 0, memberships: members.count ?? 0 });
}
