import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/app/page-ui";
import { AddCard, CardShelf, type Sent, type Shelf } from "@/components/cards/shelf";
import { CardChip } from "@/components/torch/views";
import { dbFeatures } from "@/lib/db-features";
import { withoutTitle } from "@/lib/in-short";
import { env } from "@/lib/env";
import { mediaUrl, type MediaItem } from "@/lib/media";
import { getViewer } from "@/lib/supabase/server";
import { torchOpen } from "@/lib/torch/actions";
import { keepCards } from "@/lib/torch/keep";
import { cardState, type Result } from "@/lib/torch/rules";
import { nameAndRole, pickUrl } from "@/lib/work-card";
import { StartForm } from "./receipts-client";
import "./cards.css";

// Cards: each piece of your work and who signed it, on a card you can send to anybody (supabase/work-cards.sql). Under them, the
// interviews with Torch that a card can carry (Linear BRA-163).
export const metadata: Metadata = { title: "Cards", robots: { index: false, follow: false } };

export default function CardsPage({ searchParams }: PageProps<"/work/receipts">) {
  return <div className="wc-page"><Suspense fallback={<div className="wc-shelf">{[0, 1, 2].map((i) => <Skeleton key={i} className="aspect-[4/5]" />)}</div>}><Body searchParams={searchParams} /></Suspense></div>;
}

type Row = { id: string; origin: string; title: string; field: string; state: string; result: Result | null; created_at: string; company?: string | null; milestone_id?: string | null };
type Mile = { id: string; title: string; detail: string; project_id: string; status: string; vouched_by: string | null; reviewer_name: string | null; community_name: string | null };
const day = (at: string) => new Date(at).toLocaleDateString("en-US", { month: "short", day: "numeric" });
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

async function Body({ searchParams }: { searchParams: PageProps<"/work/receipts">["searchParams"] }) {
  const { supabase, user } = await getViewer();
  if (!user) redirect("/login?next=/work/receipts");
  const f = await dbFeatures(), sp = await searchParams;
  if (!f.torchInterviews || !f.torchFlow) notFound();
  await keepCards(); // cards from companies' invites to their address come in by themselves
  const [{ data: me }, { data: pr }, { data: mi }, { data: po }, { data: iv }, { data: wc }, { data: fi }] = await Promise.all([
    supabase.from("profiles").select("first_name, last_name, headline, avatar_path").eq("id", user.id).single(),
    supabase.from("projects").select("id, title, summary, private, updated_at").eq("owner_id", user.id).order("updated_at", { ascending: false }).limit(60),
    supabase.from("milestones").select("id, title, detail, project_id, status, vouched_by, reviewer_name, community_name").eq("owner_id", user.id).in("status", ["verified", "pending"]).order("achieved_on", { ascending: false }).limit(200),
    supabase.from("posts").select("project_id, media, created_at").eq("author_id", user.id).eq("status", "visible").not("project_id", "is", null).order("created_at", { ascending: false }).limit(200),
    supabase.rpc("my_interviews"),
    f.workCards ? supabase.from("work_cards").select("id, project_id, for_name, views, seen_at, off_at, created_at").order("created_at", { ascending: false }).limit(30) : Promise.resolve({ data: [] }),
    f.projectFiles ? supabase.from("project_files").select("id, project_id, name").eq("added_by", user.id).eq("kind", "file").order("created_at", { ascending: false }).limit(300) : Promise.resolve({ data: [] }),
  ]);
  const rows = (iv ?? []) as Row[], miles = (mi ?? []) as Mile[], projects = (pr ?? []) as { id: string; title: string; summary: string; private: boolean }[], who = `${me?.first_name ?? ""} ${me?.last_name ?? ""}`.trim();
  const talkOn = (p: { id: string; title: string }) => rows.find((r) => r.origin !== "invited" && r.state === "reported" && r.result && cardState(r.result) === "ready" && (same(r.title, p.title) || miles.some((m) => m.id === r.milestone_id && m.project_id === p.id)));
  const cards: Shelf[] = (await Promise.all(projects.map(async (p): Promise<Shelf> => {
    const mine = miles.filter((m) => m.project_id === p.id), s = mine.find((m) => m.status === "verified"), talk = talkOn(p);
    const photos = [...((po ?? []) as { project_id: string; media: MediaItem[] | null }[]).filter((x) => x.project_id === p.id).flatMap((x) => (x.media ?? []).filter((m) => m.type === "image").map((m) => m.path)), ...((fi ?? []) as { id: number; project_id: string; name: string }[]).filter((x) => x.project_id === p.id && /\.(jpe?g|png|webp|gif)$/i.test(x.name)).map((x) => `file:${x.id}`)].slice(0, 5);
    const explained = talk ? ((await torchOpen({ id: talk.id }).catch(() => null))?.receipt?.confirmed ?? []) : [];
    return { id: p.id, photos, hidden: p.private, explained, interview: talk?.id ?? null, facts: { title: p.title, result: s?.title ?? "", detail: s?.detail ?? "", ...(s ? nameAndRole(s.vouched_by || s.reviewer_name || "A club officer", s.vouched_by ? "" : s.community_name ?? "") : { by: "", role: "" }), milestone: s?.id ?? "", photo: photos[0] ? pickUrl(photos[0]) : null, who, first: me?.first_name ?? "", headline: me?.headline ?? "", avatar: me?.avatar_path ? mediaUrl(me.avatar_path) : null, waiting: mine.some((m) => m.status === "pending"), words: withoutTitle(p.title, p.summary ?? "") } };
  }))).sort((a, b) => rank(b) - rank(a));
  const titles = new Map(projects.map((p) => [p.id, p.title])), site = env.siteUrl.replace(/\/$/, "");
  const sent: Sent[] = ((wc ?? []) as { id: string; project_id: string; for_name: string; views: number; seen_at: string | null; off_at: string | null; created_at: string }[]).map((c) => ({ id: c.id, title: titles.get(c.project_id) ?? "", for: c.for_name, views: c.views, seen: c.seen_at ? day(c.seen_at) : "", when: day(c.created_at), off: !!c.off_at, url: `${site}/w/${c.id}` }));
  const start = typeof sp.new === "string" ? sp.new.slice(0, 140) : "", done = miles.filter((m) => m.status === "verified");
  return (
    <>
      <header className="wc-top"><div><h1>Cards</h1><p>{cards.length ? "Pick one, write a line, and send it to anyone. They don't need an account." : "Add one thing you made and it becomes a card you can send to anyone."}</p></div><AddCard /></header>
      {/* What a card is, before the shelf (Josh, 2026-12-31): one thing you made, who saw it, sent to one person. */}
      <ul className="wc-what" aria-label="What a card is">
        <li><b>One thing you made</b><span>The result, who signed it and how they saw it, with your photo of the work.</span></li>
        <li><b>Sent to one person</b><span>A recruiter, a professor, a client. They open a link; no account, no sign-up.</span></li>
        <li><b>You see what happened</b><span>When it was opened and how many times. Turn a card off any time, and the link stops.</span></li>
      </ul>
      {cards.length > 0 ? <CardShelf cards={cards} sent={sent} can={f.workCards} /> : null}
      <section className="wc-talks" aria-labelledby="wc-talks" id="torch">
        <h2 id="wc-talks">Explain your work to Torch</h2><p>Three questions about one thing you made. What you explain well can go on its card. Companies can ask you to do this too.</p>
        {rows.length > 0 && <ul>{rows.map((r) => { const open = r.state !== "reported"; return <li key={r.id}><span><b>{r.title || "Not named yet"}</b>{r.company ? `Asked by ${r.company}` : "You started this"}, {day(r.created_at)}</span><span>{open ? "Torch still has questions for you" : r.result && cardState(r.result) === "ready" ? "Ready" : <CardChip result={r.result} />}</span><Link href={`/work/receipts/${r.id}`}>{open ? "Carry on" : "Open"}</Link></li>; })}</ul>}
        <details className="ck-add" open={!!start || undefined}><summary className="btn-line">Explain something new</summary><div className="ck-sheet"><StartForm key={start} start={start} milestones={done.map((m) => ({ id: m.id, title: m.title, community_name: m.community_name }))} /></div></details>
        <p className="wp-small">Torch is AI. It never scores or rejects you, and it reads only what you share here.</p>
      </section>
    </>
  );
}
const rank = (c: Shelf) => (c.hidden ? -10 : 0) + (c.facts.by ? 4 : 0) + (c.facts.photo ? 2 : 0) + (c.facts.waiting ? 1 : 0);
