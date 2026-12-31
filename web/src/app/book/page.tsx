import type { Metadata } from "next";
import Link from "next/link";
import { BwSite } from "@/components/home/site";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { plusOnSale } from "@/lib/billing";
import { SALES, SALES_KINDS, type SalesKind } from "@/lib/pricing";
import { getViewer } from "@/lib/supabase/server";
import { BookForm } from "./book-form";
import { GuestBookForm } from "./guest-form";

export const metadata: Metadata = { title: "Book a pilot", description: "Talk to the Brazework founders about a school pilot, hiring tools, chapter sponsorships or challenges." };

// /book?kind=talent|chapter|challenge|school|plus[&club=<id>]: a request for the founders, from the
// pricing cards, a club's "Sponsor this chapter" and Find builders. Signed in, so it carries the
// account's email; signed out, it takes a name and work email (guest-form.tsx, BRA-109). The Plus
// waitlist still asks to log in and comes back here.
export default function BookPage({ searchParams }: PageProps<"/book">) {
  return (
    <BwSite>
      <main className="mx-auto max-w-xl px-5 pt-32 pb-24 sm:px-6">
        <Suspense fallback={<div className="h-96 shimmer rounded-3xl" aria-busy="true" />}>
          <Book searchParams={searchParams} />
        </Suspense>
      </main>
    </BwSite>
  );
}

async function Book({ searchParams }: { searchParams: PageProps<"/book">["searchParams"] }) {
  const sp = await searchParams;
  const kind: SalesKind = (SALES_KINDS as readonly string[]).includes(String(sp.kind)) ? (sp.kind as SalesKind) : "talent";
  // Once Plus is on sale there's no waitlist: an old waitlist link goes to checkout (BRA-145).
  if (kind === "plus" && plusOnSale()) redirect("/plus");
  const club = typeof sp.club === "string" && /^[A-Za-z0-9-]{1,64}$/.test(sp.club) ? sp.club : "";
  const { supabase, user } = await getViewer();
  const here = `/book?kind=${kind}${club ? `&club=${club}` : ""}`;
  const { data: c } = club && user ? await supabase.from("communities").select("name").eq("id", club).maybeSingle() : { data: null };
  return (
    <>
      <h1 className="text-[clamp(2rem,5vw,2.75rem)] leading-[1.05] font-semibold tracking-[-0.03em]">{kind === "school" ? "Start a pilot" : kind === "plus" ? "Plus waitlist" : kind === "chapter" ? "Sponsor a chapter" : "Book a pilot"}</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">Tell us what you want to set up. A founder will reply within a day.</p>
      <div className="mt-8">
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
      </div>
    </>
  );
}
