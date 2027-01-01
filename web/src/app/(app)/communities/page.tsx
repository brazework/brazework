import type { Metadata } from "next";
import { ArrowLeft, BookOpen, Flame, Plus, Search, Users } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EmptyState, Panel, Skeleton } from "@/components/app/page-ui";
import { heroInk, heroPill } from "@/components/app/page-hero";
import { Avatar } from "@/components/ui";
import { dbFeatures } from "@/lib/db-features";
import { currentTerm } from "@/lib/study";
import { COMMUNITY_COLS, rank, type Community, type Role } from "@/lib/communities";
import { getViewer } from "@/lib/supabase/server";
import { requestTime } from "@/lib/forge";
import { CommunityCard, CommunityGrid, type Pulse } from "./community-grid";
import { Carousel } from "@/components/app/carousel";
import { CreateCommunity } from "./create-form";
import { StartChapterCard } from "@/components/app/start-chapter";
import { mediaUrl, type MediaItem } from "@/lib/media";
import { photosOf } from "@/lib/photos";
import { looksOf } from "../feed/look";
import "./groups.css";

export const metadata: Metadata = { title: "Clubs" };

export default function CommunitiesPage({ searchParams }: PageProps<"/communities">) {
  return (
    <div className="gp">
      <Suspense fallback={<><Skeleton className="mb-12 h-72 rounded-3xl" /><div className="flex flex-col gap-3">{[0, 1].map((i) => <Skeleton key={i} className="h-56 rounded-2xl" />)}</div></>}>
        <Communities searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Communities({ searchParams }: { searchParams: PageProps<"/communities">["searchParams"] }) {
  const sp = await searchParams;
  const { supabase, user, profile } = await getViewer();
  if (!user || !profile) redirect("/login");
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  const [mine, top] = await Promise.all([
    supabase.from("community_members").select(`role, joined_at, communities!inner(${COMMUNITY_COLS})`).eq("uid", user.id).neq("communities.type", "class").limit(100),
    supabase.from("communities").select(COMMUNITY_COLS).neq("type", "class").order("member_count", { ascending: false }).limit(200),
  ]);
  const joined = ((mine.data ?? []) as unknown as { role: Role; communities: Community | null }[]).filter((r) => r.communities).map((r) => ({ role: r.role, c: r.communities! }));
  const tab = sp.tab === "discover" || sp.tab === "create" ? sp.tab : joined.length ? "mine" : "discover";
  const joinedIds = new Set(joined.map((j) => j.c.id));
  const interests = new Set<string>(profile.interests ?? []);
  // Search runs in the grid as you type; ?q= just pre-fills it.
  const discover = ((top.data ?? []) as Community[]).filter((c) => !joinedIds.has(c.id));
  // Communities in your field or topics first, then the biggest.
  const fit = (c: Community) => (c.topics ?? []).filter((t) => interests.has(t)).length * 2 + (c.field === profile.field ? 1 : 0);
  discover.sort((a, b) => fit(b) - fit(a) || b.member_count - a.member_count);

  // Each club's pulse: a few faces, who's online (live, on the card) and posts this week.
  const pulseIds = [...joined.map((j) => j.c.id), ...discover.slice(0, 60).map((c) => c.id)];
  const weekAgo = new Date(requestTime() - 7 * 864e5).toISOString();
  const [memberRows, weekRows] = pulseIds.length
    ? await Promise.all([
        supabase.from("community_members").select("community_id, uid, first_name, last_name").in("community_id", pulseIds).order("joined_at", { ascending: false }).limit(2000),
        supabase.from("posts").select("community_id").in("community_id", pulseIds).eq("status", "visible").gt("created_at", weekAgo).limit(3000),
      ])
    : [{ data: [] }, { data: [] }];
  const pulse: Record<string, Pulse> = {};
  const at = (id: string) => (pulse[id] ??= { faces: [], ids: [], week: 0 });
  for (const m of (memberRows.data ?? []) as { community_id: string; uid: string; first_name: string; last_name: string }[]) {
    const p = at(m.community_id);
    p.ids.push(m.uid);
    if (p.faces.length < 7) p.faces.push({ uid: m.uid, first: m.first_name, last: m.last_name });
  }
  for (const r of (weekRows.data ?? []) as { community_id: string }[]) at(r.community_id).week++;
  const facePics = await photosOf(supabase, Object.values(pulse).flatMap((p) => p.faces.map((f) => f.uid)));
  for (const p of Object.values(pulse)) p.faces = p.faces.map((f) => ({ ...f, avatar: facePics[f.uid] ?? null }));

  // What each club has been making: the newest photo posted there, or of work it signed.
  const clubIds = pulseIds.slice(0, 40);
  const [shots, signed] = clubIds.length ? await Promise.all([
    supabase.from("posts").select("community_id, media").in("community_id", clubIds).eq("status", "visible").neq("media", "[]").order("created_at", { ascending: false }).limit(200),
    supabase.from("milestones").select("community_id, project_id").in("community_id", clubIds).eq("status", "verified").eq("private", false).order("reviewed_at", { ascending: false }).limit(120),
  ]) : [{ data: [] }, { data: [] }];
  for (const s of (shots.data ?? []) as { community_id: string; media: MediaItem[] | null }[]) { const m = (s.media ?? []).find((x) => x.type === "image"); if (m) at(s.community_id).pic ??= mediaUrl(m.path); }
  const theirs = (signed.data ?? []) as { community_id: string; project_id: string }[], looks = await looksOf(supabase, theirs.map((s) => s.project_id));
  for (const s of theirs) if (looks[s.project_id]?.kind === "image") at(s.community_id).pic ??= looks[s.project_id].src;

  // Your clubs also show what's next on their calendar, and (where you're an officer) how many
  // results are waiting for a signature. Row-level security shows pending milestones to officers only.
  const f = await dbFeatures();
  const now = requestTime();
  const mineIds = joined.map((j) => j.c.id), officerIds = joined.filter((j) => rank(j.role) >= 3).map((j) => j.c.id);
  const [evRows, msRows] = await Promise.all([
    f.clubEvents && mineIds.length ? supabase.from("events").select("id, title, starts_at, community_id", { count: "exact" }).in("community_id", mineIds).eq("status", "published").gt("starts_at", new Date(now).toISOString()).order("starts_at", { ascending: true }).limit(60) : Promise.resolve({ data: [], count: 0 }),
    f.milestones && officerIds.length ? supabase.from("milestones").select("community_id").in("community_id", officerIds).eq("status", "pending").neq("owner_id", user.id).limit(500) : Promise.resolve({ data: [] }),
  ]);
  for (const e of (evRows.data ?? []) as { id: string; title: string; starts_at: string; community_id: string }[]) {
    const p = at(e.community_id);
    if (!p.next) {
      const days = Math.max(0, Math.round((Date.parse(e.starts_at) - now) / 864e5));
      p.next = { id: e.id, title: e.title, when: days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days` };
    }
  }
  for (const m of (msRows.data ?? []) as { community_id: string }[]) { const p = at(m.community_id); p.verify = (p.verify ?? 0) + 1; }

  // The balance under the seam: across your clubs, this week's posts, what's coming up, and the
  // results waiting on you as an officer; a few of the people in them as faces.
  const mineP = joined.map((j) => pulse[j.c.id]).filter(Boolean);
  const weekPosts = mineP.reduce((n, p) => n + p.week, 0);
  const upcoming = evRows.count ?? 0;
  const toSign = mineP.reduce((n, p) => n + (p.verify ?? 0), 0);
  const faces = [...new Map(mineP.flatMap((p) => p.faces).filter((m) => m.uid !== user.id).map((m) => [m.uid, m])).values()].slice(0, 5);

  return (
    <>
      {sp.deleted === "1" && <p role="status" className="mb-4 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ok">Club deleted.</p>}
      {/* The people come first here (2026-12-30): they saw the work, so they're who can sign it. Finding and starting a
          group are two buttons, and each of those views has a way back. */}
      <header className="gp-top" data-tour="clubs">
        <div>
          <h1>{tab === "discover" ? "Find a club" : tab === "create" ? "Start a club" : "Your groups"}</h1>
          <p>{tab === "mine" ? "The people here saw your work, so they're who can sign it." : tab === "discover" ? "Clubs in your field first, then the biggest." : "For the chapter, team or lab that isn't here yet."}</p>
          <div className="gp-act">
            {tab === "mine" ? <>
              <Link href="/communities?tab=create" className={heroInk}><Plus className="size-4" /> Start a club</Link>
              <Link href="/communities?tab=discover" className={heroPill}><Search className="size-4" /> Find a club</Link>
            </> : <>
              {/* Someone in no club yet: "Your clubs" would open an empty list, so Find offers starting one instead. */}
              {joined.length > 0 ? <Link href="/communities?tab=mine" className={heroPill}><ArrowLeft className="size-4" /> Your clubs</Link>
                : tab === "create" && <Link href="/communities?tab=discover" className={heroPill}><ArrowLeft className="size-4" /> Find a club</Link>}
              {tab === "discover" && <Link href="/communities?tab=create" className={heroInk}><Plus className="size-4" /> Start a club</Link>}
              {tab === "discover" && <span className="text-[max(13px,0.875rem)] text-muted">{discover.length} club{discover.length === 1 ? "" : "s"} to join</span>}
            </>}
          </div>
        </div>
        {tab === "mine" && (
          <div className="gp-crowd">
            {faces.length > 0 && <span aria-hidden="true">{faces.map((m) => <Avatar key={m.uid} first={m.first} last={m.last} src={m.avatar} size={52} />)}</span>}
            <dl aria-label="Your clubs this week">
              <div><dt className="sr-only">Posts</dt><dd>{weekPosts || "No"} post{weekPosts === 1 ? "" : "s"} this week</dd></div>
              {upcoming > 0 && <div><dt className="sr-only">Events</dt><dd>{upcoming} event{upcoming === 1 ? "" : "s"} coming up</dd></div>}
              {toSign > 0 && <div data-wait><dt className="sr-only">Signatures</dt><dd>{toSign} waiting for your signature</dd></div>}
            </dl>
          </div>
        )}
      </header>
      <div>
        {tab === "mine" && (
          <CommunityGrid
            items={joined.map((j) => ({ c: j.c, role: j.role, pulse: pulse[j.c.id] }))}
            empty={<EmptyState icon={<Users className="size-6" />} title="You haven't joined a community yet" body="Find your club, or start the one your field is missing." action={<Link href="/communities?tab=discover" className="text-sm underline underline-offset-4">Discover communities</Link>} />}
          />
        )}
        {/* A study group is a smaller kind of club: a quiet line, not a third button up top. */}
        {tab === "mine" && f.studyGroups && joined.length > 0 && (
          <p className="mt-4 flex items-center gap-2 text-[max(12px,0.8125rem)] text-muted"><BookOpen className="size-4 shrink-0" /> Studying for a course? <Link href="/communities?tab=create&type=study" className="font-medium text-text underline-offset-4 hover:underline">Start a study group</Link></p>
        )}
        {/* Clubs you might join come after your own, not before them. */}
        {tab === "mine" && discover.length > 0 && (
          <Carousel className="mt-14" title={profile.field ? `Popular in ${profile.field}` : "Popular on Brazework"} icon={<Flame className="size-3.5" />} href="/communities?tab=discover" hrefLabel="Find a club">
            {discover.slice(0, 10).map((c) => <div key={c.id} className="w-[280px]"><CommunityCard c={c} joinable pulse={pulse[c.id]} /></div>)}
          </Carousel>
        )}
        {tab === "discover" && (
          <CommunityGrid
            discover
            initialQuery={q}
            items={discover.map((c) => ({ c, pulse: pulse[c.id] }))}
            empty={<EmptyState icon={<Users className="size-6" />} title="No other communities yet" body="Start the one your field is missing." action={<Link href="/communities?tab=create" className="text-sm underline underline-offset-4">Create a community</Link>} />}
          />
        )}
        {tab === "create" && <Suspense fallback={null}><StartChapterCard className="mb-4" /></Suspense>}
        {tab === "create" && <Panel className="rounded-xl p-5 sm:p-6"><CreateCommunity key={sp.type === "study" ? "study" : "club"} interests={profile.interests ?? []} field={profile.field} term={f.studyGroups ? currentTerm(now) : null} startType={sp.type === "study" ? "study" : "field"} /></Panel>}
      </div>
    </>
  );
}
