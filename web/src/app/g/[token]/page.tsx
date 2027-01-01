import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RecordBrainCard } from "@/components/profile/record-brain-card";
import { Logo } from "@/components/ui";
import { buildProofGraph, graphHeadline } from "@/lib/proof-graph";
import { loadProofGraph } from "@/lib/proof-graph-load";

// A member's shared proof graph (supabase/proof-graph.sql, lib/proof-graph.ts): who stands behind
// their work, signed in or not, while they share it. Each signer links to the verify page of what
// they signed. Not indexed by search engines.
export async function generateMetadata({ params }: PageProps<"/g/[token]">): Promise<Metadata> {
  const g = await loadProofGraph((await params).token);
  if (!g) return { title: "Record not found", robots: { index: false, follow: false } };
  const who = `${g.member.first} ${g.member.last}`.trim();
  const { totals } = buildProofGraph({ member: { id: g.member.id, name: who }, milestones: g.milestones });
  return { title: `Who stands behind ${who}'s work`, description: graphHeadline(totals), robots: { index: false, follow: false } };
}

export default function GraphPage({ params }: PageProps<"/g/[token]">) {
  return (
    <main className="min-h-dvh bg-bg text-text">
      <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" prefetch={false} aria-label="Brazework home"><Logo /></Link>
          <span className="text-xs font-medium text-faint">Signed work</span>
        </div>
        <Suspense fallback={<div className="mt-10 h-[32rem] shimmer rounded-3xl" aria-busy="true" />}>
          <Graph params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function Graph({ params }: { params: PageProps<"/g/[token]">["params"] }) {
  const g = await loadProofGraph((await params).token);
  if (!g) {
    return (
      <section className="mt-16 flex flex-1 flex-col items-start">
        <h1 className="text-3xl font-semibold tracking-tight">No record at this link</h1>
        <p className="mt-3 max-w-md text-muted">The link may be mistyped, or its owner stopped sharing it. Brazework only shows work that someone signed, and only while its owner keeps it public.</p>
        <Link href="/" prefetch={false} className="mt-8 inline-flex h-11 items-center rounded-lg bg-accent px-5 text-[0.9375rem] font-medium text-on-accent hover:opacity-90">What is Brazework?</Link>
      </section>
    );
  }
  const who = `${g.member.first} ${g.member.last}`.trim() || "A Brazework member";
  return (
    <>
      <header className="mt-8">
        <h1 data-graph-member className="text-[clamp(1.6rem,5vw,2.4rem)] leading-[1.08] font-semibold tracking-[-0.03em]">{who}</h1>
        {g.member.headline && <p className="mt-1 text-[0.9375rem] text-text-2">{g.member.headline}</p>}
      </header>
      <div className="mt-6">
        {g.milestones.length ? (
          <RecordBrainCard member={{ id: g.member.id, name: who, first: g.member.first }} milestones={g.milestones} own={false} mode="read" />
        ) : (
          <p className="rounded-2xl border border-line bg-surface p-5 text-sm text-muted">Nothing signed and public yet.</p>
        )}
      </div>
      <p className="mt-4 text-sm leading-relaxed text-muted">
        Every line is a signature. A club officer verifies work from their club; a professor, coworker or mentor signs from their university or work email. Open any name to see what they signed, the evidence and when. The member can&apos;t sign their own work or edit it after it&apos;s signed.
      </p>
      <section className="mt-auto pt-12">
        <Link href="/signup" prefetch={false} className="inline-flex h-11 items-center rounded-lg border border-line px-5 text-[0.9375rem] font-medium hover:bg-hover">Start your own record</Link>
      </section>
    </>
  );
}
