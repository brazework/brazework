import "server-only";
import { stripeApi } from "@/lib/billing";
import { syncSubscription } from "@/lib/subscription-sync";
import { createAdminClient } from "@/lib/supabase/admin";

/** Someone came back from Stripe: if that checkout was theirs, keep what it bought. The webhook does the same; this only
 *  gets there first. Says nothing when it can't: the webhook will. */
export async function settleCheckout(session: string, userId: string): Promise<void> {
  if (!/^cs_[A-Za-z0-9_]{6,200}$/.test(session)) return;
  const api = stripeApi(), db = createAdminClient();
  if (!api || !db) return;
  const r = await api("GET", `/v1/checkout/sessions/${session}`);
  if (!r.ok || r.json.client_reference_id !== userId || r.json.status !== "complete" || typeof r.json.subscription !== "string") return;
  await syncSubscription(db, r.json.subscription).catch(() => {});
}
