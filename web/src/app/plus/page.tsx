import type { Metadata } from "next";
import { Check } from "lucide-react";
import Link from "next/link";
import { PageHero } from "@/components/home/page-hero";
import { BwSite } from "@/components/home/site";
import { Suspense } from "react";
import { H2 } from "@/components/landing/sections";
import { plusOnSale, plusYearlyOnSale } from "@/lib/billing";
import { dbFeatures } from "@/lib/db-features";
import { EMBER_DAILY_LIMIT, PLUS, PLUS_SOON, PLUS_TIER } from "@/lib/pricing";
import { getViewer } from "@/lib/supabase/server";
import { ManagePlusButton } from "@/components/app/manage-plus";
import { PlusButton } from "./plus-button";

export const metadata: Metadata = { title: "Plus", description: "Organize signed work for performance reviews, see verified companies that viewed your profile in the last 90 days, and get more Torch each day." };

// /plus: what Plus adds, and the one button. On sale (Stripe on and STRIPE_PRICE_PLUS set), it goes
// to checkout; until then it takes a place on the waitlist (lib/money.ts startPlus()).
// A journey since 2026-12-02, like the landing page and /pricing: the button first, then what Plus
// shows you as a scroll-locked scene (globals.css .scene-plus), then the promise that free stays free.
export default function PlusPage({ searchParams }: PageProps<"/plus">) {
  return (
    <BwSite>
      <main className="pb-24">
        <PageHero hid="plus-h" kicker="For professionals" title={PLUS.name}
          lead={<>Gather signed results for your next review, see which verified companies viewed your profile in the last 90 days, and use Torch {EMBER_DAILY_LIMIT.plus} times a day.</>}>
          <div className="relative mx-auto -mt-4 w-full max-w-[28rem] px-5 pb-20 sm:px-0 md:-mt-8">
            <Suspense fallback={<div className="h-96 shimmer rounded-3xl" aria-busy="true" />}>
              <Plus searchParams={searchParams} />
            </Suspense>
          </div>
        </PageHero>
        <Shows />
        <FreeStaysFree />
      </main>
    </BwSite>
  );
}

// The before/after for what Plus does today (lib/pricing.ts), labelled as an example; the member's own
// numbers are on their dashboard. What's coming is listed as coming, never sold as built (PLUS_SOON).
const DIFF = [
  { what: "Your review packet", free: "Open your record and gather signed results for your review.", plus: "12 signed results from January to June on one page, each with who signed it and their role." },
  { what: "Companies that looked", free: "This week: Acme Robotics. 3 more companies looked in the last 90 days.", plus: "Verified companies from the last 90 days: Acme Robotics, Northwind Aero, Hartwell Labs, Quarry Systems." },
];

// The price and the one button, for whoever is looking.
async function Plus({ searchParams }: { searchParams: PageProps<"/plus">["searchParams"] }) {
  const welcome = (await searchParams).welcome === "1";
  const { supabase, user, profile } = await getViewer();
  const has = user && (await dbFeatures()).money ? Boolean((await supabase.rpc("has_plus")).data) : false;
  const onSale = plusOnSale();
  // Students never pay (founders, 2026-11-26): Plus is for professionals and independent builders.
  const studying = profile?.account_type === "student";
  const yearly = onSale && plusYearlyOnSale();
  const tier = PLUS_TIER;
  return (
    <div className="plus-buy panel-raised rounded-[1.5rem] p-6 sm:p-8">
      <p className="text-3xl font-semibold tracking-tight">{tier.price}</p>
      <p className="mt-1 text-sm text-muted">{tier.note}</p>
      <ul className="mt-6 flex flex-col gap-2.5 text-[15px] text-text-2">
        {tier.points.map((x) => <li key={x} className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0 text-ok" />{x}</li>)}
      </ul>
      <div className="mt-8">
        {has ? (
          <div className="flex flex-col gap-4">
            <p role="status" className="flex items-start gap-2 text-[15px]"><Check className="mt-0.5 size-4 shrink-0 text-ok" /> {welcome ? "Welcome to Plus. It's on your account now, and it renews by itself." : "You have Plus. It renews by itself."} <Link href="/dashboard" className="font-medium underline-offset-4 hover:underline">See who looked</Link></p>
            <ManagePlusButton />
          </div>
        ) : studying ? (
          <p role="status" className="flex items-start gap-2 text-[15px]"><Check className="mt-0.5 size-4 shrink-0 text-ok" /> Students never pay. Your record, every signature, your clubs and being found are free for good. Plus is for professionals and independent builders.</p>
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
          <Link href="/login?next=/plus" className="inline-flex h-11 items-center rounded-lg bg-accent px-5 text-[15px] font-medium text-on-accent hover:opacity-90">{onSale ? `Log in to get ${PLUS.name}` : "Log in to join the waitlist"}</Link>
        )}
        {!has && !studying && !onSale && <p className="mt-3 text-sm text-muted">{PLUS.name} opens soon. Join the waitlist and we&apos;ll email you, at the launch price.</p>}
        {!has && !studying && onSale && <p className="mt-3 text-sm text-muted">Renews each month or year until you cancel. Cancel anytime from Settings → Your plan; Plus stays on until the end of what you paid for. Your record stays yours either way.</p>}
      </div>
    </div>
  );
}

// What Plus shows you, locked on screen: each example's Free side dims as its Plus side lights up, then
// the next example slides over it. Static, so it needs no viewer. Where nothing locks (no scroll
// timelines, a short screen, reduced motion) it's the two examples, each finished.
function Shows() {
  return (
    <section aria-labelledby="plus-diff" className="scene scene-plus mt-20 sm:mt-28">
      <div className="scene-pin">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-6">
          <h2 id="plus-diff" className={H2}>What {PLUS.name} shows you</h2>
          <p className="mt-3 text-sm text-faint">Examples</p>
          <div aria-hidden="true" className="scene-seam relative mt-6 h-0.5"><div className="seam absolute inset-0"><span className="seam-fill" /><span className="seam-head" /></div></div>
          <dl className="plus-deck mt-6 grid gap-4 sm:mt-8">
            {DIFF.map((d, i) => (
              <div key={d.what} className="plus-card panel-raised rounded-[1.5rem] p-5 sm:p-7" style={{ "--i": i } as React.CSSProperties}>
                <dt className="text-[15px] font-semibold sm:text-lg">{d.what}</dt>
                <dd className="mt-4 grid gap-3 text-[15px] leading-relaxed sm:grid-cols-2 sm:gap-4 sm:text-base">
                  <p className="plus-free rounded-xl bg-surface-2 px-4 py-3.5 text-muted"><span className="block text-[11px] font-medium tracking-wide text-faint uppercase">Free</span>{d.free}</p>
                  <p className="plus-lit rounded-xl px-4 py-3.5 text-text"><span className="block text-[11px] font-medium tracking-wide text-ok uppercase">{PLUS.name}</span>{d.plus}</p>
                </dd>
              </div>
            ))}
          </dl>
          <p className="scene-rise mt-6 max-w-3xl text-[15px] text-muted">Coming to {PLUS.name}: {PLUS_SOON.map((x) => x.charAt(0).toLowerCase() + x.slice(1)).join(", ")}. They join your plan when they ship, at the same price.</p>
        </div>
      </div>
    </section>
  );
}

// The promise, welded in as it arrives (globals.css .free-weld), like the landing page's finale.
function FreeStaysFree() {
  return (
    <section aria-labelledby="plus-free" className="mx-auto mt-20 max-w-6xl px-5 sm:mt-28 sm:px-6">
      <div className="max-w-3xl">
        <h2 id="plus-free" className={`${H2} free-weld`}>Free stays free, forever</h2>
        <p className="mt-5 text-lg leading-relaxed text-muted">Free includes your record, signature requests, clubs, and the tools you use to connect your AI. Companies can find you through the signed work you choose to share.</p>
      </div>
    </section>
  );
}
