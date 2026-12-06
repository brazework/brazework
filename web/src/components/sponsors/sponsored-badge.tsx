import { createClient } from "@/lib/supabase/server";
import { sponsorBadges } from "@/lib/sponsor-badges";
import { SponsoredChip } from "./sponsored-chip";

export { SponsoredChip };

/** Loads its own answer, for a single club or project page. Renders nothing when there's no sponsor. */
export async function SponsoredBadge({ kind, id }: { kind: "club" | "project"; id: string }) {
  const supabase = await createClient();
  const b = await sponsorBadges(supabase, kind === "club" ? { clubs: [id] } : { projects: [id] });
  const company = (kind === "club" ? b.clubs : b.projects).get(id);
  return company ? <SponsoredChip company={company} /> : null;
}
