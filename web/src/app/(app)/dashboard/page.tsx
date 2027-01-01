import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/app/page-ui";
import { PlaceBarCounted } from "@/components/app/place-tabs-counted";
import { PlaceBar } from "@/components/app/workspace";
import { GoalCard } from "@/components/app/goal-card";
import { LogButton } from "@/components/work/log-button";
import { dbFeatures } from "@/lib/db-features";
import { requestTime } from "@/lib/forge";
import { loadGoal, loadRecord } from "@/lib/goal-load";
import { barTabs } from "@/lib/places";
import { byMonth, nextOne, soFar, type Moment } from "@/lib/story";
import { getViewer } from "@/lib/supabase/server";
import { looksOf } from "../feed/look";
import { ProfileViewers } from "./profile-viewers";
import { WhoLooked } from "./who-looked";
import "@/components/open/open.css";
import "./progress.css";

export const metadata: Metadata = { title: "Progress" };
const GO = "btn-ink inline-flex min-h-11 items-center rounded-full px-5 text-[0.9375rem] font-medium";

// Progress (2026-12-31): what you've done, month by month, as the work itself, and the one thing to do next. No charts,
// percentages or streaks: a person's work isn't a score (lib/story.ts has the words). Only you see it.
export default function ProgressPage() {
  return <div className="pg"><Suspense fallback={<><PlaceBar place="record" label="Portfolio" tabs={barTabs("record", "analytics")} active="analytics" /><Skeleton className="h-[620px]" /></>}><Progress /></Suspense></div>;
}

async function Progress() {
  const { supabase: db, user, profile } = await getViewer();
  if (!user || !profile) redirect("/login");
  const f = await dbFeatures(), now = requestTime();
  const [goal, record, { data: ms }, { data: pr }] = await Promise.all([
    f.goals ? loadGoal(db, user.id) : null, f.goals ? loadRecord(db, user.id) : null,
    f.milestones ? db.from("milestones").select("id, title, status, project_id, achieved_on, reviewed_at, created_at, reviewer_name, community_name, private").eq("owner_id", user.id).order("achieved_on", { ascending: false }).limit(200) : Promise.resolve({ data: [] }),
    db.from("projects").select("id, title, created_at, private").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(200),
  ]);
  const projects = (pr ?? []) as { id: string; title: string; created_at: string; private: boolean }[];
  const moments = ((ms ?? []) as { id: string; title: string; status: string; project_id: string; achieved_on: string | null; reviewed_at: string | null; created_at: string; reviewer_name: string | null; community_name: string | null; private: boolean }[])
    .map((m): Moment => ({ id: m.id, kind: m.status === "verified" ? "signed" : m.status === "pending" ? "waiting" : "draft", title: m.title, by: m.reviewer_name || m.community_name || "", at: (m.status === "verified" ? m.reviewed_at : null) ?? m.achieved_on ?? m.created_at, project: m.project_id, on: projects.find((p) => p.id === m.project_id)?.title ?? "", hidden: m.private }));
  // A project shows as its own moment, on the day it was started, until something on it is.
  const all = [...moments, ...projects.filter((p) => !moments.some((m) => m.project === p.id)).map((p): Moment => ({ id: p.id, kind: "started", title: p.title, by: "", at: p.created_at, project: p.id, on: "", hidden: p.private }))].sort((a, b) => b.at.localeCompare(a.at));
  const looks = await looksOf(db, all.slice(0, 40).map((m) => m.project)), pic = (id: string) => (looks[id]?.kind === "image" ? looks[id].src : null);
  const next = nextOne(all), nextPic = next.project ? pic(next.project) : null, story = soFar(all, profile.first_name);
  return (
    <>
      <PlaceBarCounted place="record" label="Portfolio" active="analytics" />
      <header className="pg-top"><h1>{story.lead}</h1><p>{story.rest} Only you see this page.</p></header>
      <section className="pg-do" aria-label="What to do next">
        {nextPic && <span className="pg-pic"><Image src={nextPic} alt="" fill unoptimized sizes="20rem" /></span>}
        <div><h2>{next.title}</h2><p>{next.body}</p>{next.href ? <Link href={next.href} className={GO}>{next.go}</Link> : <LogButton className={GO}>{next.go}</LogButton>}</div>
      </section>
      {record && <div id="goal" className="scroll-mt-24"><GoalCard goal={goal} record={record} profileId={user.id} accountType={profile.account_type} compact /></div>}
      {byMonth(all, now).map((m) => (
        <section key={m.key} className="pg-month" aria-labelledby={`m-${m.key}`}>
          <h2 id={`m-${m.key}`}>{m.label}<span>{m.says}</span></h2>
          <ul>{m.list.map((x) => { const src = pic(x.project); return (
            <li key={x.id}><Link href={x.kind === "started" ? `/projects/${x.project}` : `/projects/${x.project}#milestones`} className="ot pg-t" data-plain={src ? undefined : ""} data-kind={x.kind}>
              {src && <Image src={src} alt={`Photo of ${x.on || x.title}`} fill unoptimized sizes="(min-width: 60rem) 24rem, 100vw" />}
              <span className="ot-say glass-over"><b>{x.title}</b><em>{x.kind === "signed" ? `Signed${x.by ? ` by ${x.by}` : ""}` : x.kind === "waiting" ? `Waiting on ${x.by || "a signature"}` : x.kind === "draft" ? "Not signed yet" : "Started"}{x.on && x.on !== x.title ? <i>{x.on}</i> : null}</em></span>
            </Link></li>); })}</ul>
        </section>
      ))}
      <div className="pg-looked">{f.money && <WhoLooked supabase={db} />}{f.profileViewSharing && <ProfileViewers supabase={db} since={new Date(now - 30 * 864e5).toISOString()} period="last 30 days" />}</div>
    </>
  );
}
