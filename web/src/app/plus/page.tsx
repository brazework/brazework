import { introductionsOn } from "@/lib/introductions";
import type { Metadata } from "next";
import { Check } from "lucide-react";
import Link from "next/link";
import { Cta } from "@/components/front/cta";
import { BwSite } from "@/components/home/site";
import { Suspense } from "react";
import { plusOnSale, plusYearlyOnSale } from "@/lib/billing";
import { dbFeatures } from "@/lib/db-features";
import { EMBER_DAILY_LIMIT, PLUS, PLUS_SOON, PLUS_TIER } from "@/lib/pricing";
import { getViewer } from "@/lib/supabase/server";
import { settleCheckout } from "@/lib/checkout-return";
import { PlusButton } from "./plus-button";
import "./plus.css";

export const metadata: Metadata = { title: "Plus", description: "Torch keeps your record up to date while you build. Plus gives it more jobs a day." };

// /plus: what Plus adds, and the one button. On sale (Stripe on and STRIPE_PRICE_PLUS set), it goes
// to checkout; until then it takes a place on the waitlist (lib/money.ts startPlus()).
// Since 2026-12-31 the price and the button are on the first screen, beside two labelled examples of what you get,
// on the app's own ground (plus.css): no film, nothing that locks while you scroll.
export default function PlusPage({ searchParams }: PageProps<"/plus">) {
  return (
    <BwSite>
      <main className="px-page">
        <div className="nt">
        <div className="px-top">
          <div className="px-say">
            <h1>Torch keeps your record up to date.</h1>
            <p>You keep building. It writes up what you shipped, drafts the ask to someone who can confirm it, and gathers it for your next review. Plus gives it {EMBER_DAILY_LIMIT.plus} jobs a day in place of {EMBER_DAILY_LIMIT.free}.</p>
          </div>
          <div id="get" className="px-buy">
            <Suspense fallback={<div className="h-96 shimmer rounded-3xl" aria-busy="true" />}>
              <Plus searchParams={searchParams} />
            </Suspense>
          </div>
          <Shows />
        </div>
        </div>
        <div aria-hidden="true" className="h-20 sm:h-28" />
        <Cta title="Nobody pays to be found." body="Your record, every signature and every introduction are free. Plus is Torch doing more on your record, and introductions wait while you have it.">
          <Link href="/signup" className="bw-btn bw-btn-light">Start your record</Link><Link href="/pricing#audience-builders" className="bw-btn bw-btn-ghost-ink">Compare plans</Link>
        </Cta>
      </main>
    </BwSite>
  );
}

// The before/after for what Plus does today (lib/pricing.ts), labelled as an example; the member's own
// numbers are on their dashboard. What's coming is listed as coming, never sold as built (PLUS_SOON).
const DIFF = [
  { what: "A busy week", free: `${EMBER_DAILY_LIMIT.free} Torch jobs a day, shared with the AI tools you connect.`, plus: `${EMBER_DAILY_LIMIT.plus} jobs a day. Monday: two pull requests written up, one signature asked for, Friday's incident drafted.` },
  { what: "Your review packet", free: "The same packet, free for everyone during launch.", plus: "12 signed results from January to June on one page, each with who signed it and their role." },
  { what: "Companies that looked", free: "This week: Acme Robotics. 3 more companies looked in the last 90 days.", plus: "Verified companies from the last 90 days: Acme Robotics, Northwind Aero, Hartwell Labs, Quarry Systems." },
];

// The price and the one button, for whoever is looking.
async function Plus({ searchParams }: { searchParams: PageProps<"/plus">["searchParams"] }) {
  const sp = await searchParams, welcome = sp.welcome === "1";
  const { supabase, user } = await getViewer();
  // Back from paying: read it from Stripe now, so Plus is on before the page is, even if the webhook is late.
  const session = sp.session;
  if (welcome && user && typeof session === "string") await settleCheckout(session, user.id);
  const has = user && (await dbFeatures()).money ? Boolean((await supabase.rpc("has_plus")).data) : false;
  const onSale = plusOnSale();
  const yearly = onSale && plusYearlyOnSale();
  const tier = PLUS_TIER;
  return (
    <div className="plus-buy panel-raised rounded-[1.5rem] p-6 sm:p-8">
      <p className="text-3xl font-semibold tracking-tight">{tier.price}</p>
      <p className="mt-1 text-sm text-muted">{onSale ? tier.note.replace(/ Join the waitlist.*$/, "") : tier.note}</p>
      <ul className="mt-6 flex flex-col gap-2.5 text-[0.9375rem] text-text-2">
        {tier.points.filter((x) => !x.endsWith("(coming soon)")).map((x) => <li key={x} className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0 text-ok" />{x}</li>)}
      </ul>
      <p className="mt-5 text-sm leading-relaxed text-muted">Not here yet, and not what you&apos;d be paying for today: {PLUS_SOON.map((x) => x.charAt(0).toLowerCase() + x.slice(1)).join(", ")}.</p>
      <div className="mt-8">
        {has ? (
          <p role="status" className="flex items-start gap-2 text-[0.9375rem]"><Check className="mt-0.5 size-4 shrink-0 text-ok" /> {welcome ? "Welcome to Plus. It's on your account now." : "You have Plus."} <Link href="/dashboard" className="font-medium underline-offset-4 hover:underline">See who looked</Link></p>
        ) : welcome && user ? (
          <p role="status" className="text-[0.9375rem]">Your payment is going through. Plus turns on by itself in a minute, and you&apos;ll see it in <Link href="/settings#plan" className="font-medium underline underline-offset-4">Settings</Link>. You won&apos;t be charged twice.</p>
        ) : user ? (
          yearly ? (
            <div className="flex flex-wrap gap-3">
              <PlusButton yearly label={`Get ${PLUS.name} for a year, $${PLUS.everyoneYear}`} />
              <PlusButton quiet label={`Monthly, $${PLUS.everyone}/mo`} />
            </div>
          ) : (
            <PlusButton label={onSale ? `Get ${PLUS.name}` : "Join the waitlist"} />
          )
        ) : (
          <Link href="/login?next=/plus" className="inline-flex h-11 items-center rounded-lg bg-accent px-5 text-[0.9375rem] font-medium text-on-accent hover:opacity-90">{onSale ? `Log in to get ${PLUS.name}` : "Log in to join the waitlist"}</Link>
        )}
        {!has && <p className="mt-4 text-sm leading-relaxed text-muted"><b className="font-medium text-text">Plus or introductions, one at a time.</b> While you have Plus, Torch works on your record and doesn’t introduce you to companies. Introductions are free and open again when Plus ends.{!introductionsOn() && " They aren’t open to anyone yet."}</p>}
        {!has && !onSale && <p className="mt-3 text-sm text-muted">{PLUS.name} opens soon. Join the waitlist and we&apos;ll email you, at the launch price.</p>}
        {!has && onSale && <p className="mt-3 text-sm text-muted">Cancel anytime, from Settings. Your record stays yours either way.</p>}
      </div>
    </div>
  );
}

// What Plus adds to what Free already does, as two examples that say they are examples.
function Shows() {
  return (
    <section aria-labelledby="plus-diff" className="px-shows">
      <h2 id="plus-diff">What {PLUS.name} shows you <small>Examples</small></h2>
      <dl>
        {DIFF.map((d) => (
          <div key={d.what} className="plus-card">
            <dt>{d.what}</dt>
            <dd><b>{PLUS.name}</b>{d.plus}</dd>
            <dd data-free><b>Free</b>{d.free}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
