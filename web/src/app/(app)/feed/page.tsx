import { SIDE_COOKIE } from "@/lib/signup-path";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { copilotEnabled } from "@/lib/copilot";
import { dbFeatures } from "@/lib/db-features";
import { DISMISS_PREFIX } from "@/lib/dismiss";
import { firstSessionStep, type FirstSessionMilestone } from "@/lib/first-session";
import { loadGuide } from "@/lib/guide";
import { needsLinkedin } from "@/lib/linkedin-gate";
import { avatarSrc } from "@/lib/media";
import { getViewer } from "@/lib/supabase/server";
import { Composer } from "./composer";
import { FirstSession } from "./first-session";
import { HomeBand } from "./home-band";
import { FeedRail } from "./rail";
import { RecordWeek } from "./record-week";
import { StartChecklist } from "./start-checklist";
import { HomeStream, StreamSkeleton } from "./stream";
import { CommunityFeed } from "./community";
import { HomePulse } from "./pulse";
import { Orb } from "@/components/landing/orb";

export const metadata: Metadata = { title: "Home" };

// Home answers one question: what needs me? (BRA-13, docs/product-audit-2026-12.md.)
// Desk redesign (2026-11-30): one sentence for where you stand (no card), one box to log work (with,
// until you've connected one, a line about logging from your AI tool), what needs you, your record
// this week with each item's proof state (record-week.tsx), then the community feed (community.tsx:
// For you, Latest, Following, Clubs; your own new posts show there first). Nothing says the same
// thing twice: the goal is part of the sentence, the streak is the rail's, your clubs' signed work
// is in the feed.
// Before the desk redesign, top to bottom:
// where your record stands (home-band.tsx), your first project if you have none, the first-five-minutes
// checklist, then what needs you (stream.tsx: drafts your tools left, signatures to give, work your
// clubs' officers signed this week), the box to post an update on your work, and your own latest
// updates, so what you just posted is right there.
// There's no social feed any more: no For you, Latest, Following, Clubs or My chapter tabs, no ranked
// stream, no Discover strips, no Trending and news. An update feed without proof is what LinkedIn
// already does well (docs/strategy.md). Club posts live on the club's page, project updates on the
// project, and every post keeps its own page (/post/<id>).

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
  const { media: mediaEnabled, mentions: mentionsEnabled, videoCaptions: captionsEnabled, chapters: chaptersOn, mcp: mcpOn, milestones: milestonesOn, verification: verificationOn, torchInterviews, torchFlow } = await dbFeatures();
  const torchOn = torchInterviews && torchFlow;
  const [copilotOn, guide, jar, { data: myProjects }, { data: clubRows }, chapterRow, tokens, { data: myMilestones }] = await Promise.all([
    copilotEnabled(),
    loadGuide(),
    cookies(),
    // For the box: "Which project?" (latest first) and the clubs an update can also go to.
    supabase.from("projects").select("id, title").eq("owner_id", user.id).order("updated_at", { ascending: false }).limit(20),
    supabase.from("community_members").select("communities(id, name)").eq("uid", user.id).limit(50),
    // Your chapter (supabase/chapters.sql), the one you joined last: the box shares to it by default.
    chaptersOn ? supabase.from("community_members").select("joined_at, communities!inner(id, name, network_id)").eq("uid", user.id).not("communities.network_id", "is", null).order("joined_at", { ascending: false }).limit(1) : Promise.resolve({ data: [] }),
    // Has this member connected an AI tool yet (supabase/mcp.sql)? If not, a line under the box says they can.
    mcpOn ? supabase.from("api_tokens").select("id", { count: "exact", head: true }).is("revoked_at", null) : Promise.resolve({ count: 1 }),
    // For the first-session card (lib/first-session.ts): has anything been asked yet, or is a draft waiting?
    milestonesOn ? supabase.from("milestones").select(verificationOn ? "id, title, status, project_id, evidence, evidence_items" : "id, title, status, project_id, evidence").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(50) : Promise.resolve({ data: [] }),
  ]);
  const noAiTool = (tokens.count ?? 1) === 0;
  type ClubRef = { id: string; name: string };
  const chapterJoin = ((chapterRow.data ?? []) as unknown as { communities: ClubRef | ClubRef[] | null }[])[0]?.communities;
  const chapter: ClubRef | null = (Array.isArray(chapterJoin) ? chapterJoin[0] : chapterJoin) ?? null;
  const composeClubs = ((clubRows ?? []) as unknown as { communities: ClubRef | ClubRef[] | null }[])
    .flatMap((r) => (Array.isArray(r.communities) ? r.communities : r.communities ? [r.communities] : []))
    .sort((a, b) => a.name.localeCompare(b.name));
  // The first session (Linear BRA-34): until an ask has gone out, the log box's place holds one card that
  // starts the build, logs its first milestone with proof, and asks someone who saw it to sign. With no
  // milestones in this database, it only starts the build (Linear FIX-71).
  const noProjects = !(myProjects ?? []).length;
  // Someone here only to hire (a verified company, nothing of their own yet) opens on their interviews,
  // unless they've picked "Your own side" in the company's menu (lib/signup-path.ts SIDE_COOKIE).
  if (torchOn && noProjects && !composeClubs.length && jar.get(SIDE_COOKIE)?.value !== "person") {
    const { data: runs } = await supabase.from("organization_admins").select("organizations!inner(type, verification_status)").eq("uid", user.id).eq("organizations.type", "company").eq("organizations.verification_status", "verified").limit(1);
    if (runs?.length) redirect("/employers/roles");
  }
  const student = profile.account_type !== "professional";
  type MsRow = { id: string; title: string; status: string; project_id: string; evidence: string | null; evidence_items?: unknown[] | null };
  const firstSession = milestonesOn
    ? firstSessionStep({
        projects: (myProjects ?? []) as { id: string; title: string }[],
        milestones: ((myMilestones ?? []) as unknown as MsRow[]).map((m): FirstSessionMilestone => ({ id: m.id, title: m.title, status: m.status, project_id: m.project_id, evidence: m.evidence ?? "", items: Array.isArray(m.evidence_items) ? m.evidence_items.length : 0 })),
        dismissed: jar.has(`${DISMISS_PREFIX}first-session`),
      })
    : noProjects ? { step: "build" as const } : null;
  // A working account adds its LinkedIn link before asking a person to sign (Linear FIX-214).
  const askLinkedin = !student && !!firstSession && firstSession.step !== "build" && (await needsLinkedin(supabase));
  // New members get the first-five-minutes checklist until it's done or hidden, but not while the
  // first-session card is up: one next step on the page (docs/design/app.md).
  const startOpen = !firstSession && !jar.has(`${DISMISS_PREFIX}feed-start`) && (guide?.loop ?? []).some((s) => !s.done);
  const ledClub = guide?.clubs[0] ? { id: guide.clubs[0].id, name: guide.clubs[0].name } : null;
  const composer = <div id="composer" data-tour="composer" className="scroll-mt-24"><Composer first={profile.first_name} last={profile.last_name} interests={interests} userId={user.id} mediaEnabled={mediaEnabled} captionsEnabled={captionsEnabled} avatarSrc={avatarSrc(profile)} copilot={copilotOn} mentionsEnabled={mentionsEnabled} club={ledClub} next={null} projects={(myProjects ?? []) as { id: string; title: string }[]} clubs={composeClubs} defaultShareTo={chapter?.id} initialProject={typeof sp.project === "string" ? sp.project : undefined} /></div>;


  return (
    <div className="flex flex-col gap-6 sm:gap-7">
      {/* Where your record stands, in one sentence (the page's heading). */}
      {/* The hero's own height while it loads (forge band + balance + line), so nothing below jumps. */}
      <Suspense fallback={<div className="h-[33rem] shimmer rounded-3xl sm:h-[31rem]" aria-hidden="true" />}><HomeBand first={profile.first_name} quiet={noProjects} /></Suspense>
      {/* While the first-session card is up it is the next step, so the checklist waits. */}
      {startOpen && <StartChecklist steps={guide?.loop ?? []} />}
      {/* The one place to log work. */}
      <section aria-labelledby="your-updates" className="-mt-1">
        <h2 id="your-updates" className="sr-only">Post an update</h2>
        {/* The first-session card: the box itself until there's a project (posting a tap away), then above the log box until the first ask. */}
        <div id="first-session" data-tour="composer" className="scroll-mt-24"><FirstSession state={firstSession} first={profile.first_name} chapter={chapter?.name} student={student} field={profile.field} clubs={composeClubs} askLinkedin={askLinkedin}>{composer}</FirstSession></div>
        {noAiTool && !firstSession && (
          <Link href="/settings/tools" className="mt-2 flex items-center gap-2 px-1 text-xs text-muted transition hover:text-text">
            <Orb tone="auto" className="size-4 shrink-0" />
            <span>Log from Claude, Cursor or Codex too. It drafts the update and waits for your yes.</span>
            <span className="ml-auto shrink-0 font-medium text-text">Connect →</span>
          </Link>
        )}
      </section>
      <Suspense fallback={<StreamSkeleton />}><HomeStream firstSession={!!firstSession} /></Suspense>
      <Suspense fallback={null}><RecordWeek /></Suspense>
      {/* Who else is building, so Home never feels empty (pulse.tsx). */}
      <Suspense fallback={null}><HomePulse /></Suspense>
      <Suspense fallback={<div className="h-64 shimmer rounded-2xl" aria-hidden="true" />}><CommunityFeed sp={sp} /></Suspense>
    </div>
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
