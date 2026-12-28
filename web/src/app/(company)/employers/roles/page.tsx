import type { Metadata } from "next";
import { ArrowRight, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EmptyState, PageHeader, Skeleton } from "@/components/app/page-ui";
import { Bench, jointsOf, linkJoints } from "@/components/torch/brief-view";
import { LocalTime } from "@/components/torch/local-time";
import { MiniSeam, Seam } from "@/components/torch/seam";
import { cn } from "@/lib/forge";
import { deskOrder, nextUp, readAt, stepOf, toldYou, type DeskRow, type KindStat } from "@/lib/torch/desk";
import { fieldLabel, type Report } from "@/lib/torch/rules";
import { STATUS, shortDay, torchCompany } from "./company";
import { CreateRoleForm, DeskInvite } from "./roles-client";

// A company's desk for Torch interviews (Linear BRA-162, torch-brief.sql): the next interview's brief on
// the bench, then every candidate with the one thing to do next, the roles, and which questions told the
// team something. Only the company's admins, and never indexed.
export const metadata: Metadata = { title: "Interviews", robots: { index: false, follow: false } };

export default function RolesPage() {
  return <div className="w-full"><Suspense fallback={<Skeleton className="h-96" />}><Desk /></Suspense></div>;
}

type RoleRow = { id: string; title: string; field: string; skills: string[]; state: string; created_at: string; invited: number; started: number; submitted: number; reported: number };

async function Desk() {
  const { viewer, company, on, briefs } = await torchCompany();
  if (!viewer.user) redirect("/login");
  if (!company) redirect("/company/start");
  if (!on) {
    return <><PageHeader title="Know what to ask." subtitle="Your candidate tells Torch about something they built. Your engineer gets one page with the two questions to ask." back={{ href: "/org", label: company.name }} />
      <EmptyState title="Interviews open once your company is verified" body="Only a verified company's admins can send them." /></>;
  }
  const db = viewer.supabase;
  const [{ data: r, error }, desk, told] = await Promise.all([
    db.rpc("org_roles", { p_org: company.id }),
    briefs ? db.rpc("org_desk", { p_org: company.id }) : null,
    briefs ? db.rpc("org_question_stats", { p_org: company.id }) : null,
  ]);
  const roles = (r ?? []) as RoleRow[], open = roles.filter((x) => x.state === "open").map(({ id, title }) => ({ id, title })), now = readAt();
  const rows = deskOrder((desk?.data ?? []) as DeskRow[], now), next = nextUp(rows, now), stats = toldYou((told?.data ?? []) as KindStat[]);
  const { data: org } = next?.has_brief ? await db.rpc("org_interview", { p_id: next.id }) : { data: null };
  const brief = (org as { report?: Partial<Report> } | null)?.report?.brief;
  const failed = error || desk?.error;
  return (
    <>
      <Bench
        top={<p className="bench-s mb-4">{next ? (next.meets_at && Date.parse(next.meets_at) > now ? <>Next interview: <LocalTime at={next.meets_at} /></> : "Newest brief") : company.name}</p>}
        title={next ? next.title || next.email : "Know what to ask."}
        split
        seam={brief ? <Seam joints={jointsOf(brief)} label="What they explained to Torch" /> : next && next.status !== "reported" ? <Seam joints={linkJoints(next.status)} label="Where their link is" /> : null}
      >
        {next ? <p className="bench-s mt-3 flex flex-wrap gap-x-4">{next.title && <span className="break-all">{next.email}</span>}<span>{next.role_title}</span></p>
          : <p className="bench-p max-w-xl">Your candidate tells Torch about something they built. Your engineer gets one page with the two questions to ask. Send your first link below.</p>}
        {next && next.status !== "reported" && <p className="bench-p max-w-xl">They haven&apos;t sent their answers yet. If the call comes first, two general questions are ready.</p>}
        {next && <Link href={`/employers/interviews/${next.id}`} className="key mt-7">{next.has_brief ? "Read the brief" : next.status === "reported" ? "Read the report" : "See the questions"} <ArrowRight className="size-4" aria-hidden="true" /></Link>}
      </Bench>

      <div className={cn("relative z-1 mx-[clamp(0.6rem,2vw,1.75rem)] -mt-13", !!roles.length && "app-rail")}>
        {failed ? <p role="alert" className="lift px-6 py-5 text-sm text-danger">We couldn&apos;t load your interviews. Refresh to try again.</p> : (
          <section aria-label="Candidates" className="lift overflow-hidden">
            <details className="desk-invite group" open={!rows.length}>
              <summary>
                <h2 className="text-[1.2rem] font-[450] tracking-[-0.02em]">{rows.length ? "Candidates" : "Who are you interviewing?"}</h2>
                {!!rows.length && <span className="desk-add"><Plus className="size-4 transition group-open:rotate-45" aria-hidden="true" /> <span className="group-open:hidden">Invite someone</span><span className="hidden group-open:inline">Close</span></span>}
              </summary>
              <DeskInvite orgId={company.id} roles={open} />
            </details>
            {!!rows.length && (
              <ul className="desk-list border-t border-line">
                {rows.slice(0, 12).map((c) => <Row key={c.id} c={c} now={now} />)}
              </ul>
            )}
            {rows.length > 12 && (
              <details className="group border-t border-line">
                <summary className="cursor-pointer list-none px-6 py-4 text-[14.5px] font-medium hover:bg-hover [&::-webkit-details-marker]:hidden"><span className="group-open:hidden">Show the other {rows.length - 12}</span><span className="hidden group-open:inline">Show fewer</span></summary>
                <ul className="desk-list border-t border-line">{rows.slice(12).map((c) => <Row key={c.id} c={c} now={now} />)}</ul>
              </details>
            )}
          </section>
        )}

        <div className="app-aside">
      {!!roles.length && <section aria-labelledby="roles-h" className="lift p-5 sm:p-6">
        <h2 id="roles-h" className="text-[1.2rem] font-[450] tracking-[-0.02em]">Roles</h2>
        <ul className="mt-3 -mx-2">
          {roles.map((x) => (
            <li key={x.id}>
              <Link href={`/employers/roles/${x.id}`} aria-label={`Role: ${x.title}`} className="role-row">
                <span className="min-w-0"><span className="block truncate font-medium">{x.title}</span><span className="block truncate text-[13.5px] text-muted">{fieldLabel(x.field)}{x.skills.length ? ` · ${x.skills.join(", ")}` : ""}</span></span>
                <span className={cn("shrink-0 text-[13.5px] tabular-nums", x.reported ? "font-medium text-brand" : "text-muted")}>{x.state === "closed" ? "Closed" : x.reported ? `${x.reported} ready` : "None yet"}</span>
              </Link>
            </li>
          ))}
        </ul>
        <details className="well group mt-4 p-5!">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[15px] font-medium text-text"><Plus className="size-4 text-muted! transition group-open:rotate-45" aria-hidden="true" /> Add a role</summary>
          <div className="mt-4"><CreateRoleForm orgId={company.id} /></div>
        </details>
      </section>}

      {briefs && !!rows.length && <section aria-labelledby="told-h" className="lift p-5 sm:p-6">
        <h2 id="told-h" className="text-[1.2rem] font-[450] tracking-[-0.02em]">What your questions showed</h2>
        <p className="mt-1.5 text-[14.5px] text-muted">{stats.length ? "From your team's marks after each call. Only your company sees this." : "After a call, mark how each answer went. The kinds of question that tell you the most will show up here."}</p>
        {!!stats.length && (
          <ul className="mt-5 grid gap-6">
            {stats.map((k) => (
              <li key={k.kind}>
                <p className="flex items-baseline justify-between gap-3 text-[15px]"><span className="font-medium">{k.label}</span><span className="text-[13.5px] text-muted tabular-nums">asked {k.asked === 1 ? "once" : `${k.asked} times`}</span></p>
                <div className="told mt-2.5" aria-hidden="true"><i style={{ width: `${(k.held_up / k.asked) * 100}%` }} /><i className="is-partly" style={{ width: `${(k.partly / k.asked) * 100}%` }} /></div>
                <p className="mt-2 text-[13.5px] text-muted">{k.line}</p>
              </li>
            ))}
          </ul>
        )}
      </section>}
        </div>
      </div>
    </>
  );
}

/** One candidate, and the one thing to do about them. */
function Row({ c, now }: { c: DeskRow; now: number }) {
  const step = stepOf(c, now), s = STATUS[c.status] ?? STATUS.sent;
  return (
    <li>
      <Link href={`/employers/interviews/${c.id}`} className="desk-row" data-step={step.id} aria-label={`${c.email}: ${step.label}`}>
        <span className="min-w-0"><span className="block truncate font-medium">{c.title || c.email}</span><span className="block truncate text-[13.5px] text-muted">{c.title ? `${c.email} · ` : ""}{c.role_title}</span>{c.meets_at && <span className="desk-when-in mt-0.5 block text-[13px] text-faint"><LocalTime at={c.meets_at} /></span>}</span>
        <span className="desk-when text-[13.5px] text-muted">{c.meets_at ? <LocalTime at={c.meets_at} /> : `Sent ${shortDay(c.created_at)}`}</span>
        <span className="desk-bar">{c.answers.length ? <MiniSeam answers={c.answers} /> : null}</span>
        <span className={cn("inline-flex items-center justify-end gap-1 text-[14px]", step.do ? "font-medium text-brand" : "text-muted")}>{step.do ? step.label : s.chip}{step.do && <ChevronRight className="size-4" aria-hidden="true" />}</span>
      </Link>
    </li>
  );
}
