import { dbFeatures } from "@/lib/db-features";
import type { Organization } from "@/lib/events";
import { getViewer } from "@/lib/supabase/server";

// The company a signed-in member runs, for the work-check pages (BRA-133): only a verified company's
// admins send and read checks (supabase/work-checks.sql enforces it too). `on` is false until
// work-checks.sql has run on this database (lib/db-features.ts workChecks).
export async function myCompany() {
  const viewer = await getViewer();
  const { supabase, user } = viewer;
  if (!user) return { viewer, company: null, on: false };
  const [{ data: rows }, { workChecks }] = await Promise.all([
    supabase.from("organization_admins").select("organizations!inner(id, name, type, domain, verification_status)").eq("uid", user.id).eq("organizations.type", "company").limit(1),
    dbFeatures(),
  ]);
  type Row = Pick<Organization, "id" | "name" | "type" | "domain" | "verification_status">;
  const o = ((rows ?? []) as unknown as { organizations: Row | Row[] | null }[])[0]?.organizations;
  const company = (Array.isArray(o) ? o[0] : o) ?? null;
  return { viewer, company, on: workChecks && company?.verification_status === "verified" };
}
