import assert from "node:assert/strict";
import { test } from "node:test";
import { plusOnSale, portalUrl, stripeApi } from "../src/lib/billing";
import { eventAbout, nextPlan, planLine, readSubscription, type MyPlan, type PlanRow } from "../src/lib/subscription";

const T = 1_800_000_000, iso = new Date(T * 1000).toISOString();
const sub = (x: object = {}) => ({ id: "sub_1", status: "active", customer: "cus_1", metadata: { user_id: "u1", plan: "plus", site: "https://b.test" }, items: { data: [{ current_period_end: T, price: { unit_amount: 1200, recurring: { interval: "month" } } }] }, ...x });

test("every event about a plan leads to its subscription, in old and new shapes", () => {
  const ev = (type: string, object: object) => eventAbout({ type, data: { object } });
  assert.deepEqual(ev("customer.subscription.updated", sub()), { kind: "subscription", id: "sub_1" });
  assert.deepEqual(ev("checkout.session.completed", { subscription: "sub_2", metadata: { plan: "plus" } }), { kind: "subscription", id: "sub_2" });
  assert.equal(ev("checkout.session.completed", { subscription: "sub_2", metadata: { plan: "talent" } }), null);
  assert.deepEqual(ev("invoice.payment_failed", { subscription: "sub_3" }), { kind: "subscription", id: "sub_3" });
  assert.deepEqual(ev("invoice.paid", { parent: { subscription_details: { subscription: "sub_4" } } }), { kind: "subscription", id: "sub_4" });
  assert.deepEqual(ev("charge.refunded", { id: "ch_1", customer: "cus_1", refunded: true }), { kind: "money-back", customer: "cus_1", what: "refund", full: true, charge: "ch_1" });
  assert.equal(ev("customer.created", { id: "cus_1" }), null); assert.equal(eventAbout(null), null);
});
test("a subscription reads the same whichever version of Stripe wrote it", () => {
  assert.deepEqual(readSubscription(sub())!.row, { status: "active", provider_ref: "sub_1", customer_ref: "cus_1", current_period_end: iso, ends_at: null, price_cents: 1200, every: "month" });
  assert.equal(readSubscription(sub({ current_period_end: T, items: { data: [{ price: {} }] } }))!.row.current_period_end, iso);
  assert.equal(readSubscription(sub({ cancel_at_period_end: true }))!.row.ends_at, iso);
  assert.equal(readSubscription(sub({ cancel_at: T }))!.row.ends_at, iso);
  assert.equal(readSubscription(sub({ status: "trialing" }))!.row.status, "active");
  assert.equal(readSubscription(sub({ status: "incomplete" })), null, "started and never paid: nothing");
  assert.equal(readSubscription(sub({ status: "unpaid" }))!.row.status, "canceled");
});
test("an old plan ending never takes a new one away, and a second failed try doesn't restart the week", () => {
  const row = (x: Partial<PlanRow> = {}): PlanRow => ({ ...readSubscription(sub())!.row, ...x });
  assert.equal(nextPlan({ provider_ref: "sub_new", status: "active", grace_until: null }, row({ status: "canceled" })), null);
  assert.equal(nextPlan({ provider_ref: "sub_1", status: "active", grace_until: null }, row({ status: "canceled" }))!.status, "canceled");
  const first = nextPlan({ provider_ref: "sub_1", status: "active", grace_until: null }, row({ status: "past_due" }), 0)!.grace_until!;
  assert.equal(first, new Date(7 * 864e5).toISOString());
  assert.equal(nextPlan({ provider_ref: "sub_1", status: "past_due", grace_until: first }, row({ status: "past_due" }), 5 * 864e5)!.grace_until, first);
  assert.equal(nextPlan({ provider_ref: "sub_1", status: "past_due", grace_until: first }, row())!.grace_until, null, "paid again");
});
test("Settings says it in plain words", () => {
  const p = (x: Partial<MyPlan> = {}): MyPlan => ({ status: "active", current_period_end: "2027-01-31T12:00:00Z", ends_at: null, grace_until: null, price_cents: 1200, every: "month", ...x });
  assert.equal(planLine(null, false).title, "Free");
  assert.deepEqual(planLine(p(), true), { title: "Plus", line: "$12 a month, renews January 31, 2027.", alert: false });
  assert.match(planLine(p({ ends_at: "2027-01-31T12:00:00Z" }), true).line, /keep Plus until January 31, 2027, and you won't be charged again/);
  assert.equal(planLine(p({ status: "past_due", grace_until: "2027-01-07T12:00:00Z" }), true).alert, true);
  assert.match(planLine(p({ status: "canceled" }), false).line, /still here/);
});
test("Plus can't take real money until the founders open it", () => {
  assert.equal(plusOnSale({ STRIPE_SECRET_KEY: "sk_live_x", STRIPE_PRICE_PLUS: "p" }), false);
  assert.equal(plusOnSale({ STRIPE_SECRET_KEY: "rk_live_x", STRIPE_PRICE_PLUS: "p" }), false);
  assert.equal(plusOnSale({ STRIPE_SECRET_KEY: "rk_live_x", STRIPE_PRICE_PLUS: "p", PLUS_LIVE_SALES: "1" }), true);
  assert.equal(plusOnSale({ STRIPE_SECRET_KEY: "rk_test_x", STRIPE_PRICE_PLUS: "p" }), true);
});
test("Stripe is only ever Stripe in production, and a lost connection is an answer", async () => {
  const urls: string[] = [], fake = (async (u: string) => { urls.push(u); return { ok: true, status: 200, json: async () => ({ url: "https://x" }) }; }) as unknown as typeof fetch;
  await portalUrl("cus_1", "https://b.test", { STRIPE_SECRET_KEY: "sk_test_x", STRIPE_API_BASE: "http://evil.test", NODE_ENV: "production" }, fake);
  assert.equal(urls[0], "https://api.stripe.com/v1/billing_portal/sessions");
  assert.equal(stripeApi({}), null);
  assert.deepEqual(await stripeApi({ STRIPE_SECRET_KEY: "sk_test_x" }, (async () => { throw new Error("down"); }) as unknown as typeof fetch)!("GET", "/x"), { ok: false, status: 0, json: {} });
});
