import type { Metadata } from "next";
import { ArrowLeft, ExternalLink, MessageCircleQuestion } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader, Panel, Skeleton } from "@/components/app/page-ui";
import { WorkCheckReportView } from "@/components/check/report";
import { LINK_DAYS, STATUS_COPY, isWaiting, reportFrom, shortDate, type OrgWorkCheck } from "@/lib/work-check";
import { ReportTools } from "../checks-client";
import { myCompany } from "../company";

// One work check's report (Linear BRA-133): the shared report view (components/check/report.tsx) with a
// side panel for the interview. Only the company's admins can open it (org_work_check refuses anyone
// else), it is never indexed, and it prints as the report alone (globals.css, [data-print-report]).
export const metadata: Metadata = { title: "Work check report", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function CheckReportPage({ params }: PageProps<"/org/checks/[id]">) {
  return (
    <div className="mx-auto max-w-3xl xl:max-w-5xl">
      <Suspense fallback={<><PageHeader title="Work check" back={{ href: "/org/checks", label: "All checks" }} /><Skeleton className="mt-6 h-96" /></>}>
        <CheckReport params={params} />
      </Suspense>
    </div>
  );
}

async function CheckReport({ params }: { params: PageProps<"/org/checks/[id]">["params"] }) {
  const { id } = await params;
  const { viewer, company, on } = await myCompany();
  if (!viewer.user) redirect("/login");
  if (!company || !on || !UUID.test(id)) notFound();
  const { data, error } = await viewer.supabase.rpc("org_work_check", { p_id: id });
  // Someone else's check reads exactly like no check at all.
  if (error || !data) notFound();
  const c = data as OrgWorkCheck;
  const back = { href: "/org/checks", label: "All checks" };
  const done = reportFrom(c);

  if (!done) {
    const s = STATUS_COPY[c.status] ?? STATUS_COPY.sent;
    const line = isWaiting(c.status)
      ? `Sent ${shortDate(c.created_at)}. The link works for ${LINK_DAYS} days; the report shows here once they send their answers.`
      : c.status === "submitted" ? `They sent their answers ${shortDate(c.submitted_at)}. Torch is reading the code and writing the report.`
      : c.status === "expired" ? "The link expired before they sent their answers. You can send a new check from the list."
      : "You withdrew this check, so its link no longer works.";
    return (
      <>
        <PageHeader title={isWaiting(c.status) ? `Waiting on ${c.email}` : c.email} subtitle={`Applied for ${c.role_title}`} back={back}
          meta={<span className="inline-flex items-center gap-2">Where it stands: <span data-testid="check-status" className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[max(12px,0.8125rem)] font-medium text-text-2">{s.chip}</span></span>} />
        <Panel className="mt-6 text-sm text-text-2"><p>{line}</p><p className="mt-2 text-xs text-faint">Until they send it, you see only that the check exists: never their project or answers in progress.</p></Panel>
      </>
    );
  }

  const { report, followUps, repoUrl } = done;
  return (
    <div data-print-report>
      {/* The report carries its own heading (the applicant and the role), so the page adds only the way back. */}
      <Link href={back.href} className="mt-2 mb-3 inline-flex h-8 items-center gap-1.5 text-sm text-muted transition hover:text-text print:hidden"><ArrowLeft className="size-4" /> {back.label}</Link>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] print:block">
        <WorkCheckReportView report={report} />
        <aside aria-label="For the interview" className="flex flex-col gap-4 print:mt-6">
          {followUps.length > 0 && (
            <section aria-label="Ask in the interview" className="rounded-xl bg-brand-soft p-5 print:border print:border-line">
              <h2 className="flex items-center gap-2 text-[0.9375rem] font-semibold"><MessageCircleQuestion className="size-4" aria-hidden="true" /> Ask in the interview</h2>
              <p className="mt-1.5 text-sm text-text-2">Torch&apos;s follow-ups, aimed at the thinnest answer:</p>
              <ul className="mt-2.5 flex list-disc flex-col gap-2 pl-5 text-sm leading-snug">{followUps.map((f) => <li key={f}>{f}</li>)}</ul>
            </section>
          )}
          <Panel className="text-sm">
            <h2 className="text-[max(12px,0.8125rem)] font-medium text-muted">The project</h2>
            <p className="mt-1.5 font-medium">{report.project.name}</p>
            {report.project.summary && <p className="mt-0.5 text-muted">{report.project.summary}</p>}
            {repoUrl && <a href={repoUrl} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 inline-flex items-center gap-1.5 font-medium underline-offset-2 hover:underline print:hidden">Open on GitHub <ExternalLink className="size-3.5" aria-hidden="true" /></a>}
            {repoUrl && <p className="mt-1 hidden break-all text-xs text-faint print:block">{repoUrl}</p>}
          </Panel>
          <ReportTools />
        </aside>
      </div>
    </div>
  );
}
