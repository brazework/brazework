import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { copilotEnabled } from "@/lib/copilot";
import { dbFeatures } from "@/lib/db-features";
import { avatarSrc } from "@/lib/media";
import { getViewer } from "@/lib/supabase/server";
import { CommunityFeed } from "./community";
import { Composer } from "./composer";
import { FirstPost } from "./first-post";
import { loadDay } from "./load";
import { TourLink } from "@/components/tour/tour-link";
import { OpenCard } from "@/components/open/open-card";
import { OPEN_PROJECTS, nearest, openProjectsOn } from "@/lib/open-projects";
import { NextStrip } from "./next-strip";
import { aboutWork, askAbout, nextWords, unsigned } from "./next-words";
import { openingCards } from "./opening-card";
import { Since } from "./since";
import { HomeStream } from "./stream";
import "./home.css";

export const metadata: Metadata = { title: "Home" };

// Home (2026-12-31): the feed. What people built, large; what broke and how they fixed it; who signed it; who's stuck;
// and what companies are asking for, marked as that. The box to post is at the top, your own next step is one line under
// it. Someone new gets two sentences on what this place is and the spot where their first post goes. Only real things:
// nothing is made up to fill it.
export default function HomePage({ searchParams }: PageProps<"/feed">) {
  return (
    <div className="hf">
      <div className="hf-main"><Suspense fallback={<div aria-busy="true" className="flex flex-col gap-6"><div className="h-28 shimmer rounded-[1.5rem]" /><div className="h-[32rem] shimmer rounded-[1.5rem]" /></div>}><Home searchParams={searchParams} /></Suspense></div>
    </div>
  );
}

async function Home({ searchParams }: { searchParams: PageProps<"/feed">["searchParams"] }) {
  const sp = await searchParams;
  const { supabase, user } = await getViewer();
  if (!user) redirect("/login");
  const [{ profile, move, work }, { media, mentions, videoCaptions, chapters, buildWorkspace }, copilot] = await Promise.all([loadDay(), dbFeatures(), copilotEnabled()]);
  const [{ data: mine }, { data: clubRows }, chapterRow, { count: posted }, { data: left }] = await Promise.all([
    // For the box: "Which project?" (latest first) and the clubs an update can also go to.
    supabase.from("projects").select("id, title").eq("owner_id", user.id).order("updated_at", { ascending: false }).limit(20),
    supabase.from("community_members").select("communities(id, name)").eq("uid", user.id).limit(50),
    // Your chapter (supabase/chapters.sql), the one you joined last: the box shares to it by default.
    chapters ? supabase.from("community_members").select("joined_at, communities!inner(id, name, network_id)").eq("uid", user.id).not("communities.network_id", "is", null).order("joined_at", { ascending: false }).limit(1) : Promise.resolve({ data: [] }),
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("author_id", user.id),
    // The next step they left themselves on a build (supabase/build-workspace.sql), the latest one.
    buildWorkspace ? supabase.from("build_notes").select("body, project_id, projects(title)").eq("uid", user.id).eq("kind", "next").eq("state", "open").order("created_at", { ascending: false }).limit(1).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  type Ref = { id: string; name: string };
  const refs = (d: unknown) => ((d ?? []) as { communities: Ref | Ref[] | null }[]).flatMap((r) => (Array.isArray(r.communities) ? r.communities : r.communities ? [r.communities] : []));
  const clubs = refs(clubRows).sort((a, b) => a.name.localeCompare(b.name)), chapter = refs(chapterRow.data)[0];
  const fresh = !work.length && !posted, silent = !posted;
  // Posted, with nothing to sign yet: Torch turns it into a piece of work someone can put their name on.
  // What they said they'd do next comes before anything Brazework would suggest.
  const mineNext = left as unknown as { body: string; project_id: string; projects: { title: string } | null } | null;
  const bare = unsigned(move, work);
  const next = mineNext ? { ask: mineNext.body, body: "", href: `/projects/${mineNext.project_id}#workspace`, go: "Pick it up" } : bare ? askAbout(bare) : work.length ? nextWords(move) : posted ? { ask: "Did someone see it work?", body: "", href: "/copilot#log", go: "Get it verified" } : null, about = bare ?? work.find((w) => w.id === aboutWork(move));
  const photo = avatarSrc(profile);
  const openings = await openingCards();
  const spot = (alone: boolean) => <FirstPost first={profile.first_name} last={profile.last_name} avatar={photo} alone={alone} />;
  // Real public projects sit between the posts, then openings and company problems, well apart. The place for a first post
  // comes early, until there is one. A slot is the row a card goes after; -1 is the top,
  // which someone who has posted gets back: their newest post comes first.
  const slots: Record<number, React.ReactNode> = {};
  if (openProjectsOn()) nearest(OPEN_PROJECTS, [profile.headline, profile.field, ...(profile.interests ?? [])].join(". ")).forEach((p, i) => { slots[silent ? i - 1 : i] = <OpenCard key={p.slug} p={p} />; });
  if (silent) slots[1] = <>{spot(false)}{slots[1]}</>;
  openings.slice(0, 3).forEach((n, i) => { const at = 3 + i * 4; slots[at] = slots[at] ? <>{slots[at]}{n}</> : n; });
  return (
    <>
      {fresh ? (
        <header className="hf-hi"><h1>See what people are building. Show what you built.</h1><p>Look around, then show one thing you made. <TourLink /></p></header>
      ) : <h1 className="sr-only">Home</h1>}
      <div id="composer" className="scroll-mt-24"><Composer fresh={fresh} first={profile.first_name} last={profile.last_name} interests={profile.interests ?? []} userId={user.id} mediaEnabled={media} captionsEnabled={videoCaptions} avatarSrc={photo} copilot={copilot} mentionsEnabled={mentions} projects={(mine ?? []) as { id: string; title: string }[]} clubs={clubs} defaultShareTo={chapter?.id} initialProject={typeof sp.project === "string" ? sp.project : undefined} /></div>
      <Suspense fallback={null}><Since /></Suspense>
      {next && <NextStrip next={next} title={mineNext ? mineNext.projects?.title ?? "" : about?.title ?? ""} />}
      <Suspense fallback={null}><HomeStream firstSession /></Suspense>
      <Suspense fallback={<div className="h-[32rem] shimmer rounded-[1.5rem]" aria-hidden="true" />}><CommunityFeed sp={sp} slots={slots} alone={spot(true)} /></Suspense>
    </>
  );
}
