import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/app/page-ui";
import { Asks, Bench, BriefSeam, linkJoints } from "@/components/torch/brief-view";
import { CopyBrief } from "@/components/torch/copy-brief";
import { Seam } from "@/components/torch/seam";
import { ReportView } from "@/components/torch/views";
import { briefText, generalQuestions, type Marked } from "@/lib/torch/brief";
import type { EvidenceKind, Report } from "@/lib/torch/rules";
import { STATUS, torchCompany } from "../../roles/company";
import { InterviewTime, OutcomeButtons } from "../../roles/roles-client";

// The brief on one candidate (Linear BRA-162, torch-brief.sql), for the company's admins only: what they
// explained, what they didn't, and the two questions to ask, then the evidence under it. Before it's ready
// it shows where things stand and two general questions, and nothing the candidate wrote.
export const metadata: Metadata = { title: "Interview brief", robots: { index: false, follow: false } };

export default function InterviewPage({ params }: PageProps<"/employers/interviews/[id]">) {
  return <div className="w-full"><Suspense fallback={<Skeleton className="h-96" />}><Body params={params} /></Suspense></div>;
}

type Org = {
  id: string; email: string; company: string; role_id: string; role_title: string; skills: string[]; status: string; result: Report["result"] | null; outcome: string | null;
  described_only: boolean; title: string; report: Partial<Report>; evidence: { label: string; kind: EvidenceKind; location: string; summary: string }[];
  turns: { seq: number; speaker: string; kind: string; body: string }[];
};

async function Body({ params }: { params: PageProps<"/employers/interviews/[id]">["params"] }) {
  const { id } = await params;
  const { viewer, company, on, briefs } = await torchCompany();
  if (!viewer.user) redirect("/login");
  if (!company || !on || !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [{ data, error }, extra] = await Promise.all([
    viewer.supabase.rpc("org_interview", { p_id: id }),
    briefs ? viewer.supabase.rpc("brief_marks", { p_id: id }) : null,
  ]);
  if (error || !data) notFound();
  const i = data as Org, x = (extra?.data ?? { meets_at: null, marks: [] }) as { meets_at: string | null; marks: Marked[] };
  const ready = i.status === "reported", brief = ready ? i.report.brief : undefined;
  const live = !["expired", "withdrawn"].includes(i.status);
  const about = (
    <div className="bench-s mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className="break-all">{i.email}</span><span>{i.role_title}</span>{briefs && live && <InterviewTime id={i.id} at={x.meets_at} />}
      {live && (brief || !ready) && <CopyBrief text={briefText(ready ? i.title : `Interview with ${i.email.split("@")[0]}`, i.role_title, brief?.questions ?? generalQuestions(i.skills ?? []))} />}
    </div>
  );
  const back = <Link href="/employers/roles" className="bench-s mb-6 inline-flex items-center gap-1.5"><ArrowLeft className="size-4" aria-hidden="true" /> Interviews</Link>;
  if (!ready) {
    return (
      <>
        <Bench top={back} split seam={live && <Seam joints={linkJoints(i.status)} label="Where their link is" />} title={live ? `Waiting on ${i.email.split("@")[0]}.` : `This link ${i.status === "expired" ? "expired" : "was withdrawn"}.`}>
          {about}
          <p className="bench-p max-w-2xl">{WAITING[i.status] ?? STATUS[i.status]?.chip} Nothing they write shows here until they send it.{live ? " If your call comes first, these two questions work for any project." : ""}</p>
        </Bench>
        {live && <Asks questions={generalQuestions(i.skills ?? [])} />}
      </>
    );
  }
  return (
    <>
      <Bench top={back} title={i.title} seam={brief && <BriefSeam brief={brief} />}>{about}</Bench>
      {brief && <Asks questions={brief.questions} answers={brief.answers} id={briefs ? i.id : undefined} marks={x.marks} />}
      {brief?.by === "rules" && <p className="mt-4 px-6 text-sm text-muted">Torch couldn&apos;t write tailored questions this time, so these are general ones about the same topics.</p>}
      <div className={brief ? "mt-10 grid gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]" : "relative z-1 -mt-13 grid gap-8 px-3 xl:grid-cols-[minmax(0,1fr)_20rem]"}>
        <ReportView report={i.report} evidence={i.evidence} turns={i.turns} described={i.described_only} />
        <div className="px-6 sm:px-8 xl:px-0 xl:pt-6"><OutcomeButtons id={i.id} current={i.outcome} /></div>
      </div>
    </>
  );
}

const WAITING: Record<string, string> = {
  sent: "The link is in their inbox, not opened yet.", opened: "They've opened the link but haven't started.", started: "They're answering Torch's questions now.",
  submitted: "They've sent it, and Torch is writing the brief.", expired: "You can send them a new one from the role.", withdrawn: "",
};
