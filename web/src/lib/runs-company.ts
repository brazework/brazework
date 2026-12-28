import { createAdminClient } from "@/lib/supabase/admin";

/** The verified company a member runs, for their profile ("Runs Acme Aerospace"), or null. Members can read
 *  only their own row in organization_admins, so this reads it on the server and gives back just the name. */
export async function runsCompany(uid: string): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin.from("organization_admins").select("organizations!inner(name)").eq("uid", uid)
    .eq("organizations.type", "company").eq("organizations.verification_status", "verified").order("created_at").limit(1).maybeSingle();
  return (data as unknown as { organizations: { name: string } | null } | null)?.organizations?.name ?? null;
}
