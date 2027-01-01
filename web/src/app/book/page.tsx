import type { Metadata } from "next";
import Link from "next/link";
import { NOT_YET, introductionsOn } from "@/lib/introductions";
import { PageHero } from "@/components/home/page-hero";
import { BwSite } from "@/components/home/site";
import { Suspense } from "react";
import { HIRE, SALES, SALES_KINDS, type SalesKind } from "@/lib/pricing";
import { getViewer } from "@/lib/supabase/server";
import { BookForm } from "./book-form";
import { GuestBookForm } from "./guest-form";

export const metadata: Metadata = { title: "Book a pilot", description: "Talk to the Brazework founders about hiring tools, chapter sponsorships or challenges." };

// What a company can expect after it asks, in the plan's own terms (/pricing).
const NEXT = [
  { title: "You tell us what you need", body: "Two sentences about the work. No job description." },
  { title: introductionsOn() ? "You meet three people" : "We write when introductions open", body: "Each has built something like it, and someone who saw it signed. Meeting them is free." },
  { title: "You pay when you hire", body: `${HIRE.line}, one flat fee, agreed in writing before your first introduction.` },
];

// /book?kind=talent|chapter|challenge|plus[&club=<id>]: a request for the founders, from the
// pricing cards, a club's "Sponsor this chapter" and Find builders. Signed in, so it carries the
// account's email; signed out, it takes a name and work email (guest-form.tsx, BRA-109). The Plus
// waitlist still asks to log in and comes back here.
export default function BookPage({ searchParams }: PageProps<"/book">) {
  return (
    <BwSite>
      <main>
        <Suspense fallback={<div className="h-[42rem] shimmer" aria-busy="true" />}>
          <Book searchParams={searchParams} />
        </Suspense>
      </main>
    </BwSite>
  );
}

async function Book({ searchParams }: { searchParams: PageProps<"/book">["searchParams"] }) {
  const sp = await searchParams;
  const kind: SalesKind = (SALES_KINDS as readonly string[]).includes(String(sp.kind)) ? (sp.kind as SalesKind) : "talent";
  const club = typeof sp.club === "string" && /^[A-Za-z0-9-]{1,64}$/.test(sp.club) ? sp.club : "";
  const { supabase, user } = await getViewer();
  const here = `/book?kind=${kind}${club ? `&club=${club}` : ""}`;
  const { data: c } = club && user ? await supabase.from("communities").select("name").eq("id", club).maybeSingle() : { data: null };
  return (
    <PageHero hid="book-h" title={kind === "plus" ? "Plus waitlist" : kind === "chapter" ? "Sponsor a chapter" : "Tell us what you need"}
      lead="Tell us what you want to set up. A founder will reply within a day.">
      <div className="mx-auto w-full max-w-[42rem] px-5 pb-24 sm:px-6">
        {user ? (
          <BookForm kind={kind} club={club} clubName={(c?.name as string | undefined) ?? ""} email={user.email ?? ""} />
        ) : kind !== "plus" ? (
          <>
            <GuestBookForm kind={kind} />
            <p className="mt-4 text-sm text-muted">Already on Brazework? <Link href={`/login?next=${encodeURIComponent(here)}`} className="underline underline-offset-2">Log in</Link> and we’ll use your account email.</p>
          </>
        ) : (
          <div className="rounded-2xl border border-line bg-surface p-5">
            <p className="font-medium">{SALES[kind].label}</p>
            <p className="mt-1 text-sm text-muted">{SALES[kind].ask} Log in or create a free account to continue. We’ll use the email on your account to reply.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/login?next=${encodeURIComponent(here)}`} className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-on-accent hover:opacity-90">Log in to continue</Link>
              <Link href="/signup" className="inline-flex h-10 items-center rounded-lg border border-line px-4 text-sm hover:bg-hover">Create an account</Link>
            </div>
          </div>
        )}
        {kind === "talent" && !introductionsOn() && <p className="mt-8 font-medium">{NOT_YET.companies}</p>}
        {kind === "talent" && <ol className="pg-next">{NEXT.map((n, i) => <li key={n.title}><span aria-hidden="true" className="bw-step-num">{i + 1}</span><div><h2>{n.title}</h2><p>{n.body}</p></div></li>)}</ol>}
      </div>
    </PageHero>
  );
}
