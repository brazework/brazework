import type { Metadata } from "next";
import { createHash } from "node:crypto";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Logo } from "@/components/ui";
import { ReceiptCard } from "@/components/torch/views";
import { dbFeatures } from "@/lib/db-features";
import { createAdminClient } from "@/lib/supabase/admin";
import { cardState, type Receipt, type Result } from "@/lib/torch/rules";

// A receipt someone shared (Linear BRA-163). The link is the only key: the server looks up the sha256 of
// the token, counts the view, and shows nothing once the owner turns it off. Never indexed, no referrer.
export const metadata: Metadata = { title: "Work card", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Shared = { receipt: Partial<Receipt>; result: Result | null; title: string; shared_with: string };

export default function Page({ params }: PageProps<"/receipt/[token]">) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 py-10">
      <Link href="/" aria-label="Brazework home" className="mb-8 inline-flex"><Logo /></Link>
      <Suspense fallback={<div className="h-96 shimmer rounded-2xl" />}><Card params={params} /></Suspense>
    </main>
  );
}

async function Card({ params }: { params: PageProps<"/receipt/[token]">["params"] }) {
  await connection(); // read fresh every time, so a link that's turned off stops at once
  const { token } = await params;
  const f = await dbFeatures();
  const admin = createAdminClient();
  let r: Shared | null = null;
  if (f.torchInterviews && f.torchFlow && admin && /^[A-Za-z0-9_-]{20,128}$/.test(token)) {
    const { data } = await admin.rpc("receipt_by_share_hash", { p_hash: createHash("sha256").update(token).digest("hex") });
    r = (data as Shared | null) ?? null;
    if (r && cardState(r.result) !== "ready") r = null; // a person looked again and nothing was clear: no card
  }
  return (
    <>
      {r ? (
        <>
          <ReceiptCard receipt={r.receipt} result={r.result} />
          <p className="mt-4 text-[max(12px,0.8125rem)] text-muted">Shared privately with {r.shared_with}. Torch interviewed the person about their own work and wrote down only what the evidence shows. It&apos;s proof they chose to share, not a background check.</p>
          <p className="mt-6 text-sm"><Link href="/" className="underline underline-offset-2">How Brazework works</Link></p>
        </>
      ) : (
        <div className="rounded-2xl border border-line bg-surface p-6">
          <h1 className="text-xl font-semibold tracking-tight">This link isn&apos;t open</h1>
          <p className="mt-2 text-sm text-muted">The person who shared it may have turned it off. Ask them to share it again.</p>
        </div>
      )}
    </>
  );
}
