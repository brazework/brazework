import { SIDE_COOKIE } from "@/lib/signup-path";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { copilotEnabled } from "@/lib/copilot";
import { dbFeatures } from "@/lib/db-features";
import { DISMISS_PREFIX } from "@/lib/dismiss";
import { firstSessionStep, type FirstSessionMilestone } from "@/lib/first-session";
import { loadGuide } from "@/lib/guide";
import { needsLinkedin } from "@/lib/linkedin-gate";
import { getViewer } from "@/lib/supabase/server";
import { FirstSession } from "./first-session";
import { HomeBand } from "./home-band";
import { NextMove } from "./next-move";
import { YourResults } from "./your-results";
import { StartChecklist } from "./start-checklist";
import { HomeStream, StreamSkeleton } from "./stream";

export const metadata: Metadata = { title: "Home" };

// Home is the box and your results. The Torch box above this page (components/ember/ask-bar.tsx) is where
// work goes in: a link, a photo or a sentence. Under it, top to bottom: where your record stands
// (home-band.tsx), what needs you (stream.tsx), your results with where each one's proof stands
// (your-results.tsx), and the first-five-minutes list until it's done. What other people are building, and
// the box to post an update to them, are in What's new (communities/feed).

export default function FeedPage({ searchParams }: PageProps<"/feed">) {
  return (
    <div className="mx-auto max-w-3xl xl:max-w-4xl">
      <Suspense fallback={<HomeSkeleton />}>
        <Home searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const FEED_PARAMS = ["tab", "kind", "tag", "sort", "project"];

async function Home({ searchParams }: { searchParams: PageProps<"/feed">["searchParams"] }) {
  const sp = await searchParams;
  // The feed's own links from before it moved (a tag, a tab, a project to post on) open it where it is now.
  const old = new URLSearchParams(FEED_PARAMS.flatMap((k) => (typeof sp[k] === "string" ? [[k, sp[k]]] : [])));
  if (old.size) redirect(`/communities/feed?${old}${old.has("project") ? "#composer" : ""}`);
  const { supabase, user, profile } = await getViewer();
  if (!user || !profile) redirect("/login");
  const { chapters: chaptersOn, milestones: milestonesOn, verification: verificationOn, torchInterviews, torchFlow } = await dbFeatures();
  const torchOn = torchInterviews && torchFlow;
  const [copilotOn, guide, jar, { data: myProjects }, { data: clubRows }, chapterRow, { data: myMilestones }] = await Promise.all([
    copilotEnabled(),
    loadGuide(),
    cookies(),
    // For the first-session card: the build it goes on with, and the clubs that could sign.
    supabase.from("projects").select("id, title").eq("owner_id", user.id).order("updated_at", { ascending: false }).limit(20),
    supabase.from("community_members").select("communities(id, name)").eq("uid", user.id).limit(50),
    // Your chapter (supabase/chapters.sql), the one you joined last: the box shares to it by default.
    chaptersOn ? supabase.from("community_members").select("joined_at, communities!inner(id, name, network_id)").eq("uid", user.id).not("communities.network_id", "is", null).order("joined_at", { ascending: false }).limit(1) : Promise.resolve({ data: [] }),
    // For the first-session card (lib/first-session.ts): has anything been asked yet, or is a draft waiting?
    milestonesOn ? supabase.from("milestones").select(verificationOn ? "id, title, status, project_id, evidence, evidence_items" : "id, title, status, project_id, evidence").eq("owner_id", user.id).order("created_at", { ascending: false }).limit(50) : Promise.resolve({ data: [] }),
  ]);
  type ClubRef = { id: string; name: string };
  const chapterJoin = ((chapterRow.data ?? []) as unknown as { communities: ClubRef | ClubRef[] | null }[])[0]?.communities;
  const chapter: ClubRef | null = (Array.isArray(chapterJoin) ? chapterJoin[0] : chapterJoin) ?? null;
  const clubs = ((clubRows ?? []) as unknown as { communities: ClubRef | ClubRef[] | null }[])
    .flatMap((r) => (Array.isArray(r.communities) ? r.communities : r.communities ? [r.communities] : []))
    .sort((a, b) => a.name.localeCompare(b.name));
  // The first session (Linear BRA-34): until an ask has gone out, the log box's place holds one card that
  // starts the build, logs its first milestone with proof, and asks someone who saw it to sign. With no
  // milestones in this database, it only starts the build (Linear FIX-71).
  const noProjects = !(myProjects ?? []).length;
  // Someone here only to hire (a verified company, nothing of their own yet) opens on their interviews,
  // unless they've picked "Your own side" in the company's menu (lib/signup-path.ts SIDE_COOKIE).
  if (torchOn && noProjects && !clubs.length && jar.get(SIDE_COOKIE)?.value !== "person") {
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
  // Starting the first build is the box's job where Torch is on: a link or a sentence there makes the
  // project and its first result in one go. Without Torch, the first-build box stands in for it.
  const session = firstSession?.step === "build" && copilotOn ? null : firstSession;
  // A working account adds its LinkedIn link before asking a person to sign (Linear FIX-214).
  const askLinkedin = !student && !!firstSession && firstSession.step !== "build" && (await needsLinkedin(supabase));
  // New members get the first-five-minutes checklist until it's done or hidden, but not while the
  // first-session card is up: one next step on the page (docs/design/app.md).
  const startOpen = !firstSession && !jar.has(`${DISMISS_PREFIX}feed-start`) && (guide?.loop ?? []).some((s) => !s.done);
  return (
    <div className="flex flex-col gap-6 sm:gap-7">
      {/* Where your record stands, in one sentence (the page's heading). */}
      {/* The hero's own height while it loads (forge band + balance + line), so nothing below jumps. */}
      <Suspense fallback={<div className="h-[33rem] shimmer rounded-3xl sm:h-[31rem]" aria-hidden="true" />}><HomeBand first={profile.first_name} quiet={noProjects} /></Suspense>
      {/* Always mounted: once an ask is sent there is no next step, and the card still has to say it was sent. */}
      <div id="first-session" className="scroll-mt-24 empty:hidden"><FirstSession state={session} first={profile.first_name} chapter={chapter?.name} student={student} field={profile.field} clubs={clubs} askLinkedin={askLinkedin} /></div>
      {!session && <Suspense fallback={null}><NextMove /></Suspense>}
      <Suspense fallback={<StreamSkeleton />}><HomeStream firstSession={!!firstSession} /></Suspense>
      <Suspense fallback={null}><YourResults /></Suspense>
      {/* While the first-session card is up it is the next step, so the checklist waits. */}
      {startOpen && <StartChecklist steps={guide?.loop ?? []} />}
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
