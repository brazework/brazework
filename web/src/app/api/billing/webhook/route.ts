import { NextResponse } from "next/server";
import { paidCheckout, verifyStripeSignature } from "@/lib/stripe-webhook";
import { eventAbout } from "@/lib/subscription";
import { syncSubscription } from "@/lib/subscription-sync";
import { createAdminClient } from "@/lib/supabase/admin";

// Stripe calls this when a checkout finishes. A paid challenge sponsorship lets the sponsor publish;
// anything about a Plus subscription reads that subscription from Stripe and keeps what it says (lib/subscription.ts).
// Set STRIPE_WEBHOOK_SECRET (the endpoint's signing secret) and SUPABASE_SERVICE_ROLE_KEY. Safe to
// receive the same event twice.
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
  const db = createAdminClient();
  if (!secret || !db) return NextResponse.json({ error: "Billing webhook isn't configured." }, { status: 503 });
  const body = await req.text();
  if (!verifyStripeSignature(body, req.headers.get("stripe-signature"), secret)) {
    return NextResponse.json({ error: "Bad signature." }, { status: 400 });
  }
  let event: unknown;
  try { event = JSON.parse(body); } catch { return NextResponse.json({ error: "Bad JSON." }, { status: 400 }); }
  const about = eventAbout(event);
  if (about?.kind === "subscription") {
    try { return NextResponse.json({ received: true, plan: await syncSubscription(db, about.id) }); }
    catch (e) { console.error("billing webhook", e instanceof Error ? e.message : e); return NextResponse.json({ error: "Couldn't read the plan. Send it again." }, { status: 500 }); }
  }
  // Money going back, or a bank asking questions: a person decides, so it goes to the founders' queue, once per charge.
  if (about?.kind === "money-back") {
    const line = about.what === "refund" ? `${about.full ? "Full" : "Partial"} refund on a Brazework payment (${about.charge}). ${about.full ? "A refund doesn't end the plan by itself: cancel it in Stripe if it should." : ""}`.trim() : about.what === "dispute" ? `A bank opened a dispute on ${about.charge}. Answer it in Stripe before its deadline.` : `Stripe warns that ${about.charge} may be fraud. Look at it in Stripe.`;
    const { data: had } = await db.from("admin_queue").select("id").eq("kind", "sales").eq("subject_id", about.charge).eq("detail", line).limit(1);
    if (had?.length) return NextResponse.json({ received: true });
    const { error } = await db.from("admin_queue").insert({ kind: "sales", subject_id: about.charge, detail: line });
    return error ? NextResponse.json({ error: "Couldn't tell the founders." }, { status: 500 }) : NextResponse.json({ received: true });
  }
  const paid = paidCheckout(event);
  if (!paid) return NextResponse.json({ received: true, ignored: true });

  // Search seats for a verified company: recorded for the founders (admin metrics read billing_requests).
  if (paid.plan === "talent") {
    const ref = paid.subscriptionId || paid.sessionId;
    const { data: had } = await db.from("billing_requests").select("id").eq("provider_ref", ref).limit(1);
    if (had?.length) return NextResponse.json({ received: true }); // Stripe can send the same event twice
    const { error } = await db.from("billing_requests").insert({ org_id: paid.reference, plan: "talent", status: "paid", provider: "stripe", provider_ref: ref, requested_by: /^[0-9a-f-]{36}$/i.test(paid.userId) ? paid.userId : null });
    if (error) return NextResponse.json({ error: "Couldn't record the seats." }, { status: 500 });
    return NextResponse.json({ received: true });
  }
  if (paid.plan === "challenge") {
    const { error } = await db.from("challenges").update({ sponsorship: "paid" }).eq("id", paid.reference).neq("sponsorship", "paid");
    if (error) return NextResponse.json({ error: "Couldn't record the payment." }, { status: 500 });
    await db.from("billing_requests").update({ status: "paid" }).eq("challenge_id", paid.reference).in("status", ["requested", "checkout"]);
  }
  return NextResponse.json({ received: true });
}
