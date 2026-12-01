"use server";
import { revalidatePath } from "next/cache";
import { friendlyError } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";

// Share your proof graph as a public link (/g/<token>, supabase/proof-graph.sql), or stop sharing it.
// Opt-in, like a proof card: until you share it, nobody signed out can see your graph. Stopping deletes
// the token, so an old link stays dead even if you share again.
export async function shareProofGraph(on: boolean): Promise<{ ok: boolean; token: string | null; message: string }> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, token: null, message: "Log in again." };
  const { data, error } = await supabase.rpc("share_proof_graph", { p_on: on });
  if (error) return { ok: false, token: null, message: friendlyError(error) };
  revalidatePath(`/u/${user.id}`);
  const token = typeof data === "string" && /^[0-9a-f]{32}$/.test(data) ? data : null;
  return { ok: true, token, message: on ? "Anyone with the link can see your graph now." : "Stopped sharing. The link no longer works." };
}
