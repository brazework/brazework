import type { Metadata } from "next";
import { ArrowLeft, BookOpen, Flame, Plus, Search, Users } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EmptyState, Panel, Skeleton } from "@/components/app/page-ui";
import { HeroBalance, PageHero, heroInk, heroPill } from "@/components/app/page-hero";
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
import { sponsorBadges } from "@/lib/sponsor-badges";

export const metadata: Metadata = { title: "Communities" };

export default function CommunitiesPage({ searchParams }: PageProps<"/communities">) {
  return (
    <div className="mx-auto max-w-3xl xl:max-w-4xl">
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
    if (p.faces.length < 5) p.faces.push({ uid: m.uid, first: m.first_name, last: m.last_name });
  }
  for (const r of (weekRows.data ?? []) as { community_id: string }[]) at(r.community_id).week++;

  // Your clubs also show what's next on their calendar, and (where you're an officer) how many
  // results are waiting for a signature. Row-level security shows pending milestones to officers only.
  const f = await dbFeatures();
  // Clubs a university has verified as its own show it on their card (school-links.sql, FIX-237).
  if (f.schoolLinks && pulseIds.length) {
    const links = await supabase.from("club_school_links").select("community_id, school_name").in("community_id", pulseIds).eq("status", "verified").limit(500);
    for (const l of (links.data ?? []) as { community_id: string; school_name: string }[]) at(l.community_id).school = l.school_name;
  }
  // And the company sponsoring it this term (sponsor-listings.sql, BRA-108).
  if (f.sponsorListings && pulseIds.length) {
    const sponsors = await sponsorBadges(supabase, { clubs: pulseIds });
    for (const [id, company] of sponsors.clubs) at(id).sponsor = company;
  }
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
      {/* One row of tabs is enough (the place tabs above: Clubs, Events, Challenges). Finding and
          starting a club are two buttons here, and each of those views has a way back. */}
      {/* Clubs redesign (2026-11-30): the place bar above (Clubs · Your school · Events) says where you
          are, so the page's own title is small and its two actions sit beside it. */}
      {/* BRA-84: the page opens like Home and Projects: its name in the forge and, under the seam,
          your clubs as a balance (how many, what's on this week, what waits on you) with the two
          things you do here. Finding and starting a club each have a way back. */}
      <div data-tour="clubs">
        <PageHero className="mb-12" eyebrow={profile.field || "Clubs"} title={tab === "discover" ? "Find a club" : tab === "create" ? "Start a club" : "Your clubs"}
          sub={tab === "mine" ? "Your chapter, team or lab: what's happening, what's next, and what waits on you." : tab === "discover" ? "Clubs in your field first, then the biggest." : "For the chapter, team or lab that isn't here yet."}>
          {tab === "mine" ? (
            <HeroBalance ariaLabel="Your clubs this week" label={joined.length === 1 ? "Club you're in" : "Clubs you're in"} value={joined.length}
              beside={faces.length > 0 && <span aria-hidden="true" className="mb-1.5 flex -space-x-2">{faces.map((m) => <Avatar key={m.uid} first={m.first} last={m.last} size={30} className="ring-2 ring-surface" />)}</span>}
              stats={[
                { value: weekPosts || "No", label: `post${weekPosts === 1 ? "" : "s"} this week` },
                { value: upcoming || "No", label: `event${upcoming === 1 ? "" : "s"} coming up` },
                ...(toSign ? [{ value: toSign, label: "waiting for your signature", tone: "wait" as const }] : []),
              ]}
              actions={<>
                <Link href="/communities?tab=create" className={heroInk}><Plus className="size-4" /> Start a club</Link>
                <Link href="/communities?tab=discover" className={heroPill}><Search className="size-4" /> Find a club</Link>
              </>} />
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {/* Someone in no club yet: "Your clubs" would open an empty list, so Find offers starting one instead. */}
              {joined.length > 0 ? <Link href="/communities?tab=mine" className={heroPill}><ArrowLeft className="size-4" /> Your clubs</Link>
                : tab === "create" && <Link href="/communities?tab=discover" className={heroPill}><ArrowLeft className="size-4" /> Find a club</Link>}
              {tab === "discover" && <Link href="/communities?tab=create" className={heroInk}><Plus className="size-4" /> Start a club</Link>}
              {tab === "discover" && <span className="text-[13px] text-muted">{discover.length} club{discover.length === 1 ? "" : "s"} to join</span>}
            </div>
          )}
        </PageHero>
      </div>
      <div>
        {tab === "mine" && (
          <CommunityGrid
            items={joined.map((j) => ({ c: j.c, role: j.role, pulse: pulse[j.c.id] }))}
            empty={<EmptyState icon={<Users className="size-6" />} title="You haven't joined a community yet" body="Find your club, or start the one your field is missing." action={<Link href="/communities?tab=discover" className="text-sm underline underline-offset-4">Discover communities</Link>} />}
          />
        )}
        {/* A study group is a smaller kind of club: a quiet line, not a third button up top. */}
        {tab === "mine" && f.studyGroups && joined.length > 0 && (
          <p className="mt-4 flex items-center gap-2 text-[13px] text-muted"><BookOpen className="size-4 shrink-0" /> Studying for a course? <Link href="/communities?tab=create&type=study" className="font-medium text-text underline-offset-4 hover:underline">Start a study group</Link></p>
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
        {tab === "create" && <Panel className="rounded-xl p-5 sm:p-6"><CreateCommunity school={f.schoolLinks && f.schoolLinkEmail && sp.type !== "study"} email={user.email ?? ""} key={sp.type === "study" ? "study" : "club"} interests={profile.interests ?? []} field={profile.field} term={f.studyGroups ? currentTerm(now) : null} startType={sp.type === "study" ? "study" : "field"} /></Panel>}
      </div>
    </>
  );
}
