import { dbFeatures } from "@/lib/db-features";
import { brainFacts, type BrainFact } from "@/lib/record-brain";
import type { GraphMilestone } from "@/lib/proof-graph";
import type { createClient } from "@/lib/supabase/server";

type DB = Awaited<ReturnType<typeof createClient>>;

/** A member's public, signed work as the brain and Opportunities read it, with the caller's own session
 *  (row-level security decides what they can see). The owner gets the same public facts as anyone. */
export async function loadRecordFacts(db: DB, id: string): Promise<BrainFact[]> {
  const f = await dbFeatures();
  if (!f.milestones) return [];
  const { data } = await db.from("milestones")
    .select(`id, title, detail, achieved_on, status, community_id, community_name, reviewer_name${f.verification ? ", private, reviewer_role" : ""}${f.vouches ? ", vouched_by" : ""}, projects!inner(id, title, private)`)
    .eq("owner_id", id).eq("status", "verified").order("achieved_on", { ascending: false }).limit(200);
  type Row = Omit<GraphMilestone, "project"> & { detail?: string; projects: GraphMilestone["project"] | GraphMilestone["project"][] };
  const rows = ((data ?? []) as unknown as Row[]).map(({ projects, ...m }) => ({ ...m, project: Array.isArray(projects) ? projects[0] : projects }));
  const ids = rows.map((r) => r.id);
  const { data: pro } = f.proVerification && ids.length ? await db.from("pro_reviews").select("milestone_id, reviewer_name, reviewer_title, employer_name").in("milestone_id", ids).limit(200) : { data: [] };
  type Pro = { milestone_id: string; reviewer_name: string; reviewer_title: string; employer_name: string };
  return brainFacts(rows.map((r) => ({ ...r, pro: ((pro ?? []) as Pro[]).filter((x) => x.milestone_id === r.id).map((x) => ({ name: x.reviewer_name, title: x.reviewer_title, employer: x.employer_name })) })));
}
