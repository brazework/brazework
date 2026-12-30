import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Orb } from "@/components/landing/orb";
import { copilotEnabled } from "@/lib/copilot";
import { dbFeatures } from "@/lib/db-features";
import { loadGuide } from "@/lib/guide";
import { avatarSrc } from "@/lib/media";
import { getViewer } from "@/lib/supabase/server";
import { CommunityFeed } from "../../feed/community";
import { Composer } from "../../feed/composer";
import { HomePulse } from "../../feed/pulse";
import { FeedRail } from "../../feed/rail";

export const metadata: Metadata = { title: "What's new" };

// What your clubs and the people you follow are building, and the box to post an update to them. It was
// the lower half of Home until Home became the Torch box and your own results.
export default function WhatsNewPage({ searchParams }: PageProps<"/communities/feed">) {
  return (
    <div className="feed-frame">
      <div className="min-w-0">
        <h1 className="sr-only">What&apos;s new</h1>
        <Suspense fallback={<div aria-busy="true" className="flex flex-col gap-5"><div className="h-32 shimmer rounded-2xl" /><div className="h-64 shimmer rounded-2xl" /></div>}>
          <WhatsNew searchParams={searchParams} />
        </Suspense>
      </div>
      <aside aria-label="People, events and what's trending" className="hidden xl:block">
        <Suspense fallback={<div className="h-96 shimmer rounded-3xl" />}><FeedRail /></Suspense>
      </aside>
    </div>
  );
}

async function WhatsNew({ searchParams }: { searchParams: PageProps<"/communities/feed">["searchParams"] }) {
  const sp = await searchParams;
  const { supabase, user, profile } = await getViewer();
  if (!user || !profile) redirect("/login");
  const { media: mediaEnabled, mentions: mentionsEnabled, videoCaptions: captionsEnabled, chapters: chaptersOn, mcp: mcpOn } = await dbFeatures();
  const [copilotOn, guide, { data: myProjects }, { data: clubRows }, chapterRow, tokens] = await Promise.all([
    copilotEnabled(),
    loadGuide(),
    // For the box: "Which project?" (latest first) and the clubs an update can also go to.
    supabase.from("projects").select("id, title").eq("owner_id", user.id).order("updated_at", { ascending: false }).limit(20),
    supabase.from("community_members").select("communities(id, name)").eq("uid", user.id).limit(50),
    // Your chapter (supabase/chapters.sql), the one you joined last: the box shares to it by default.
    chaptersOn ? supabase.from("community_members").select("joined_at, communities!inner(id, name, network_id)").eq("uid", user.id).not("communities.network_id", "is", null).order("joined_at", { ascending: false }).limit(1) : Promise.resolve({ data: [] }),
    // Has this member connected an AI tool yet (supabase/mcp.sql)? If not, a line under the box says they can.
    mcpOn ? supabase.from("api_tokens").select("id", { count: "exact", head: true }).is("revoked_at", null) : Promise.resolve({ count: 1 }),
  ]);
  type ClubRef = { id: string; name: string };
  const chapterJoin = ((chapterRow.data ?? []) as unknown as { communities: ClubRef | ClubRef[] | null }[])[0]?.communities;
  const chapter: ClubRef | null = (Array.isArray(chapterJoin) ? chapterJoin[0] : chapterJoin) ?? null;
  const clubs = ((clubRows ?? []) as unknown as { communities: ClubRef | ClubRef[] | null }[])
    .flatMap((r) => (Array.isArray(r.communities) ? r.communities : r.communities ? [r.communities] : []))
    .sort((a, b) => a.name.localeCompare(b.name));
  const ledClub = guide?.clubs[0] ? { id: guide.clubs[0].id, name: guide.clubs[0].name } : null;
  return (
    <div className="flex flex-col gap-6 sm:gap-7">
      <section aria-labelledby="your-updates">
        <h2 id="your-updates" className="sr-only">Post an update</h2>
        <div id="composer" className="scroll-mt-24"><Composer first={profile.first_name} last={profile.last_name} interests={profile.interests ?? []} userId={user.id} mediaEnabled={mediaEnabled} captionsEnabled={captionsEnabled} avatarSrc={avatarSrc(profile)} copilot={copilotOn} mentionsEnabled={mentionsEnabled} club={ledClub} next={null} projects={(myProjects ?? []) as { id: string; title: string }[]} clubs={clubs} defaultShareTo={chapter?.id} initialProject={typeof sp.project === "string" ? sp.project : undefined} /></div>
        {(tokens.count ?? 1) === 0 && (
          <Link href="/settings/tools" className="mt-2 flex items-center gap-2 px-1 text-xs text-muted transition hover:text-text">
            <Orb tone="auto" className="size-4 shrink-0" />
            <span>Log from Claude, Cursor or Codex too. It drafts the update and waits for your yes.</span>
            <span className="ml-auto shrink-0 font-medium text-text">Connect →</span>
          </Link>
        )}
      </section>
      <Suspense fallback={null}><HomePulse /></Suspense>
      <Suspense fallback={<div className="h-64 shimmer rounded-2xl" aria-hidden="true" />}><CommunityFeed sp={sp} /></Suspense>
    </div>
  );
}
