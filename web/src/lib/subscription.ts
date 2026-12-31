// A Plus subscription as Stripe has it now, turned into the row we keep (supabase/plus-plans.sql). Events only say that
// something changed; the subscription itself is read from Stripe each time, so late, repeated or out-of-order events can't
// leave someone with the wrong plan. Pure; tested in tests/subscription.test.ts.

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x && typeof x === "object" ? (x as Obj) : {});
const idOf = (x: unknown) => (typeof x === "string" ? x : typeof obj(x).id === "string" ? (obj(x).id as string) : "");
const day = (x: unknown) => (typeof x === "number" && x > 0 ? new Date(x * 1000).toISOString() : null);

/** What an event is about. Newer Stripe versions moved an invoice's subscription, so both places are read. */
export type About = { kind: "subscription"; id: string } | { kind: "money-back"; customer: string; what: "refund" | "dispute" | "fraud"; full: boolean; charge: string } | null;
export function eventAbout(event: unknown): About {
  const e = obj(event), type = String(e.type ?? ""), o = obj(obj(e.data).object);
  if (type.startsWith("customer.subscription.")) return idOf(o) ? { kind: "subscription", id: idOf(o) } : null;
  if (type === "checkout.session.completed" || type === "checkout.session.async_payment_succeeded") {
    const id = idOf(o.subscription);
    return id && obj(o.metadata).plan === "plus" ? { kind: "subscription", id } : null;
  }
  if (type === "invoice.paid" || type === "invoice.payment_failed") {
    const id = idOf(o.subscription) || idOf(obj(obj(o.parent).subscription_details).subscription);
    return id ? { kind: "subscription", id } : null;
  }
  if (type === "charge.refunded") return { kind: "money-back", customer: idOf(o.customer), what: "refund", full: o.refunded === true, charge: idOf(o) };
  if (type === "charge.dispute.created" || type === "radar.early_fraud_warning.created") return { kind: "money-back", customer: "", what: type.startsWith("radar") ? "fraud" : "dispute", full: false, charge: idOf(o.charge) };
  return null;
}

export type PlanRow = { status: "active" | "past_due" | "canceled"; provider_ref: string; customer_ref: string; current_period_end: string | null; ends_at: string | null; price_cents: number | null; every: "month" | "year" | null };
export type Sub = { userId: string; site: string; plan: string; row: PlanRow } | null;
const STATUS: Record<string, PlanRow["status"]> = { active: "active", trialing: "active", past_due: "past_due", unpaid: "canceled", canceled: "canceled", incomplete_expired: "canceled", paused: "canceled" };

/** Null for one that was started and not paid yet: that changes nothing until it is. */
export function readSubscription(sub: unknown): Sub {
  const s = obj(sub), status = STATUS[String(s.status ?? "")], item = obj((obj(s.items).data as unknown[] | undefined)?.[0]), price = obj(item.price), every = obj(price.recurring).interval;
  if (!idOf(s) || !status) return null;
  const end = day(s.current_period_end ?? item.current_period_end); // on the subscription before 2025-03-31, on its item since
  return { userId: String(obj(s.metadata).user_id ?? ""), site: String(obj(s.metadata).site ?? ""), plan: String(obj(s.metadata).plan ?? ""), row: {
    status, provider_ref: idOf(s), customer_ref: idOf(s.customer), current_period_end: end,
    ends_at: day(s.cancel_at) ?? (s.cancel_at_period_end === true ? end : null),
    price_cents: typeof price.unit_amount === "number" ? price.unit_amount : null, every: every === "month" || every === "year" ? every : null } };
}

export const GRACE_DAYS = 7;
type Kept = { provider_ref: string; status: string; grace_until: string | null } | null;
/** What to keep, given what's there. An older subscription ending never takes away a newer one, and a second failed try
 *  doesn't start the week again. */
export function nextPlan(kept: Kept, row: PlanRow, now = Date.now()): (PlanRow & { grace_until: string | null }) | null {
  if (kept && kept.provider_ref !== row.provider_ref && kept.status !== "canceled" && row.status === "canceled") return null;
  const same = kept?.provider_ref === row.provider_ref && kept.status === "past_due";
  return { ...row, grace_until: row.status !== "past_due" ? null : same && kept?.grace_until ? kept.grace_until : new Date(now + GRACE_DAYS * 864e5).toISOString() };
}

export type MyPlan = { status: PlanRow["status"]; current_period_end: string | null; ends_at: string | null; grace_until: string | null; price_cents: number | null; every: "month" | "year" | null };
const date = (x: string | null) => (x ? new Date(x).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : "");
/** The plan in a line or two, as Settings says it. */
export function planLine(p: MyPlan | null, has: boolean): { title: string; line: string; alert: boolean } {
  if (!p || (p.status === "canceled" && !has)) return { title: "Free", line: p ? "Your Plus plan has ended. Your work, signatures and links are all still here." : "Your record, signatures, public page and matches are free, for good.", alert: false };
  const cost = p.price_cents !== null && p.every ? `$${(p.price_cents / 100).toFixed(p.price_cents % 100 ? 2 : 0)} a ${p.every}` : "";
  if (p.status === "past_due") return { title: "Plus", line: has ? `Your last payment didn't go through. You keep Plus until ${date(p.grace_until)} while we try again. Check your card to keep it.` : "Your last payment didn't go through, so Plus is paused. Update your card to get it back.", alert: true };
  if (p.ends_at) return has ? { title: "Plus", line: `You've canceled. You keep Plus until ${date(p.ends_at)}, and you won't be charged again.`, alert: false } : { title: "Free", line: "Your Plus plan has ended. Your work, signatures and links are all still here.", alert: false };
  return { title: "Plus", line: [cost, p.current_period_end && `renews ${date(p.current_period_end)}`].filter(Boolean).join(", ") + (cost || p.current_period_end ? "." : "You have Plus."), alert: false };
}
