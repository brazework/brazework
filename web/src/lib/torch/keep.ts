import { cookies } from "next/headers";
import { dbFeatures } from "@/lib/db-features";
import { createAdminClient } from "@/lib/supabase/admin";
import { getViewer } from "@/lib/supabase/server";
import { packGoal, unpackGoal, type Carried, type Want } from "./goal";

// A candidate keeps their card (supabase/torch-keep.sql). They answered without an account; when they make
// one or log in, the card is already in it. Two ways, both checked by the database:
//   - the address their invite went to, once it's confirmed on their account;
//   - the link itself, for someone who signs up with another address. Its sha256 (never the link) waits in a
//     cookie this browser's scripts can't read, for a few hours, through the confirmation email.
const COOKIE = "bw_card";
const HASH = /^[0-9a-f]{64}$/;

export async function rememberCard(hash: string) {
  if (HASH.test(hash)) (await cookies()).set(COOKIE, hash, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 6, path: "/" });
}

// What they told Torch they want, waiting the same way (lib/torch/goal.ts). A week, so confirming an email late still works.
const GOAL = "bw_goal";
export async function rememberGoal(hash: string, g: Want) {
  if (HASH.test(hash)) (await cookies()).set(GOAL, packGoal({ ...g, hash, at: Date.now() }), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 7, path: "/" });
}
export const rememberedGoal = async (): Promise<Carried | null> => unpackGoal((await cookies()).get(GOAL)?.value);
export async function forgetGoal() { (await cookies()).delete(GOAL); }

/** Save the waiting goal once the card it came with is in this person's account. Private, always. It never
 *  replaces a goal they have (the card's page offers that) or comes back after they changed or dropped it. */
async function keepGoal() {
  const g = await rememberedGoal(), admin = g && (await dbFeatures()).goals ? createAdminClient() : null;
  const { supabase, user } = await getViewer();
  if (!g || !admin || !user) return;
  const [{ data: card }, { data: had }] = await Promise.all([
    admin.from("interviews").select("id").eq("token_hash", g.hash).eq("candidate_id", user.id).maybeSingle(),
    supabase.from("member_goals").select("status, created_at").eq("uid", user.id).order("created_at", { ascending: false }).limit(50),
  ]);
  if (!card || (had ?? []).some((h) => h.status === "active" || Date.parse(h.created_at) >= g.at)) return;
  await supabase.rpc("set_goal", { p_kind: g.kind, p_target: g.target, p_visible: false });
}

/** The card waiting in this browser, for the sign-up page: what it's about and the address it went to. */
export async function rememberedCard(): Promise<{ title: string; email: string; company: string } | null> {
  const hash = (await cookies()).get(COOKIE)?.value;
  const admin = hash && HASH.test(hash) ? createAdminClient() : null;
  if (!admin) return null;
  const { data } = await admin.from("interviews").select("title, email, organizations(name)").eq("token_hash", hash!).eq("state", "reported").neq("result", "not_confirmed").is("candidate_id", null).maybeSingle();
  const d = data as { title: string; email: string; organizations: { name: string } | null } | null;
  return d ? { title: d.title, email: d.email, company: d.organizations?.name ?? "" } : null;
}

/** Put any waiting card in the signed-in person's account. Returns where to see it, or null if there was none. */
export async function keepCards(): Promise<string | null> {
  if (!(await dbFeatures()).torchKeep) return null;
  const { supabase, user, profile } = await getViewer();
  if (!user || !profile) return null;
  const jar = await cookies();
  const hash = jar.get(COOKIE)?.value;
  const { data: one } = hash && HASH.test(hash) ? await supabase.rpc("claim_card", { p_hash: hash }) : { data: null };
  const { data: more } = await supabase.rpc("claim_my_cards");
  await keepGoal();
  if (hash) try { jar.delete(COOKIE); } catch { /* a page can't clear it, only an action or a route; it runs out by itself */ }
  return one ? `/work/receipts/${one}?kept=1` : Number(more) > 0 ? "/work/receipts" : null;
}
