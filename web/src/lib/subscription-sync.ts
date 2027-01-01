import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { stripeApi } from "@/lib/billing";
import { env } from "@/lib/env";
import { nextPlan, readSubscription } from "@/lib/subscription";

const UUID = /^[0-9a-f-]{36}$/i;

/** Reads a subscription from Stripe and keeps what it says. Throws when Stripe or the database can't answer, so the
 *  webhook fails and Stripe sends the event again. */
export async function syncSubscription(db: SupabaseClient, id: string): Promise<"kept" | "ignored" | "stopped"> {
  const api = stripeApi();
  if (!api) throw new Error("Stripe isn't set up.");
  const found = await api("GET", `/v1/subscriptions/${encodeURIComponent(id)}`);
  if (!found.ok) throw new Error("Stripe didn't answer.");
  const sub = readSubscription(found.json);
  if (!sub || sub.plan !== "plus") return "ignored";
  // Whose it is: the plan we already keep for it, else the member who started the checkout.
  const { data: known, error } = await db.from("member_plans").select("user_id").eq("provider_ref", sub.row.provider_ref).maybeSingle();
  if (error) throw error;
  const uid = (known as { user_id: string } | null)?.user_id ?? sub.userId;
  if (!UUID.test(uid)) return "ignored";
  const { data: person, error: e2 } = await db.from("profiles").select("id").eq("id", uid).maybeSingle();
  if (e2) throw e2;
  // Their account is gone: nobody is charged for an account that doesn't exist.
  // Only for one this site sold: another copy sharing the same Stripe account has members this one doesn't know.
  if (!person) { if (sub.site !== env.siteUrl) return "ignored"; if (sub.row.status !== "canceled" && !(await cancelNow(id))) throw new Error("Couldn't stop it."); return "stopped"; }
  const { data: kept, error: e3 } = await db.from("member_plans").select("provider_ref, status, grace_until").eq("user_id", uid).maybeSingle();
  if (e3) throw e3;
  const row = nextPlan(kept as { provider_ref: string; status: string; grace_until: string | null } | null, sub.row);
  if (!row) return "ignored";
  const { error: e4 } = await db.from("member_plans").upsert({ user_id: uid, plan: "plus", provider: "stripe", ...row, updated_at: new Date().toISOString() });
  if (e4) throw e4;
  return "kept";
}

/** Ends a subscription today. True when it's ended, or was already. */
export async function cancelNow(id: string): Promise<boolean> {
  const api = stripeApi();
  if (!api || !id) return false;
  for (let i = 0; i < 3; i++) {
    const r = await api("DELETE", `/v1/subscriptions/${encodeURIComponent(id)}`);
    if (r.ok || r.status === 404) return true;
    await new Promise((d) => setTimeout(d, 400 * (i + 1)));
  }
  return false;
}
