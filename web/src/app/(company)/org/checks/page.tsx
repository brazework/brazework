import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { EmptyState, PageHeader, Skeleton } from "@/components/app/page-ui";
import { cn } from "@/lib/forge";
import { RESULT_COPY, type CheckResult } from "@/lib/work-check-report";
import { STATUS_COPY, canWithdraw, counts, shortDate, type CheckRow } from "@/lib/work-check";
import { SendCheckForm, WithdrawCheck } from "./checks-client";
import { myCompany } from "./company";

// A company's work checks (Linear BRA-133): send one on a line, see who you're waiting on and which
// reports are ready, newest first. Only the company's admins, and never indexed.
export const metadata: Metadata = { title: "Work checks", robots: { index: false, follow: false } };

const TITLE = "See how they explain their work.";
const HOW = "Send an applicant a link. They show one project and answer three questions about it, about five minutes. Torch reads the code and their answers and writes you a one-page report.";

export default function ChecksPage() {
  return (
    <div className="mx-auto max-w-3xl xl:max-w-5xl">
      <Suspense fallback={<><PageHeader title={TITLE} subtitle={HOW} /><Skeleton className="mt-6 h-96" /></>}>
        <Checks />
      </Suspense>
    </div>
  );
}

const CHIP: Record<(typeof STATUS_COPY)[keyof typeof STATUS_COPY]["tone"], string> = {
  muted: "bg-surface-2 text-text-2",
  info: "bg-info/10 text-info",
  wait: "bg-wait/10 text-wait",
  ok: "bg-ok/10 text-ok",
  faint: "bg-surface-2 text-faint",
};
const DOT: Record<CheckResult, string> = { green: "bg-ok", yellow: "bg-wait", red: "bg-danger" };

function Count({ n, label }: { n: number; label: string }) {
  return (
    <div className="panel-raised min-w-[7.5rem] rounded-xl px-4 py-3">
      <div className="text-2xl font-semibold tabular-nums">{n}</div>
      <div className="text-[max(12px,0.8125rem)] text-muted">{label}</div>
    </div>
  );
}

async function Checks() {
  const { viewer, company, on } = await myCompany();
  if (!viewer.user) redirect("/login");
  // Only a company's admins have a Checks page; anyone else gets the same 404 as someone else's report.
  if (!company) notFound();
  if (!on) {
    return (
      <>
        <PageHeader title={TITLE} subtitle={HOW} back={{ href: "/org", label: company.name }} />
        <EmptyState title="Work checks open once your company is verified" body="Only a verified company's admins can send them." action={<Link href="/org" className="text-sm font-medium underline underline-offset-2">Go to your organization</Link>} />
      </>
    );
  }
  const { data, error } = await viewer.supabase.rpc("org_work_checks", { p_org: company.id });
  const rows = (data ?? []) as CheckRow[];
  const { waiting, ready } = counts(rows);
  return (
    <>
      <PageHeader title={TITLE} subtitle={HOW} back={{ href: "/org", label: company.name }}
        actions={<div className="flex gap-3" aria-label="Your checks at a glance" role="group"><Count n={waiting} label="Waiting on them" /><Count n={ready} label="Ready to read" /></div>} />

      <div className="mt-5"><SendCheckForm /></div>

      <section aria-label="Your work checks" className="panel-raised mt-6 overflow-hidden rounded-xl">
        <div className="hidden grid-cols-[2.2fr_1.8fr_1.3fr_1.7fr_0.8fr] gap-3 border-b border-line bg-surface-2/50 px-5 py-2.5 text-xs font-medium text-muted md:grid" aria-hidden="true">
          <div>Applicant</div><div>Role</div><div>Where it stands</div><div>Result</div><div className="text-right">Sent</div>
        </div>
        {error && <p role="alert" className="px-5 py-4 text-sm text-danger">We couldn&apos;t load your checks. Refresh to try again.</p>}
        {!error && !rows.length && <p className="px-5 py-6 text-sm text-muted">No checks yet. Send your first one above: the applicant gets the link by email.</p>}
        <ul>
          {rows.map((r) => {
            const s = STATUS_COPY[r.status] ?? STATUS_COPY.sent;
            const res = r.status === "reported" && r.result ? RESULT_COPY[r.result] : null;
            return (
              <li key={r.id} aria-label={`Work check: ${r.email}`} data-status={r.status} className="grid grid-cols-2 items-center gap-x-3 gap-y-1.5 border-b border-line/70 px-5 py-3.5 text-sm last:border-b-0 md:grid-cols-[2.2fr_1.8fr_1.3fr_1.7fr_0.8fr] md:py-0 md:min-h-14">
                <div className="col-span-2 min-w-0 truncate font-medium md:col-span-1">{r.email}</div>
                <div className="col-span-2 min-w-0 truncate text-muted md:col-span-1">{r.role_title}</div>
                <div><span className={cn("inline-block rounded-full px-2.5 py-0.5 text-[max(12px,0.8125rem)] font-medium", CHIP[s.tone])}>{s.chip}</span></div>
                <div className="min-w-0">
                  {res && r.result ? (
                    <Link href={`/org/checks/${r.id}`} className="inline-flex items-center gap-2 font-medium hover:underline underline-offset-2">
                      <span className={cn("size-2.5 shrink-0 rounded-full", DOT[r.result])} aria-hidden="true" />{res.label} <span className="inline-flex items-center gap-0.5 text-text-2">Read <ArrowRight className="size-3.5" aria-hidden="true" /></span>
                    </Link>
                  ) : (
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <Link href={`/org/checks/${r.id}`} className="text-faint hover:text-text-2">{s.hint}</Link>
                      {canWithdraw(r.status) && <WithdrawCheck id={r.id} email={r.email} />}
                    </span>
                  )}
                </div>
                <div className="col-span-2 font-mono text-[max(12px,0.8125rem)] text-muted md:col-span-1 md:text-right">{shortDate(r.created_at, false)}</div>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="mt-4 text-[max(12px,0.8125rem)] text-muted">Proof the applicant chose to share, not a background check. Torch explains; your team decides.</p>
    </>
  );
}
