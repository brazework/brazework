import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/app/page-ui";
import { CalendarBrief } from "@/components/torch/calendar-brief";
import { CopyBrief } from "@/components/torch/copy-brief";
import { ReportView } from "@/components/torch/views";
import { briefText, generalQuestions, type Marked } from "@/lib/torch/brief";
import type { EvidenceKind, Report } from "@/lib/torch/rules";
import { picturesOfResults } from "@/lib/pictures";
import { besideWork, type BriefWork } from "@/lib/torch/beside";
import { STATUS, torchCompany } from "../../roles/company";
import { InterviewTime, OutcomeButtons } from "../../roles/roles-client";
import { Explained, Questions } from "./brief-page";
import "@/components/torch/brief.css";
import "./brief-page.css";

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
  // Photos of the work each question is about, when this person has already said yes to the company (torch-introductions.sql).
  const work = brief ? ((await viewer.supabase.rpc("brief_work", { p_id: id })).data ?? []) as BriefWork[] : [];
  const pics = await picturesOfResults(viewer.supabase, work.map((w) => w.id));
  const beside = brief ? besideWork(brief.questions, brief.answers, work.filter((w) => pics[w.id]), [i.title, i.role_title].join(" ")) : [];
  const live = !["expired", "withdrawn"].includes(i.status);
  const text = briefText(ready ? i.title : `Interview with ${i.email.split("@")[0]}`, i.role_title, brief?.questions ?? generalQuestions(i.skills ?? []));
  const top = (title: string, more?: React.ReactNode) => (
    <header className="bf-top">
      <Link href="/employers/roles" className="bf-back"><ArrowLeft className="size-4" aria-hidden="true" /> Briefs</Link>
      <h1>{title}</h1>
      <div className="bf-meta">
        <span>{i.email}</span><span>{i.role_title}</span>{briefs && live && <InterviewTime id={i.id} at={x.meets_at} />}
        {live && (brief || !ready) && <><CopyBrief text={text} />{x.meets_at && <CalendarBrief id={i.id} title={`Interview: ${i.role_title}`} text={text} at={x.meets_at} />}</>}
      </div>
      {more}
    </header>
  );
  if (!ready) {
    const who = i.email.split("@")[0];
    return (
      <div className="bf">
        {top(live ? `Waiting on ${who}.` : `This link ${i.status === "expired" ? "expired" : "was withdrawn"}.`,
          <p>{WAITING[i.status] ?? STATUS[i.status]?.chip} Nothing they write shows here until they send it.{live ? " If your call comes first, these two questions work for any project." : ""}</p>)}
        {live && <div className="bf-sheet"><Questions questions={generalQuestions(i.skills ?? [])} /></div>}
      </div>
    );
  }
  const report = <ReportView report={i.report} evidence={i.evidence} turns={i.turns} described={i.described_only} />;
  return (
    <div className="bf">
      {top(i.title)}
      {brief && <div className="bf-sheet">
        <Explained answers={brief.answers} />
        <Questions questions={brief.questions} answers={brief.answers} id={briefs ? i.id : undefined} marks={x.marks} beside={beside.map((w) => w && { pic: pics[w.id][0], title: w.title, by: w.by })} />
        {brief.by === "rules" && <p className="bf-note">Torch couldn&apos;t write tailored questions this time, so these are general ones about the same topics.</p>}
      </div>}
      <div className="bf-after">
        {brief ? <details className="bf-more"><summary>What this is based on, and the whole conversation</summary>{report}</details> : report}
        <OutcomeButtons id={i.id} current={i.outcome} />
      </div>
    </div>
  );
}

const WAITING: Record<string, string> = {
  sent: "The link is in their inbox, not opened yet.", opened: "They've opened the link but haven't started.", started: "They're answering Torch's questions now.",
  submitted: "They've sent it, and Torch is writing the brief.", expired: "You can send them a new one from the role.", withdrawn: "",
};
