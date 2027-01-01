import { introductionsOn } from "@/lib/introductions";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EmptyState, PageHeader, Skeleton } from "@/components/app/page-ui";
import { Ember } from "@/components/ember/ember";
import { IntroCard } from "@/components/intros/intro-card";
import { WorkPhoto } from "@/components/work/work-photo";
import { dbFeatures } from "@/lib/db-features";
import { requestTime } from "@/lib/forge";
import { inOrder, markSamples, type Intro } from "@/lib/intros";
import { matchesFor, type Need, type Person } from "@/lib/matching";
import { picturesOfResults } from "@/lib/pictures";
import { deskOrder, stepOf, type DeskRow } from "@/lib/torch/desk";
import type { Brief } from "@/lib/torch/brief";
import { NewNeed } from "../matches/matches";
import { torchCompany } from "../roles/company";
import "../matches/matches.css";
import "./torch.css";

// Torch for a company: what it's already done, in the order somebody has to act on it. The questions for the next call,
// introductions waiting on an answer or a time, then who it found for each thing the company is working on.
export const metadata: Metadata = { title: "Torch", robots: { index: false, follow: false } };

export default function CompanyTorchPage() {
  return <div className="ct"><Suspense fallback={<Skeleton className="h-96" />}><Board /></Suspense></div>;
}

const a = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
async function Board() {
  const { viewer, company, briefs } = await torchCompany(), f = await dbFeatures(), db = viewer.supabase, now = requestTime();
  if (!viewer.user) redirect("/login");
  if (!company) redirect("/company/start");
  if (company.verification_status === "verified" && !introductionsOn()) return <><PageHeader title="Torch" back={{ href: "/org", label: company.name }} /><EmptyState title="Introductions aren’t open yet" body="Tell us what you need, and we’ll write to you when they are." action={<Link href="/book?kind=talent" className="btn-ink inline-flex h-10 items-center rounded-full px-4 text-sm font-medium">Tell us what you need</Link>} /></>;
  if (!f.matches || company.verification_status !== "verified") return <><PageHeader title="Torch" back={{ href: "/org", label: company.name }} /><EmptyState title="Torch starts once your company is verified" body="Then tell it what you're working on, and it finds people whose signed work fits." /></>;
  const [{ data: n }, { data: i }, { data: d }] = await Promise.all([db.rpc("org_needs", { p_org: company.id }), f.intros ? db.rpc("my_intros") : Promise.resolve({ data: [] }), briefs ? db.rpc("org_desk", { p_org: company.id }) : Promise.resolve({ data: [] })]);
  const needs = ((n ?? []) as Need[]).filter((x) => x.state === "open").slice(0, 4);
  const live = inOrder(await markSamples(db, (i ?? []) as Intro[]), now).filter((l) => l.i.side === "company" && !["done", "wait_answer", "wait_times"].includes(l.move)).slice(0, 3);
  const call = deskOrder((d ?? []) as DeskRow[], now).find((r) => r.has_brief && stepOf(r, now).do);
  const [brief, ...pools] = await Promise.all([
    call ? db.rpc("org_interview", { p_id: call.id }).then((r) => (r.data as { report?: { brief?: Brief } } | null)?.report?.brief) : undefined,
    ...needs.map((x) => db.rpc("match_pool", { p_need: x.id }).then((r) => matchesFor(x, (r.data ?? []) as Person[]).filter((m) => !m.person.ask).slice(0, 3))),
  ]);
  const found = needs.map((need, k) => ({ need, list: pools[k] ?? [] })), people = found.reduce((s, x) => s + x.list.length, 0);
  const shown = (m: (typeof found)[number]["list"][number]) => m.reasons.find((r) => r.result)!;
  const pics = await picturesOfResults(db, [...live.flatMap((l) => l.i.results.map((r) => r.id))]);
  const did = [call && "questions ready for your next call", live.length && a(live.length, "introduction") + " moving", people && (live.length || call) && a(people, "person", "people") + " to look at"].filter(Boolean).join(", ");
  if (!needs.length && !live.length && !call) return <div className="ct-new"><Ember size={56} mood="idle" label="Torch" /><h1>What is your team working on?</h1><p>Say it the way you&apos;d tell a friend. I&apos;ll work out what past work to look for, and find people who have already done it.</p><NewNeed first /></div>;
  return (
    <>
      <header className="ct-top"><h1>{live.length || call ? `Here's what I've moved for ${company.name}.` : people ? (people === 1 ? "I found someone to look at." : `I found ${people} people to look at.`) : "I'm still looking."}</h1><p>{did ? `${did[0].toUpperCase()}${did.slice(1)}. ` : ""}I’m an AI: I suggest, and you decide who to talk to.</p></header>
      {call && !!brief?.questions?.length && <Link href={`/employers/interviews/${call.id}`} className="ct-call"><span><b>Ask this on the call</b>{call.title || call.role_title}</span><ol>{brief.questions.slice(0, 2).map((q) => <li key={q.ask}>{q.ask}</li>)}</ol><em>Read the brief <ArrowRight aria-hidden="true" /></em></Link>}
      {live.length > 0 && <section aria-label="Introductions" className="ins">{live.map((l) => <IntroCard key={l.i.id} i={l.i} move={l.move} pic={pics[l.i.results[0]?.id ?? ""]?.[0]} />)}</section>}
      {found.map(({ need, list }) => (
        <section key={need.id} className="ct-need" aria-labelledby={`n-${need.id}`}>
          <h2 id={`n-${need.id}`}><Link href={`/employers/matches?n=${need.id}`}>{need.title}</Link></h2>
          {list.length ? <ul>{list.map((m) => { const r = shown(m), res = m.person.results.find((x) => x.id === r.result); return (
            <li key={m.person.uid}><Link href={`/employers/matches?n=${need.id}`}><WorkPhoto><b>{res?.title}</b><span className="ct-by">{res?.by && `${res.by} saw it and signed`}</span></WorkPhoto><p>{m.person.first_name && <b>{m.person.first_name} {m.person.last_name} </b>}{r.why || `This shows ${r.need}.`}</p></Link></li>); })}</ul>
            : <p className="ct-none">{need.yes || need.asked ? `Nobody new since you asked ${a(need.asked, "person", "people")}.` : "Nobody whose signed work shows this yet."} I look again when new work is signed.</p>}
        </section>
      ))}
      <div className="ct-add"><NewNeed /></div>
    </>
  );
}
