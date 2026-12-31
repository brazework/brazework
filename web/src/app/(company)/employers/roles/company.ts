import { dbFeatures } from "@/lib/db-features";
import type { Organization } from "@/lib/events";
import { getViewer } from "@/lib/supabase/server";

// The company a signed-in member runs, for the Torch interview pages (Linear BRA-162). Only a verified
// company's admins create roles and read reports (supabase/torch-interviews.sql enforces it too). `on`
// is false until both Torch interview steps (128, 129) have run on this database; `briefs` until torch-brief.sql (130) has.
export async function torchCompany() {
  const viewer = await getViewer();
  const { supabase, user } = viewer;
  if (!user) return { viewer, company: null, on: false, briefs: false };
  const [{ data: rows }, f] = await Promise.all([
    supabase.from("organization_admins").select("organizations!inner(id, name, type, domain, verification_status)").eq("uid", user.id).eq("organizations.type", "company").limit(1),
    dbFeatures(),
  ]);
  type Row = Pick<Organization, "id" | "name" | "type" | "domain" | "verification_status">;
  const o = ((rows ?? []) as unknown as { organizations: Row | Row[] | null }[])[0]?.organizations;
  const company = (Array.isArray(o) ? o[0] : o) ?? null;
  return { viewer, company, on: f.torchInterviews && f.torchFlow && company?.verification_status === "verified", briefs: f.torchBrief };
}

export const STATUS: Record<string, { chip: string; tone: string }> = {
  sent: { chip: "Sent", tone: "bg-surface-2 text-text-2" },
  opened: { chip: "Opened", tone: "bg-info/10 text-info" },
  started: { chip: "Answering", tone: "bg-wait/10 text-wait" },
  submitted: { chip: "Being written", tone: "bg-wait/10 text-wait" },
  reported: { chip: "Brief ready", tone: "bg-ok/10 text-ok" },
  withdrawn: { chip: "Withdrawn", tone: "bg-surface-2 text-faint" },
  expired: { chip: "Expired", tone: "bg-surface-2 text-faint" },
};
export const shortDay = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
