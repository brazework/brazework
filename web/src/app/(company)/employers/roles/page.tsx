import type { Metadata } from "next";
import { ChevronRight, Plus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EmptyState, PageHeader, Skeleton } from "@/components/app/page-ui";
import { LocalTime } from "@/components/torch/local-time";
import { cn } from "@/lib/forge";
import { dbFeatures } from "@/lib/db-features";
import { picturesOfResults, type Pic } from "@/lib/pictures";
import type { Brief } from "@/lib/torch/brief";
import { deskOrder, readAt, stepOf, toldYou, type DeskRow, type KindStat } from "@/lib/torch/desk";
import { deskMove } from "@/lib/torch/lead";
import { fieldLabel } from "@/lib/torch/rules";
import { STATUS, shortDay, torchCompany } from "./company";
import { DeskStage } from "./desk-stage";
import { CreateRoleForm, DeskInvite } from "./roles-client";

// A company's desk for Torch interviews (Linear BRA-162, torch-brief.sql): the next interview's brief on
// the bench, then every candidate with the one thing to do next, the roles, and which questions told the
// team something. Only the company's admins, and never indexed.
export const metadata: Metadata = { title: "Briefs", robots: { index: false, follow: false } };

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
  const rows = deskOrder((desk?.data ?? []) as DeskRow[], now), move = deskMove(rows, now), stats = toldYou((told?.data ?? []) as KindStat[]);
  const failed = error || desk?.error;
  // The next brief's two questions, so they can be read before it's opened.
  const next = "who" in move && move.brief ? ((await db.rpc("org_interview", { p_id: move.id })).data as { report?: { brief?: Brief } } | null)?.report?.brief : undefined;
  const answered = rows.filter((x) => stepOf(x, now).id !== "wait"), waiting = rows.filter((x) => stepOf(x, now).id === "wait");
  // A photo of the work each brief is about, for someone who said yes to this company (brief_work decides).
  const f = await dbFeatures(), ready = rows.filter((x) => x.has_brief).slice(0, 8);
  const works = f.intros ? await Promise.all(ready.map(async (x) => { const { data } = await db.rpc("brief_work", { p_id: x.id }); return [x.id, ((data ?? []) as { id: string }[]).map((w) => w.id)] as const; })) : [];
  const pics = await picturesOfResults(db, works.flatMap(([, ids]) => ids)), picOf = (id: string) => works.find(([x]) => x === id)?.[1].map((w) => pics[w]?.[0]).find(Boolean);
  return (
    <>
      <header className="dk-head"><h1>Briefs</h1><p>One page per candidate: what to ask on the call, from work they&apos;ve already done.</p></header>
      <DeskStage pic={"who" in move ? picOf(move.id) : undefined} move={move} asks={(next?.questions ?? []).map((q) => q.ask)} company={company.name} orgId={company.id} roles={open} />

      {(failed || !!rows.length || !!roles.length) && <div className={"dk-rest"}>
        {failed ? <p role="alert" className="dk-bad">We couldn&apos;t load your interviews. Refresh to try again.</p> : !!rows.length && (
          <section id="candidates" aria-label="Candidates" className="dk-lanes">
            <Lane title="Answered" none="Nobody has sent their answers yet. The brief shows up here when they do." rows={answered} now={now} picOf={picOf} />
            <Lane title="Not yet" none="Everyone you invited has answered." rows={waiting} now={now}>
              {/* The page above asks for the next candidate itself, unless a call or a brief comes first. */}
              {"who" in move && <details className="dk-more group"><summary><Plus className="size-4 transition group-open:rotate-45" aria-hidden="true" /> <span className="group-open:hidden">Invite someone</span><span className="hidden group-open:inline">Close</span></summary><DeskInvite orgId={company.id} roles={open} /></details>}
            </Lane>
          </section>
        )}

        <div className="dk-under">
      {!!roles.length && <section aria-labelledby="roles-h" className="dk-box">
        <h2 id="roles-h" className="dk-h">Roles</h2>
        <ul className="mt-3 -mx-2">
          {roles.map((x) => (
            <li key={x.id}>
              <Link href={`/employers/roles/${x.id}`} aria-label={`Role: ${x.title}`} className="role-row">
                <span className="min-w-0"><span className="block truncate font-medium">{x.title}</span><span className="block truncate text-[max(12px,0.8438rem)] text-muted">{fieldLabel(x.field)}{x.skills.length ? ` · ${x.skills.join(", ")}` : ""}</span></span>
                <span className={cn("shrink-0 text-[max(12px,0.8438rem)] tabular-nums", x.reported ? "font-medium text-text" : "text-muted")}>{x.state === "closed" ? "Closed" : x.reported ? `${x.reported} ready` : "None yet"}</span>
              </Link>
            </li>
          ))}
        </ul>
        <details className="well group mt-4 p-5!">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[0.9375rem] font-medium text-text"><Plus className="size-4 text-muted! transition group-open:rotate-45" aria-hidden="true" /> Add a role</summary>
          <div className="mt-4"><CreateRoleForm orgId={company.id} /></div>
        </details>
      </section>}

      {briefs && !!rows.length && <section aria-labelledby="told-h" className="dk-box">
        <h2 id="told-h" className="dk-h">What your questions showed</h2>
        <p className="mt-1.5 text-[max(13px,0.9062rem)] text-muted">{stats.length ? "From your team's marks after each call. Only your company sees this." : "After a call, mark how each answer went. The kinds of question that tell you the most will show up here."}</p>
        {!!stats.length && (
          <ul className="mt-5 grid gap-6">
            {stats.map((k) => (
              <li key={k.kind}>
                <p className="flex items-baseline justify-between gap-3 text-[0.9375rem]"><span className="font-medium">{k.label}</span><span className="text-[max(12px,0.8438rem)] text-muted tabular-nums">asked {k.asked === 1 ? "once" : `${k.asked} times`}</span></p>
                <div className="told mt-2.5" aria-hidden="true"><i style={{ width: `${(k.held_up / k.asked) * 100}%` }} /><i className="is-partly" style={{ width: `${(k.partly / k.asked) * 100}%` }} /></div>
                <p className="mt-2 text-[max(12px,0.8438rem)] text-muted">{k.line}</p>
              </li>
            ))}
          </ul>
        )}
      </section>}
        </div>
      </div>}
    </>
  );
}

/** Who answered, or who hasn't: soonest call first. */
function Lane({ title, none, rows, now, children, picOf }: { picOf?: (id: string) => Pic | undefined; title: string; none: string; rows: DeskRow[]; now: number; children?: React.ReactNode }) {
  return (
    <div className="dk-lane">
      <h2 className="dk-h">{title}{rows.length > 0 && <span className="tabular-nums">{rows.length}</span>}</h2>
      {rows.length ? <ul>{rows.slice(0, 8).map((c) => <Row key={c.id} c={c} now={now} pic={picOf?.(c.id)} />)}</ul> : <p className="dk-none">{none}</p>}
      {rows.length > 8 && <details className="group"><summary className="dk-rows"><span className="group-open:hidden">Show the other {rows.length - 8}</span><span className="hidden group-open:inline">Show fewer</span></summary><ul>{rows.slice(8).map((c) => <Row key={c.id} c={c} now={now} />)}</ul></details>}
      {children}
    </div>
  );
}

/** One candidate, and the one thing to do about them. Never how they did: that stays inside the brief. */
function Row({ c, now, pic }: { c: DeskRow; now: number; pic?: Pic }) {
  const step = stepOf(c, now), s = STATUS[c.status] ?? STATUS.sent;
  return (
    <li>
      <Link href={`/employers/interviews/${c.id}`} className="dk-row" data-step={step.id} aria-label={`${c.email}: ${step.label}`}>
        {pic && <span className="dk-pic"><Image src={pic.src} alt="" fill unoptimized sizes="8rem" /></span>}
        <b>{c.title || c.email}</b>
        <span>{c.title ? `${c.email} · ` : ""}{c.role_title}</span>
        <span className="dk-line"><span>{c.meets_at ? <>Call <LocalTime at={c.meets_at} /></> : `Sent ${shortDay(c.created_at)}`}</span><em data-do={step.do || undefined}>{step.do ? step.label : s.chip}{step.do && <ChevronRight className="size-4" aria-hidden="true" />}</em></span>
      </Link>
    </li>
  );
}
