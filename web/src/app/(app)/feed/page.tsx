import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { type Post } from "@/lib/forge";
import { cardReplies } from "@/lib/card-replies";
import { copilotEnabled } from "@/lib/copilot";
import { dbFeatures, postSelect } from "@/lib/db-features";
import { DISMISS_PREFIX } from "@/lib/dismiss";
import { loadGuide } from "@/lib/guide";
import { avatarSrc } from "@/lib/media";
import { projectsForPosts } from "@/lib/project-posts";
import { getViewer } from "@/lib/supabase/server";
import { MessageDock } from "@/components/messages/dock";
import { Composer } from "./composer";
import { FirstBuild } from "./first-build";
import { HomeBand } from "./home-band";
import { PostCard } from "./post-card";
import { FeedRail } from "./rail";
import { StartChecklist } from "./start-checklist";
import { HomeStream, StreamSkeleton } from "./stream";

export const metadata: Metadata = { title: "Home" };

// Home answers one question: what needs me? (BRA-13, docs/product-audit-2026-12.md.) Top to bottom:
// where your record stands (home-band.tsx), your first project if you have none, the first-five-minutes
// checklist, then what needs you (stream.tsx: drafts your tools left, signatures to give, work your
// clubs' officers signed this week), the box to post an update on your work, and your own latest
// updates, so what you just posted is right there.
// There's no social feed any more: no For you, Latest, Following, Clubs or My chapter tabs, no ranked
// stream, no Discover strips, no Trending and news. An update feed without proof is what LinkedIn
// already does well (docs/strategy.md). Club posts live on the club's page, project updates on the
// project, and every post keeps its own page (/post/<id>).
const YOURS_SHOWN = 5;

export default function FeedPage({ searchParams }: PageProps<"/feed">) {
  return (
    <div className="feed-frame">
      <div className="min-w-0">
        <Suspense fallback={<HomeSkeleton />}>
          <Home searchParams={searchParams} />
        </Suspense>
      </div>
      <aside aria-label="Your week and what's coming up" className="hidden xl:block">
        <Suspense fallback={<div className="h-96 shimmer rounded-3xl" />}>
          <FeedRail />
        </Suspense>
      </aside>
    </div>
  );
}

async function Home({ searchParams }: { searchParams: PageProps<"/feed">["searchParams"] }) {
  const sp = await searchParams;
  const { supabase, user, profile } = await getViewer();
  if (!user || !profile) redirect("/login");
  const interests: string[] = profile.interests ?? [];
  const { media: mediaEnabled, mentions: mentionsEnabled, videoCaptions: captionsEnabled, chapters: chaptersOn } = await dbFeatures();
  const cols = await postSelect();
  const [copilotOn, guide, jar, { data: myProjects }, { data: clubRows }, { data: mineRows }, chapterRow] = await Promise.all([
    copilotEnabled(),
    loadGuide(),
    cookies(),
    // For the box: "Which project?" (latest first) and the clubs an update can also go to.
    supabase.from("projects").select("id, title").eq("owner_id", user.id).order("updated_at", { ascending: false }).limit(20),
    supabase.from("community_members").select("communities(id, name)").eq("uid", user.id).limit(50),
    // Your own latest updates, wherever they went (your profile, a project, a club).
    supabase.from("posts").select(cols).eq("author_id", user.id).order("created_at", { ascending: false }).limit(YOURS_SHOWN),
    // Your chapter (supabase/chapters.sql), the one you joined last: the box shares to it by default.
    chaptersOn ? supabase.from("community_members").select("joined_at, communities!inner(id, name, network_id)").eq("uid", user.id).not("communities.network_id", "is", null).order("joined_at", { ascending: false }).limit(1) : Promise.resolve({ data: [] }),
  ]);
  type ClubRef = { id: string; name: string };
  const chapterJoin = ((chapterRow.data ?? []) as unknown as { communities: ClubRef | ClubRef[] | null }[])[0]?.communities;
  const chapter: ClubRef | null = (Array.isArray(chapterJoin) ? chapterJoin[0] : chapterJoin) ?? null;
  const composeClubs = ((clubRows ?? []) as unknown as { communities: ClubRef | ClubRef[] | null }[])
    .flatMap((r) => (Array.isArray(r.communities) ? r.communities : r.communities ? [r.communities] : []))
    .sort((a, b) => a.name.localeCompare(b.name));
  // New members get the first-five-minutes checklist until it's done or hidden.
  const startOpen = !jar.has(`${DISMISS_PREFIX}feed-start`) && (guide?.loop ?? []).some((s) => !s.done);
  const ledClub = guide?.clubs[0] ? { id: guide.clubs[0].id, name: guide.clubs[0].name } : null;
  // No project yet: Home asks what you're building (this semester, for a student) (Linear FIX-71).
  const noProjects = !(myProjects ?? []).length;
  const nextStep = (guide?.loop ?? []).find((s) => !s.done)?.id;

  // Your updates, as cards you can still edit, reply to and delete.
  const mine = (mineRows ?? []) as unknown as Post[];
  const ids = mine.map((p) => p.id);
  const [projects, likes, replies] = await Promise.all([
    projectsForPosts(supabase, mine),
    ids.length ? supabase.from("likes").select("post_id").eq("user_id", user.id).in("post_id", ids) : Promise.resolve({ data: [] }),
    cardReplies(supabase, user.id, ids),
  ]);
  const liked = new Set(((likes.data ?? []) as { post_id: string }[]).map((l) => l.post_id));
  const viewer = { id: user.id, first: profile.first_name, last: profile.last_name };

  return (
    <>
      <MessageDock />
      <h1 className="sr-only">Home</h1>
      <div className="flex flex-col gap-5 sm:gap-6">
        {/* Where your record stands, the one next thing, your places. */}
        <Suspense fallback={<div className="h-[22rem] shimmer rounded-2xl sm:h-64" aria-hidden="true" />}><HomeBand first={profile.first_name} quiet={noProjects} /></Suspense>
        {noProjects && <FirstBuild first={profile.first_name} chapter={chapter?.name} student={profile.account_type !== "professional"} />}
        {/* When the checklist's next step is the project, the card above already asks it, so the checklist waits. */}
        {startOpen && !(noProjects && nextStep === "project") && <StartChecklist steps={guide?.loop ?? []} />}
        <Suspense fallback={<StreamSkeleton />}><HomeStream /></Suspense>
        <section aria-labelledby="your-updates" className="border-t border-line pt-7 sm:pt-8">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <h2 id="your-updates" className="text-xl font-semibold tracking-[-0.02em]">Post an update</h2>
              <p className="mt-0.5 text-sm text-muted">What you did on a project, with the file that shows it. Share it with a club so its officers can sign it.</p>
            </div>
            <Link href="/profile" className="shrink-0 text-sm text-muted underline-offset-4 transition hover:text-text hover:underline">Your record</Link>
          </div>
          <div id="composer" data-tour="composer" className="mt-4 scroll-mt-24"><Composer first={profile.first_name} last={profile.last_name} interests={interests} userId={user.id} mediaEnabled={mediaEnabled} captionsEnabled={captionsEnabled} avatarSrc={avatarSrc(profile)} copilot={copilotOn} mentionsEnabled={mentionsEnabled} club={ledClub} next={null} projects={(myProjects ?? []) as { id: string; title: string }[]} clubs={composeClubs} defaultShareTo={chapter?.id} initialProject={typeof sp.project === "string" ? sp.project : undefined} /></div>
          {mine.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-medium text-faint">Your latest updates</h3>
              <div className="mt-3 flex flex-col gap-4">
                {mine.map((p, i) => <PostCard key={p.id} post={p} liked={liked.has(p.id)} own index={i} project={p.project_id ? projects[p.project_id] ?? null : null} replies={replies.get(p.id) ?? []} viewer={viewer} />)}
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  );
}

function HomeSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-5">
      <div className="h-64 shimmer rounded-2xl" />
      {[0, 1].map((i) => <div key={i} className="h-40 shimmer rounded-3xl" />)}
    </div>
  );
}
