import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { EmptyState, PageHeader, Skeleton } from "@/components/app/page-ui";
import { ReceiptCard } from "@/components/torch/views";
import type { Receipt, Result } from "@/lib/torch/rules";
import { shortDay, torchCompany } from "../roles/company";

// Receipts people shared with an address at the company's domain (Linear BRA-162). A receipt leaves
// this list the moment its owner turns the link off.
export const metadata: Metadata = { title: "Shared with you", robots: { index: false, follow: false } };

export default function ReceiptsPage() {
  return <div className="w-full"><Suspense fallback={<Skeleton className="h-96" />}><Body /></Suspense></div>;
}

type Row = { share_id: string; company_email: string; title: string; result: Result | null; shared_at: string; receipt: Partial<Receipt> };

async function Body() {
  const { viewer, company, on } = await torchCompany();
  if (!viewer.user) redirect("/login");
  if (!company || !on) notFound();
  const { data } = await viewer.supabase.rpc("org_shared_receipts", { p_org: company.id });
  const rows = (data ?? []) as Row[];
  return (
    <>
      <PageHeader title="Shared with you" subtitle={`Cards people sent to an address at ${company.domain ?? "your company"}. Each one shows what they explained to Torch, and what it's based on.`} back={{ href: "/employers/roles", label: "Roles" }} />
      {!rows.length ? <div className="mt-6"><EmptyState title="Nothing shared yet" body="When someone shares a Brazework card with an address at your domain, it shows up here." /></div> : (
        <ul className="mt-6 flex flex-col gap-5">
          {rows.map((r) => <li key={r.share_id}><p className="mb-2 text-xs text-faint">Sent to {r.company_email} · {shortDay(r.shared_at)}</p><ReceiptCard receipt={r.receipt} result={r.result} /></li>)}
        </ul>
      )}
    </>
  );
}
