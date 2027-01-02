import { eventCols } from "@/lib/db-features";
import { LocalTime } from "@/components/torch/local-time";
import { dollars, type HireTerms } from "@/lib/hire-terms";
import { Hired, type Hire } from "./hired";
import { HIRE } from "@/lib/pricing";
import type { Metadata } from "next";
import { BadgeCheck, ClipboardCheck } from "lucide-react";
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
  // Work checks (BRA-133): a verified company's admins send them from /org/checks.
  const checksOn = workChecks && org.type === "company" && org.verification_status === "verified";

  const f = await dbFeatures(), matching = f.matches && org.type === "company" && org.verification_status === "verified";
  const needs = matching ? (((await supabase.rpc("org_needs", { p_org: org.id })).data ?? []) as Need[]).filter((n) => n.state === "open").slice(0, 5) : [];
  // Roles a company listed before matching: what people sent to them is still here to read, and one that's still open
  // can be closed from its page even when nobody has answered (members can still find it until then). Open ones come first.
  const roles = f.opportunities && f.torchInterviews && f.torchFlow && org.type === "company" && org.verification_status === "verified" ? ((await supabase.rpc("org_roles", { p_org: org.id })).data ?? []) as { id: string; title: string; state: string }[] : [];
  const answered = (await Promise.all([...roles].sort((a, b) => Number(b.state === "open") - Number(a.state === "open")).slice(0, 30).map(async (r) => ({ id: r.id, title: r.title, open: r.state === "open", n: ((await supabase.rpc("role_proofs_for", { p_role: r.id })).data ?? []).length })))).filter((r) => r.n || r.open);
  const hiring = f.hiringLoop && org.type === "company" && org.verification_status === "verified";
  const [hires, terms] = hiring ? await Promise.all([supabase.rpc("org_hires", { p_org: org.id }), supabase.rpc("org_hire_terms", { p_org: org.id })]).then(([h, t]) => [(h.data ?? []) as Hire[], (t.data as HireTerms[] | null)?.[0]] as const) : [[] as Hire[], undefined] as const;
  return (
    <>
      <PageHeader title={org.name} subtitle={<span className="inline-flex items-center gap-1.5"><BadgeCheck className="size-4" /> {ORG_LABEL[org.type]}{org.domain ? ` · ${org.domain}` : ""}</span>} actions={<>{checksOn && <Link href="/org/checks" className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line px-4 text-sm transition hover:border-line-strong hover:bg-hover"><ClipboardCheck className="size-4" /> Work checks</Link>}<EventEditor orgId={org.id} /></>} />
      {/* One thing to do (2027-01-01): say what you need. Posting a problem sits beside it. */}
      {org.type === "company" && (
        <section aria-labelledby="one" className="cp-one">
          <div>
            <h2 id="one">Tell us what you need. Meet three people who’ve built something like it.</h2>
            <p>Every piece of work shows what backs it up. Meeting people is free. You pay {HIRE.line} when you hire.</p>
            <Link href={matching ? "/employers/matches" : "/book?kind=talent"} className="btn-ink">{matching ? "Meet people" : "Talk to us"}</Link>
          </div>
          <ul>
            <li><Link href="/challenges/new"><b>Post a practice problem</b><span>One you’ve already solved. See how builders do it, and sign what works.</span></Link></li>
          </ul>
        </section>
      )}
      {answered.length > 0 && (
        <section aria-labelledby="sent" className="mt-8">
          <h2 id="sent" className="text-[1.25rem] font-semibold tracking-[-0.02em]">{answered.some((r) => r.n) ? "Signed work sent to your roles" : "Your open roles"}</h2>
          <ul className="mt-3 grid gap-2">{answered.map((r) => <li key={r.id}><Link href={`/employers/roles/${r.id}`} className="flex items-baseline justify-between gap-4 rounded-xl border border-line px-5 py-4 transition hover:bg-hover"><b className="font-medium">{r.title}</b><span className="shrink-0 text-sm text-muted">{r.n ? `${r.n} ${r.n === 1 ? "person" : "people"}` : "Nobody yet"}</span></Link></li>)}</ul>
        </section>
      )}
      {hires.length > 0 && (
        <section aria-labelledby="hired" className="mt-8">
          <h2 id="hired" className="text-[1.25rem] font-semibold tracking-[-0.02em]">Hired through Brazework</h2>
          <ul className="mt-3 grid gap-2">{hires.map((h) => <Hired key={h.id} h={h} terms={terms} />)}</ul>
        </section>
      )}
      {matching && <section className="cp" aria-labelledby="working">
        <h2 id="working">What you&apos;re working on</h2>
        <ul>
          {needs.map((n) => { const like = openProjectsOn() ? workLike([n.title, n.working_on, ...n.needs].join(" "), n.field) : undefined; return (
            <li key={n.id}><Link href={`/employers/matches?n=${n.id}`} data-plain={like ? undefined : ""}>
              {like && <Image src={like.photos[0].src} alt="" fill unoptimized sizes="(min-width: 60rem) 24rem, 100vw" style={{ objectPosition: like.focus }} />}
              {!like && <strong className="cp-say">{n.title}</strong>}
              <span className="glass-over">{like && <b>{n.title}</b>}<em>{n.yes ? `${n.yes} said yes to talking` : n.asked ? `${n.asked} asked` : "Nobody asked yet"}</em></span>
              {like && <small className="glass-over">Work like this: {like.name}</small>}
            </Link></li>); })}
          <li><Link href="/employers/matches" className="cp-add"><b>{needs.length ? "Something else" : "Tell Torch what you need"}</b><em>It finds people who have already done it</em></Link></li>
        </ul>
      </section>}
      {terms?.agreed_at && <details className="mt-6 rounded-xl border border-line px-5 py-4 text-sm text-text-2">
        <summary className="cursor-pointer font-medium text-text">Your hiring fee: {dollars(terms.fee_first)} or {dollars(terms.fee_experienced)}, agreed by {terms.agreed_name}, {terms.agreed_role}, on <LocalTime at={terms.agreed_at} dateOnly /></summary>
        <ul className="mt-3 grid max-w-prose gap-2">{terms.lines.map((l) => <li key={l}>{l}</li>)}</ul>
      </details>}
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
