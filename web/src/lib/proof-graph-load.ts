import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import type { GraphMilestone } from "@/lib/proof-graph";

// A shared proof graph (/g/<token>, supabase/proof-graph.sql), signed out on purpose: the same answer
// for everyone, from public_proof_graph(), which returns only public, signed-now work, and only while
// its owner shares it. Not cached, so a revoked signature or a project made private leaves at once.
export type PublicGraph = { member: { id: string; first: string; last: string; headline: string }; milestones: GraphMilestone[] };
type Row = Omit<GraphMilestone, "status" | "private">;

export async function loadProofGraph(token: string): Promise<PublicGraph | null> {
  if (!/^[0-9a-f]{32}$/.test(token) || !env.supabaseUrl || !env.supabaseAnonKey) return null;
  const anon = createClient(env.supabaseUrl, env.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data } = await anon.rpc("public_proof_graph", { p_token: token });
  const g = data as { member: PublicGraph["member"]; milestones: Row[] } | null;
  if (!g?.member) return null;
  // The function already returns only signed, public work; the status here is what it guarantees.
  return { member: g.member, milestones: (g.milestones ?? []).map((m) => ({ ...m, status: "verified", private: false })) };
}
