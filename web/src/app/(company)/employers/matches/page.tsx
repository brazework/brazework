import { introductionsOn } from "@/lib/introductions";
import type { Metadata } from "next";
import { Search } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EmptyState, PageHeader, Skeleton } from "@/components/app/page-ui";
import { dbFeatures } from "@/lib/db-features";
import { matchesFor, readingPrint, type Need, type Person } from "@/lib/matching";
import { IntroCard } from "@/components/intros/intro-card";
import { requestTime } from "@/lib/forge";
import { inOrder, markSamples, type Intro } from "@/lib/intros";
import { copilotEnabled } from "@/lib/copilot";
import { picturesOfResults } from "@/lib/pictures";
import { openProjectsOn, workLike } from "@/lib/open-projects";
import { torchCompany } from "../roles/company";
import type { HireTerms } from "@/lib/hire-terms";
import { Matches, NewNeed } from "./matches";
import "./matches.css";

// Company matching (supabase/matches.sql): the company says what it's working on, and sees people whose signed work fits,
// with the result that shows each need. It asks to talk; the person decides. Then Torch's questions, and the brief.
export const metadata: Metadata = { title: "Meet people", robots: { index: false, follow: false } };

export default function MatchesPage({ searchParams }: PageProps<"/employers/matches">) {
  return <div className="mt"><Suspense fallback={<Skeleton className="h-96" />}><Body searchParams={searchParams} /></Suspense></div>;
}

async function Body({ searchParams }: { searchParams: PageProps<"/employers/matches">["searchParams"] }) {
  const { viewer, company } = await torchCompany();
  if (!viewer.user) redirect("/login");
  if (!company) redirect("/company/start");
  const top = <header className="mt-top"><div><h1>Tell us what you need. Meet three people who’ve built something like it.</h1><p>Torch, our AI agent, reads signed work and suggests three. You ask, they say yes, you talk.</p></div><Link href="/talent"><Search aria-hidden="true" /> Search everyone</Link></header>;
  if (company.verification_status === "verified" && !introductionsOn()) return <><PageHeader title="Meet people" back={{ href: "/org", label: company.name }} /><EmptyState title="Introductions aren’t open yet" body="Tell us what you need, and we’ll write to you when they are." action={<Link href="/book?kind=talent" className="btn-ink inline-flex h-10 items-center rounded-full px-4 text-sm font-medium">Tell us what you need</Link>} /></>;
  if (!(await dbFeatures()).matches || company.verification_status !== "verified") return <><PageHeader title="Meet people" back={{ href: "/org", label: company.name }} /><EmptyState title="This opens once your company is verified" body="Only a verified company's admins can see people's signed work here." /></>;
  const db = viewer.supabase, needs = ((await db.rpc("org_needs", { p_org: company.id })).data ?? []) as Need[];
  const open = needs.filter((n) => n.state === "open"), want = (await searchParams).n;
  if (!open.length) return <>{top}<NewNeed first /></>;
  const need = open.find((n) => n.id === want) ?? open[0];
  const [{ data: pool }, torch, { data: desk }, { data: said }] = await Promise.all([db.rpc("match_pool", { p_need: need.id }), copilotEnabled(), db.rpc("org_desk", { p_org: company.id }), db.rpc("org_hire_terms", { p_org: company.id })]);
  const terms = (said as HireTerms[] | null)?.[0];
  const people = (pool ?? []) as Person[];
  // Who already has Torch's questions, so they aren't offered twice: the brief's page, by person.
  const sent: Record<string, { id: string; ready: boolean }> = {};
  for (const p of people.filter((x) => x.ask?.state === "yes")) {
    const { data: email } = await db.rpc("match_email", { p_need: need.id, p_uid: p.ask!.uid });
    const i = ((desk ?? []) as { id: string; email: string; status: string; has_brief: boolean }[]).find((d) => d.email === String(email ?? "").toLowerCase() && d.status !== "expired");
    if (i) sent[p.uid] = { id: i.id, ready: i.has_brief };
  }
  // What Torch is carrying for this company: people who put themselves forward, and introductions that need a time or an answer.
  const live = (await dbFeatures()).intros ? inOrder(await markSamples(db, ((await db.rpc("my_intros")).data ?? []) as Intro[]), requestTime()).filter((l) => l.i.side === "company" && !["done", "wait_answer", "wait_times"].includes(l.move)) : [];
  const list = matchesFor(need, people);
  const pics = await picturesOfResults(db, [...people.flatMap((p) => p.results.map((r) => r.ref)), ...live.flatMap((l) => l.i.results.map((r) => r.id))]);
  // Introductions come first, unless they came here for one need.
  const intros = live.length > 0 && <section id="intros" aria-label="Introductions" className="ins mt-intros">{live.map((l) => <IntroCard key={l.i.id} i={l.i} move={l.move} pic={pics[l.i.results[0]?.id ?? ""]?.[0]} />)}</section>;
  return (
    <>
      {top}
      {!want && intros}
      <div className="mt-cols">
        <nav aria-label="What you're working on" className="mt-side">
          <ul>{open.map((n) => <li key={n.id}><Link href={`/employers/matches?n=${n.id}`} scroll={false} aria-current={n.id === need.id ? "page" : undefined}><b>{n.title}</b><span>{n.yes ? `${n.yes} said yes` : n.asked ? `${n.asked} asked` : "Nobody asked yet"}</span></Link></li>)}</ul>
          <NewNeed />
        </nav>
        <Matches key={need.id} terms={terms && !terms.agreed_at ? terms : undefined} waiting={live.some((l) => l.move === "answer")} need={need} list={list} pics={pics} like={openProjectsOn() ? workLike([need.title, need.working_on, ...need.needs].join(" "), need.field) : undefined} company={company.name} sent={sent} found={people.length} read={torch && people.length > 0 && need.fingerprint !== readingPrint(need.needs, people)} />
      </div>
      {want && intros}
    </>
  );
}
