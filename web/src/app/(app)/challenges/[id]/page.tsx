import type { Metadata } from "next";
import { ReportLink } from "@/components/report/report-dialog";
import { ArrowLeft, BadgeCheck, Building2, CalendarClock, Trophy } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Panel, Skeleton, pageTitleCls } from "@/components/app/page-ui";
import { Avatar, Kicker } from "@/components/ui";
import { requestTime, cn } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import { LocalTime } from "../../events/local-time";
import { EnterForm, PlaceButtons, ShipForm, SignForm, SponsorControls, TakeOn, WithdrawButton } from "../challenge-client";
import { PLACE, SPONSOR_LABEL, STATUS_LABEL, daysLeft, type Challenge } from "../shared";
import { mediaUrl } from "@/lib/media";
import { dbFeatures } from "@/lib/db-features";
import { photosOf } from "@/lib/photos";

export const metadata: Metadata = { title: "Challenge" };

type Entry = { id: number; project_id: string; uid: string; note: string; placement: number | null; created_at: string; projects: { title: string } | null };

type Ship = { entry_id: number; title: string; detail: string; evidence: string; evidence_items: { type?: string; path?: string; url?: string }[]; signed: boolean; signed_by: string };

export default function ChallengePage({ params }: PageProps<"/challenges/[id]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-3xl"><Skeleton className="mt-10 h-48" /><Skeleton className="mt-4 h-64" /></div>}>
      <ChallengeView params={params} />
    </Suspense>
  );
}

async function ChallengeView({ params }: { params: PageProps<"/challenges/[id]">["params"] }) {
  const { id } = await params;
  const { supabase, user } = await getViewer();
  if (!user) redirect("/login");
  const { data } = await supabase.from("challenges").select("id, org_id, title, brief, prize, topic, deadline, status, sponsorship, organizations(name)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const c = data as unknown as Challenge;

  const [{ data: admin }, { data: entryRows }, { data: counts }, { data: myProjects }] = await Promise.all([
    supabase.from("organization_admins").select("org_id").eq("uid", user.id).eq("org_id", c.org_id).limit(1),
    // What this viewer may see: their own entry, every entry (sponsor) or the winners (once closed).
    supabase.from("challenge_entries").select("id, project_id, uid, note, placement, created_at, projects(title)").eq("challenge_id", id).order("created_at", { ascending: true }).limit(500),
    supabase.rpc("challenge_entry_counts", { p_ids: [id] }),
    supabase.from("projects").select("id, title").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(50),
  ]);
  const isSponsor = !!admin?.length;
  const entries = (entryRows ?? []) as unknown as Entry[];
  const total = Number((counts as { entries: number }[] | null)?.[0]?.entries ?? 0);
  const mine = entries.find((e) => e.uid === user.id);
  const shown = isSponsor ? entries : entries.filter((e) => e.placement != null);
  // Names, plus each entry's verified milestones (what makes Brazework entries worth judging).
  const uids = [...new Set(shown.map((e) => e.uid))];
  const pids = [...new Set(shown.map((e) => e.project_id))];
  const [{ data: people }, { data: verified }] = await Promise.all([
    uids.length ? supabase.from("profiles").select("id, first_name, last_name, headline").in("id", uids) : Promise.resolve({ data: [] }),
    pids.length ? supabase.from("milestones").select("project_id").eq("status", "verified").in("project_id", pids) : Promise.resolve({ data: [] }),
  ]);
  const who = new Map((people ?? []).map((p) => [p.id as string, p as { id: string; first_name: string; last_name: string; headline: string }]));
  const pics = await photosOf(supabase, uids);
  const vcount = (pid: string) => (verified ?? []).filter((m) => m.project_id === pid).length;
  const now = requestTime();
  const left = daysLeft(c.deadline, now);
  const canEnter = c.status === "open" && Date.parse(c.deadline) > now && !mine && !isSponsor;
  const enterable = (myProjects ?? []).filter((p) => !entries.some((e) => e.project_id === p.id));
  const sorted = [...shown].sort((a, b) => (a.placement ?? 9) - (b.placement ?? 9));

  const loop = (await dbFeatures()).hiringLoop, org = c.organizations?.name ?? "The company";
  const plain = loop && !c.prize.trim(); // a problem with no prize: nobody is placed, the company signs what works
  const ships = loop && (isSponsor || mine) ? ((await supabase.rpc("challenge_ships", { p_challenge: c.id })).data ?? []) as Ship[] : [];
  const myShip = mine && ships.find((x) => x.entry_id === mine.id);
  const photo = mine && loop && !myShip ? !!(await supabase.from("project_files").select("id").eq("project_id", mine.project_id).eq("added_by", user.id).or("name.ilike.%.jpg,name.ilike.%.jpeg,name.ilike.%.png,name.ilike.%.webp").limit(1)).data?.length : false;

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/challenges" className="inline-flex items-center gap-1 text-sm text-muted hover:text-text"><ArrowLeft className="size-4" /> Challenges</Link>
      <header className="border border-line bg-surface relative mt-4 overflow-hidden rounded-2xl p-6">
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2 text-xs text-faint">
            <span className="inline-flex items-center gap-1"><Building2 className="size-3.5" /> {c.organizations?.name ?? "Sponsor"}</span>
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-text-2">{STATUS_LABEL[c.status]}</span>
            {plain && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-text-2">Practice problem</span>}
            {isSponsor && (!plain || c.sponsorship !== "unpaid") && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-text-2">{SPONSOR_LABEL[c.sponsorship]}</span>}
          </div>
          <h1 className={cn(pageTitleCls, "mt-2 text-text")}>{c.title}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-2">
            {c.prize && <span className="inline-flex items-center gap-1.5 font-medium text-text"><Trophy className="size-4" /> {c.prize}</span>}
            <span className="inline-flex items-center gap-1.5"><CalendarClock className="size-4" /> Due <LocalTime kind="full-clock" value={c.deadline} />{c.status === "open" ? ` · ${left} ${left === 1 ? "day" : "days"} left` : ""}</span>
            <span>{plain ? (total ? `${total} ${total === 1 ? "builder" : "builders"} on it` : "Nobody on it yet") : `${total} ${total === 1 ? "entry" : "entries"}`}</span>
            {!isSponsor && <ReportLink kind="challenge" id={c.id} label="this challenge" />}
          </div>
          {isSponsor && <div className="mt-5"><SponsorControls id={c.id} status={c.status} sponsorship={c.sponsorship} entries={total} free={plain} /></div>}
        </div>
      </header>

      <Panel className="mt-4 p-6">
        <Kicker>The problem</Kicker>
        <p className="mt-2 text-[0.9375rem] leading-relaxed whitespace-pre-line text-text-2">{c.brief}</p>
      </Panel>

      {mine && (
        <Panel className="mt-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <Kicker>{plain ? "Your project for it" : "Your entry"}</Kicker>
              <Link href={`/projects/${mine.project_id}`} className="mt-1 block truncate font-semibold hover:underline">{mine.projects?.title ?? "Your project"}</Link>
              {mine.placement ? <p className="text-sm text-muted">You placed {PLACE[mine.placement - 1]}.</p> : c.status !== "open" && <p className="text-sm text-muted">{plain ? "This problem is closed. Your project stays yours." : "Entries are closed. Winners are announced here."}</p>}
            </div>
            {c.status === "open" && !mine.placement && !myShip && <WithdrawButton challengeId={c.id} entryId={mine.id} />}
          </div>
          {loop && (myShip ? (
            <div className="mt-5 rounded-2xl bg-surface-2 p-4">
              <p className="font-medium">{myShip.title}</p>
              <p className={cn("mt-1 inline-flex items-center gap-1.5 text-sm", myShip.signed ? "text-ok" : "text-text-2")}>{myShip.signed ? <><BadgeCheck className="size-4" /> Signed by {myShip.signed_by}</> : `${org} has it. You'll hear when their engineer signs.`}</p>
            </div>
          ) : (c.status === "open" || c.status === "judging") && <div className="mt-5 border-t border-line pt-5"><p className="mb-4 text-sm text-text-2">Got it working? Send it, and {org}&apos;s engineer signs what they saw.</p><ShipForm challengeId={c.id} entryId={mine.id} projectId={mine.project_id} company={org} photo={photo} /></div>)}
        </Panel>
      )}

      {canEnter && (
        <Panel className="mt-4 p-6">
          <h2 className="text-lg font-semibold tracking-tight">{plain ? "Solve it, and their engineer signs it" : "Enter it, and their engineer signs what works"}</h2>
          <p className="mt-1 mb-4 text-[0.9375rem] leading-relaxed text-text-2">{plain ? `Practice, a few hours at most. ${org} has already solved this or made it up, and agreed not to use what you make. Send what works, and someone there can put their name to it. It all stays yours.` : `You get a project to work in. Send what works, and ${org} can put a name to it. What you make stays yours.`}</p>
          <TakeOn id={c.id} />
          {enterable.length > 0 && <details className="mt-5 border-t border-line pt-4"><summary className="cursor-pointer text-sm font-medium text-text-2 hover:text-text">Use a project you already have</summary><div className="mt-4"><EnterForm challengeId={c.id} projects={enterable.map((p) => ({ id: p.id as string, title: p.title as string }))} /></div></details>}
        </Panel>
      )}

      {(isSponsor || (c.status === "closed" && !plain)) && (
        <section className="mt-6">
          <Kicker>{isSponsor ? (plain ? "Who took it on" : `Entries · ${shown.length}`) : "Winners"}</Kicker>
          {isSponsor && c.status === "judging" && <p className="mt-1 text-xs text-faint">Pick up to three places, then announce the winners.</p>}
          <div className="mt-3 flex flex-col gap-2">
            {sorted.map((e) => {
              const p = who.get(e.uid);
              const v = vcount(e.project_id);
              return (
                <article key={e.id} className="border border-line bg-surface flex flex-wrap items-center gap-3 rounded-2xl p-4">
                  {e.placement && <span className="bg-text grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold text-surface">{PLACE[e.placement - 1]}</span>}
                  <Avatar first={p?.first_name ?? ""} last={p?.last_name ?? ""} src={pics[e.uid]} size={36} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/projects/${e.project_id}`} className="block truncate font-medium hover:underline">{e.projects?.title ?? "Private project"}</Link>
                    <p className="truncate text-xs text-muted">
                      <Link href={`/u/${e.uid}`} className="hover:text-text hover:underline">{p ? `${p.first_name} ${p.last_name}` : "Member"}</Link>
                      {v > 0 && <span className="ml-2 inline-flex items-center gap-0.5 text-ok"><BadgeCheck className="size-3" /> {v} signed</span>}
                    </p>
                    {isSponsor && e.note && <p className="mt-1 line-clamp-2 text-sm text-text-2">{e.note}</p>}
                  </div>
                  {isSponsor && ships.filter((x) => x.entry_id === e.id).map((x) => <Sent key="sent" x={x} challengeId={c.id} first={p?.first_name ?? "them"} />)}
                  {isSponsor && c.status === "judging" && <PlaceButtons challengeId={c.id} entryId={e.id} placement={e.placement} />}
                </article>
              );
            })}
            {!sorted.length && <p className="text-sm text-muted">{isSponsor ? (c.status === "draft" ? "Builders who take it on show up here." : plain ? "Nobody yet. It’s on every builder’s Home." : "No entries yet.") : "No winners announced."}</p>}
          </div>
        </section>
      )}
    </div>
  );
}

/** What a builder sent, and the one thing the company does with it. */
function Sent({ x, challengeId, first }: { x: Ship; challengeId: string; first: string }) {
  const pics = x.evidence_items.filter((i) => i.type === "image" && i.path);
  return (
    <div className="order-last w-full rounded-2xl bg-surface-2 p-4">
      <p className="text-[1.0625rem] leading-snug font-semibold">{x.title}</p>
      {x.detail && <p className="mt-1 text-sm text-text-2">{x.detail}</p>}
      {x.evidence && <p className="mt-2 truncate text-sm"><a href={x.evidence} target="_blank" rel="noreferrer nofollow" className="font-medium underline underline-offset-4">{x.evidence.replace(/^https:\/\//, "")}</a></p>}
      {pics.length > 0 && <span className="relative mt-3 block aspect-video max-w-sm overflow-hidden rounded-xl"><Image src={mediaUrl(pics[0].path!)} alt={x.title} fill sizes="24rem" className="object-cover" /></span>}
      <div className="mt-4">{x.signed ? <p className="inline-flex items-center gap-1.5 text-sm text-ok"><BadgeCheck className="size-4" /> Signed by {x.signed_by}</p> : <SignForm challengeId={challengeId} entryId={x.entry_id} first={first} />}</div>
    </div>
  );
}
