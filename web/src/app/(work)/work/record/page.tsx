import type { Metadata } from "next";
import { BadgeCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EmptyState, PageHeader, Skeleton } from "@/components/app/page-ui";
import { Button } from "@/components/ui";
import { notesKey, openNotes } from "@/lib/promo-notes";
import { getViewer } from "@/lib/supabase/server";
import type { Signer } from "@/components/work/signed-badge";
import { RecordItem, type RecordRow } from "./record-item";

export const metadata: Metadata = { title: "My record" };

// My record (Linear BRA-150): every claim with where it stands (draft, waiting, signed, voided, changes
// asked), the signature and its tamper check, and the private promotion entry, opened only here.
export default function RecordPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="My record" subtitle="Your signed work, and what's still waiting. Only you see the private entries; nothing here is public unless you share a link."
        actions={<Button href="/work">Log this week</Button>} />
      <Suspense fallback={<Skeleton className="mt-6 h-80" />}>
        <Record />
      </Suspense>
    </div>
  );
}

type Raw = Omit<RecordRow, "promo" | "signer"> & { notes_enc: string | null; signer: Signer | null };

async function Record() {
  const { user, supabase } = await getViewer();
  if (!user) redirect("/login?next=/work/record");
  const { data, error } = await supabase.rpc("my_work_record");
  if (error) return <p className="mt-6 text-sm text-muted">Your record isn&apos;t switched on yet on this server.</p>;
  const key = notesKey();
  const rows: RecordRow[] = ((data ?? []) as Raw[]).map(({ notes_enc, ...r }) => ({ ...r, promo: notes_enc && key ? openNotes(notes_enc, user.id, key) : null }));
  if (!rows.length) {
    return <div className="mt-6"><EmptyState icon={<BadgeCheck className="size-5" />} title="Nothing logged yet" body="Log what you did this week. In two minutes you'll have a line your lead can sign." action={<Button href="/work">Log this week</Button>} /></div>;
  }
  const signed = rows.filter((r) => r.status === "verified").length;
  return (
    <>
      <p className="mt-4 text-sm text-muted">{signed} signed · {rows.length - signed} waiting or in draft</p>
      <div className="mt-4 flex flex-col gap-4">{rows.map((r) => <RecordItem key={r.id} r={r} />)}</div>
    </>
  );
}
