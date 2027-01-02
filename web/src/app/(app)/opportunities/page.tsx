import { oneEach, picturesOfResults } from "@/lib/pictures";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/app/page-ui";
import { copilotEnabled } from "@/lib/copilot";
import { myCareer } from "@/lib/career-load";
import { dbFeatures } from "@/lib/db-features";
import { requestTime } from "@/lib/forge";
import { loadCompanies } from "@/lib/come-to-you";
import { goalTitle, type Goal } from "@/lib/goals";
import { myOpportunities } from "@/lib/opportunities";
import { closesIn } from "@/lib/outside";
import { myOutside } from "@/lib/outside-load";
import { loadRecordFacts } from "@/lib/record-facts";
import { getViewer } from "@/lib/supabase/server";
import { IntroCard } from "@/components/intros/intro-card";
import { inOrder, type Intro } from "@/lib/intros";
import { Asked } from "./found";
import { YourAgent } from "./your-agent";
import { Letters } from "./career-plan";
import { env } from "@/lib/env";
import { Picks } from "./picks";
import { OpeningList } from "./opening-list";
import "./opportunities.css";

// Openings: real ones, from companies' own job boards and from companies on Brazework, next to what you've had signed and
// what you've logged (lib/outside.ts, lib/role-match.ts). You line up a few to go for together, Torch says which is next.
export const metadata: Metadata = { title: "Opportunities" };

export default function OpportunitiesPage() {
  return <div className="op"><Suspense fallback={<><Skeleton className="h-16 max-w-md" /><Skeleton className="h-72 rounded-2xl" /><Skeleton className="h-96 rounded-2xl" /></>}><Opportunities /></Suspense></div>;
}

async function Opportunities() {
  const { supabase, user, profile } = await getViewer();
  if (!user) redirect("/login");
  const [o, torch, f, c] = await Promise.all([myOpportunities(), copilotEnabled(), dbFeatures(), myCareer()]);
  if (!o?.on) redirect("/communities");
  const letters = c?.intros?.length ? <Letters intros={c.intros} facts={c.facts} site={env.siteUrl} /> : null, heard = c?.intros?.some((i) => i.state === "yes");
  const goal = c?.goal ?? null, roles = f.matches ? o.list.filter((x) => x.role.my_state) : o.list, facts = o.facts;
  return (
    <>
      <header className="op-top" data-tour="opportunities">
        <h1>Opportunities</h1>
        <p>{goal ? <>Picked for {goalTitle(goal).replace(/^(your|a) /, (x) => x)}. <Link href="/dashboard#goal">Change it</Link></> : <>Picked from what you&apos;ve built. <Link href="/dashboard#goal">Tell Torch where you&apos;re headed</Link> and they get closer.</>}</p>
      </header>
      {f.matches && <Suspense fallback={null}><Companies part="asked" /></Suspense>}
      {heard && letters}
      {/* Your agent, before the listings: what Torch carries for you and what it found (Josh, 2026-12-31). */}
      {f.matches && <Suspense fallback={null}><Companies part="found" /></Suspense>}
      <Suspense fallback={<div className="op-wait pane" role="status">Reading what&apos;s open on their own sites</div>}><Outside uid={user.id} goal={goal} type={profile?.account_type} field={profile?.field ?? ""} torch={torch} /></Suspense>
      {f.challenges && <Suspense fallback={null}><Problems /></Suspense>}
      {!heard && letters}
      {/* Once companies can come to people, listed roles only show where someone already sent their work. */}
      {roles.length > 0 && <section aria-labelledby="open-roles" className="op-part">
        <h2 id="open-roles" className="op-h">{f.matches ? "Where you sent your work" : "On Brazework"}</h2>
        <p className="op-sub">{f.matches ? "Companies you answered with signed results." : "These companies read signed work here, so you can answer with yours."}</p>
        <OpeningList items={roles} facts={o.facts} read={o.stale && torch} torch={torch} />
      </section>}
    </>
  );

  async function Companies({ part }: { part: "asked" | "found" }) {
    const x = await loadCompanies(supabase, user!.id, facts);
    if (!x) return null;
    const me = { name: `${profile?.first_name ?? ""} ${profile?.last_name ?? ""}`.trim(), headline: profile?.headline ?? "", results: facts.map((r) => ({ id: r.id, title: r.title, by: r.signers.map((s) => s.name).join(" and ") })) };
    if (f.intros && part === "asked") {
      const live = inOrder(((await supabase.rpc("my_intros")).data ?? []) as Intro[], requestTime()).filter((l) => l.i.side === "person" && l.move !== "done");
      const pics = await picturesOfResults(supabase, live.map((l) => l.i.results[0]?.id));
      return live.length ? <section id="asked" aria-label="Introductions" className="ins scroll-mt-24">{live.map((l) => <IntroCard key={l.i.id} i={l.i} move={l.move} pic={pics[l.i.results[0]?.id ?? ""]?.[0]} />)}</section> : null;
    }
    const pics = await picturesOfResults(supabase, me.results.slice(0, 3).map((r) => r.id)), plus = f.money && f.hiringLoop ? Boolean((await supabase.rpc("has_plus")).data) : false;
    // New results start private. Say so when that's the only signed one, rather than "nothing is signed yet".
    const hid = me.results.length ? null : (await supabase.from("milestones").select("id, title, projects!inner(private)").eq("owner_id", user!.id).eq("status", "verified").eq("private", true).eq("projects.private", false).order("reviewed_at", { ascending: false }).limit(1).maybeSingle()).data;
    const kept = hid ? { id: hid.id as string, title: hid.title as string } : undefined;
    if (f.intros) return <YourAgent kept={kept} talking={inOrder(((await supabase.rpc("my_intros")).data ?? []) as Intro[], requestTime()).some((l) => l.i.side === "person" && l.move !== "done")} findable={x.findable} fits={x.fits} me={me} pics={oneEach(pics, me.results.map((r) => r.id))} plus={plus} />;
    return part === "asked" ? <Asked asks={x.asks} me={me} /> : <YourAgent kept={kept} findable={x.findable} fits={x.fits} me={me} pics={oneEach(pics, me.results.map((r) => r.id))} plus={plus} />;
  }
  /** What companies posted to build, soonest first: the company's own engineer signs what works. */
  async function Problems() {
    const { data, count } = await supabase.from("challenges").select("id, title, brief, prize, deadline, organizations(name)", { count: "exact" }).eq("status", "open").gt("deadline", new Date(requestTime()).toISOString()).order("deadline").limit(3);
    const rows = (data ?? []) as unknown as { id: string; title: string; brief: string; prize: string; deadline: string; organizations: { name: string } | null }[];
    if (!rows.length) return null;
    return (
      <section aria-labelledby="problems" className="bp">
        <header><h2 id="problems" className="op-h">Build it, and their engineer signs it</h2><p className="op-sub">Practice problems from companies. You keep everything you make.</p></header>
        <ul>{rows.map((c) => <li key={c.id}><Link href={`/challenges/${c.id}`}><span><b>{c.title}</b>{c.brief.length > 130 ? `${c.brief.slice(0, 128).replace(/\s+\S*$/, "")}...` : c.brief}</span><em>{c.organizations?.name}<small>{c.prize || closesIn(c.deadline, new Date(requestTime()).toISOString().slice(0, 10))}</small></em><ArrowRight aria-hidden="true" /></Link></li>)}</ul>
        {(count ?? 0) > rows.length && <Link href="/challenges" className="op-more">See all {count} <ArrowRight aria-hidden="true" /></Link>}
      </section>
    );
  }
}

/** Company sites are read after the rest of the page is there, since the first read of the day takes a few seconds. */
async function Outside({ uid, goal, type, field, torch }: { uid: string; goal: Goal | null; type: "student" | "professional" | null | undefined; field: string; torch: boolean }) {
  const { supabase } = await getViewer();
  // Where they said they are, typed on their own profile; never where the browser is.
  const [f, facts, me] = await Promise.all([dbFeatures(), loadRecordFacts(supabase, uid), supabase.from("profiles").select("location").eq("id", uid).maybeSingle()]);
  const where = ((me.data as { location?: string | null } | null)?.location ?? "").trim();
  const [found, pics] = await Promise.all([myOutside(supabase, uid, goal, facts, { type, field }), picturesOfResults(supabase, facts.map((r) => r.id))]);
  // The agent's card, above, has already used one photo for each of these.
  const used = new Set<string>(); oneEach(pics, facts.slice(0, 3).map((r) => r.id), used);
  const fresh = Object.fromEntries(Object.entries(pics).flatMap(([id, p]) => { const left = p.filter((x) => !used.has(x.src)); return left.length ? [[id, left]] : []; }));
  return <Picks {...found} pics={fresh} saves={f.lineup} builds={f.buildWorkspace} torch={torch} kind={goal?.kind ?? null} where={where} today={new Date(requestTime()).toISOString().slice(0, 10)} />;
}
