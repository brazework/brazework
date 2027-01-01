import { dbFeatures } from "@/lib/db-features";
import type { Organization } from "@/lib/events";
import { getViewer } from "@/lib/supabase/server";

// The company a signed-in member runs, for the company's pages. `on` is false until the company is verified and
// both Torch interview steps (128, 129) have run on this database.
export async function torchCompany() {
  const viewer = await getViewer();
  const { supabase, user } = viewer;
  if (!user) return { viewer, company: null, on: false };
  const [{ data: rows }, f] = await Promise.all([
    supabase.from("organization_admins").select("organizations!inner(id, name, type, domain, verification_status)").eq("uid", user.id).eq("organizations.type", "company").limit(1),
    dbFeatures(),
  ]);
  type Row = Pick<Organization, "id" | "name" | "type" | "domain" | "verification_status">;
  const o = ((rows ?? []) as unknown as { organizations: Row | Row[] | null }[])[0]?.organizations;
  const company = (Array.isArray(o) ? o[0] : o) ?? null;
  return { viewer, company, on: f.torchInterviews && f.torchFlow && company?.verification_status === "verified" };
}

/** Where someone who runs a company starts: saying what they need, once companies can meet people here. */
export const companyHome = async () => ((await dbFeatures()).matches ? "/employers/torch" : "/org");

export const shortDay = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
