import { eventCols } from "@/lib/db-features";
import type { Metadata } from "next";
import { BadgeCheck, ClipboardCheck, Search, Trophy } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { Need } from "@/lib/matching";
import { openProjectsOn, workLike } from "@/lib/open-projects";
import "./org.css";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EmptyState, PageHeader, Panel, Skeleton } from "@/components/app/page-ui";
import { Kicker } from "@/components/ui";
import { ORG_LABEL, inLog, type ForgeEvent, type Organization } from "@/lib/events";
import { requestTime } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import { EventEditor, EventRow, RegisterOrg } from "./org-client";
import { dbFeatures } from "@/lib/db-features";

export const metadata: Metadata = { title: "Your organization" };

export default function OrgPage() {
  return (
    <div className="mx-auto max-w-[var(--page)]">
      <Suspense fallback={<><PageHeader title="Your organization" /><Skeleton className="mt-6 h-96" /></>}>
        <Org />
      </Suspense>
    </div>
  );
}

async function Org() {
  const { supabase, user, profile } = await getViewer();
  if (!user || !profile) redirect("/login");
  const { data: rows } = await supabase.from("organization_admins").select("organizations(*)").eq("uid", user.id);
  const orgs = ((rows ?? []) as unknown as { organizations: Organization | Organization[] | null }[]).flatMap((r) => (Array.isArray(r.organizations) ? r.organizations : r.organizations ? [r.organizations] : []));
  const org = orgs[0];

  if (!org)
    return (
      <>
        <PageHeader title="Host events on Brazework" subtitle="Companies are verified by the domain of the email you signed up with." />
        <Panel className="mt-6 p-6"><RegisterOrg email={user.email} /></Panel>
      </>
    );

  const { data } = await supabase.from("events").select(await eventCols()).eq("org_id", org.id).order("starts_at", { ascending: false }).limit(200);
  const events = (data ?? []) as unknown as ForgeEvent[];
  const now = requestTime();
  const upcoming = events.filter((e) => !inLog(e, now)).reverse();
  const log = events.filter((e) => inLog(e, now));
  const { workChecks } = await dbFeatures();
  // Work checks (BRA-133): a verified company's admins send them from /org/checks. Until the hiring home
  // (BRA-126) is in, this is where they land.
  const checksOn = workChecks && org.type === "company" && org.verification_status === "verified";

  const f = await dbFeatures(), matching = f.matches && org.type === "company" && org.verification_status === "verified";
  const needs = matching ? (((await supabase.rpc("org_needs", { p_org: org.id })).data ?? []) as Need[]).filter((n) => n.state === "open").slice(0, 5) : [];
  return (
    <>
      <PageHeader title={org.name} subtitle={<span className="inline-flex items-center gap-1.5"><BadgeCheck className="size-4" /> {ORG_LABEL[org.type]}{org.domain ? ` · ${org.domain}` : ""}</span>} actions={<>{checksOn && !matching && <Link href="/org/checks" className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line px-4 text-sm transition hover:border-line-strong hover:bg-hover"><ClipboardCheck className="size-4" /> Work checks</Link>}{org.verification_status === "verified" && <Link href="/talent" className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line px-4 text-sm transition hover:border-line-strong hover:bg-hover"><Search className="size-4" /> Find builders</Link>}{org.verification_status === "verified" && <Link href="/challenges/new" className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line px-4 text-sm transition hover:border-line-strong hover:bg-hover"><Trophy className="size-4" /> Post a challenge</Link>}<EventEditor orgId={org.id} /></>} />
      {/* One product (2026-12-31): the brief. Everything the company can do leads there; events and checks sit under it. */}
      {org.type === "company" && (
        <section aria-labelledby="one" className="mt-6 grid gap-3 rounded-2xl bg-surface p-5 shadow-[var(--card)] sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div>
            <h2 id="one" className="text-[1.25rem] font-semibold tracking-[-0.02em]">One page per candidate, before the call</h2>
            <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-text-2">Send a link. Torch asks about one real project of theirs, and your engineer reads what held up and the two questions to ask next. Your first three briefs are free, then $250 covers every candidate for that role.</p>
          </div>
          <ul className="grid gap-1.5 self-center text-[0.9375rem]">
            <li><Link href="/employers/roles" className="flex items-center justify-between rounded-xl bg-surface-2 px-3.5 py-2.5 font-medium hover:bg-hover">Send a brief <span aria-hidden="true">→</span></Link></li>
            {matching && <li><Link href="/employers/matches" className="flex items-center justify-between rounded-xl bg-surface-2 px-3.5 py-2.5 font-medium hover:bg-hover">Let Brazework find the people <span aria-hidden="true">→</span></Link></li>}
          </ul>
        </section>
      )}
      {matching && <section className="cp" aria-labelledby="working">
        <h2 id="working">What you&apos;re working on</h2>
        <ul>
          {needs.map((n) => { const like = openProjectsOn() ? workLike([n.title, n.working_on, ...n.needs].join(" ")) : undefined; return (
            <li key={n.id}><Link href={`/employers/matches?n=${n.id}`} data-plain={like ? undefined : ""}>
              {like && <Image src={like.photos[0].src} alt="" fill unoptimized sizes="(min-width: 60rem) 24rem, 100vw" style={{ objectPosition: like.focus }} />}
              <span className="glass-over"><b>{n.title}</b><em>{n.yes ? `${n.yes} said yes to talking` : n.asked ? `${n.asked} asked` : "Nobody asked yet"}</em></span>
              {like && <small className="glass-over">Work like this: {like.name}</small>}
            </Link></li>); })}
          <li><Link href="/employers/matches" className="cp-add"><b>{needs.length ? "Something else" : "Tell Torch what you need"}</b><em>It finds people who have already done it</em></Link></li>
        </ul>
      </section>}
      <section className="mt-10">
        <Kicker>Upcoming events</Kicker>
        <div className="mt-3 flex flex-col gap-3">
          {upcoming.map((e) => <EventRow key={e.id} event={e} editable />)}
          {!upcoming.length && <EmptyState title="No upcoming events" body="Post a career night, workshop or talk. It shows up for everyone in Events." />}
        </div>
      </section>
      <section className="mt-10">
        <Kicker>Past events log</Kicker>
        <p className="mt-1 text-xs text-faint">Only your organization&apos;s admins see events here once they&apos;re a day past.</p>
        <div className="mt-3 flex flex-col gap-3">
          {log.map((e) => <EventRow key={e.id} event={e} editable={false} />)}
          {!log.length && <p className="text-sm text-muted">Nothing yet.</p>}
        </div>
      </section>
    </>
  );
}
