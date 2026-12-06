import { githubConfig } from "@/lib/github-app";
import { canUse } from "@/lib/plans";
import type { Metadata } from "next";
import { ReportLink } from "@/components/report/report-dialog";
import { BarChart3, Briefcase, ClipboardList, Eye, FileText, FolderGit2, Lock, MapPin, MessageSquare, Trophy } from "lucide-react";
import { MoreMenu } from "@/components/app/more-menu";
import { RecordCard } from "@/components/profile/record-card";
import { buildTimeline, signedRecordMilestones } from "@/lib/record-timeline";
import { buildYears } from "@/lib/record-years";
import { goalTitle } from "@/lib/goals";
import { CommunityBadge } from "../../communities/_components/badge";
import { requestTime } from "@/lib/forge";
import { RecordCurve } from "@/components/app/record-curve";
import { weeklySigned } from "@/lib/school-analytics";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ConfidentialWork } from "./confidential-work";
import { CopyLink } from "@/components/app/copy-link";
import { signersFor, type MemberRow } from "@/lib/signers";
import { GoalCard, GoalLine } from "@/components/app/goal-card";
import { loadGoal, loadRecord } from "@/lib/goal-load";
import { EmptyState, Skeleton } from "@/components/app/page-ui";
import { PlaceBar, Properties, PropertyGroup, btnCls, btnPrimaryCls } from "@/components/app/workspace";
import { Ember } from "@/components/ember/ember";
import { MemberFaces } from "@/components/network/member-faces";
import { classOf, openToLabel, type ProfileLink } from "@/lib/profile-meta";
import { ExtrasCard } from "./extras-client";
import { studyProof } from "@/lib/study";
import { ProfileStrength, ProofTimeline, SharedContext, type ProofItem, type Step } from "./profile-parts";
import { SwitchTabs } from "@/components/app/switch-tabs";
import { ConnectButtons } from "@/components/network/connect-buttons";
import { getNetworkCounts, getRelationship } from "@/components/network/queries";
import { type Post, type Profile } from "@/lib/forge";
import { recordProfileView } from "@/lib/network";
import { ShareProfileVisit } from "./share-profile-visit";
import { dbFeatures, postSelect, milestoneCols } from "@/lib/db-features";
import { getViewer } from "@/lib/supabase/server";
import { cardReplies } from "@/lib/card-replies";
import { cookies } from "next/headers";
import { DISMISS_PREFIX } from "@/lib/dismiss";
import { copilotEnabled } from "@/lib/copilot";
import { PostCard } from "../../feed/post-card";
import { PeopleStrip } from "../../feed/discover";
import { StripSkeleton } from "@/components/app/discover-cards";
import { CoverBanner, ProfilePhoto } from "@/components/media/profile-media";
import { avatarSrc } from "@/lib/media";
import { OnlineLabel, WithPresence } from "@/components/presence/presence";
import { EditProfile, ProjectEditor, ProjectGrid, type ProjectView } from "./profile-client";
import type { Club, Milestone } from "./milestones";
import { FirstMilestoneWelcome } from "./welcome";
import { ProofGraphCard } from "@/components/profile/proof-graph";
import { ProofGraphShare } from "@/components/profile/proof-graph-share";
import type { GraphMilestone } from "@/lib/proof-graph";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage({ params, searchParams }: PageProps<"/u/[id]">) {
  return (
    <div className="mx-auto max-w-3xl lg:max-w-6xl">
      <Suspense fallback={<ProfileSkeleton />}>
        <ProfileView params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type ClubRow = { role: string; communities: (Club & { logo_path?: string; accent?: string }) | null };

async function ProfileView({ params, searchParams }: { params: PageProps<"/u/[id]">["params"]; searchParams: PageProps<"/u/[id]">["searchParams"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user, profile: me } = await getViewer();
  if (!user) redirect("/login");
  const own = user.id === id;
  // "Preview" (?view=visitor, Linear FIX-21): your own profile the way another member sees it, without
  // the owner's tools and with private or unverified work left out. Nothing is recorded as a view.
  const sp = await searchParams;
  const preview = own && sp.view === "visitor";
  const mine = own && !preview;
  const hideStrength = mine && (await cookies()).has(`${DISMISS_PREFIX}profile-strength`);
  const f = await dbFeatures();
  const { milestones: msOn, projectTools: stackOn, profileExtras: extrasOn } = f;
  const clubCols = `id, name${f.clubProfile ? ", logo_path, accent" : ""}`;

  // Goals (supabase/goals.sql): theirs if it's visible (row-level security decides), and, on your own
  // profile, the record your path is built from.
  const goalP = f.goals ? loadGoal(supabase, id) : Promise.resolve(null);
  const recordP = f.goals && mine ? loadRecord(supabase, id) : Promise.resolve(null);

  // Everything that only needs the profile's id, at once (one round of requests, not seven).
  const [pr, rel, counts, postsRes, projectsRes, msRes, theirClubs, followRows, myClubRows, myFollows, , copilotOn] = await Promise.all([
    supabase.from("profiles").select(`id, first_name, last_name, account_type, headline, bio, field, interests, onboarded, created_at${f.media ? ", avatar_path, cover_path" : ""}${extrasOn ? ", open_to, links, location" : ""}${f.gradYear ? ", grad_year" : ""}`).eq("id", id).maybeSingle(),
    own ? Promise.resolve(null) : getRelationship(id),
    getNetworkCounts(id),
    supabase.from("posts").select(await postSelect()).eq("author_id", id).is("community_id", null).order("created_at", { ascending: false }).limit(50),
    supabase.from("projects").select(`id, title, summary, status, year, tags, private, updated_at${stackOn ? ", tools" : ""}${f.clubProjects ? ", club:communities(id, name)" : ""}`).eq("owner_id", id).order("created_at", { ascending: false }).limit(100),
    // Milestones (supabase/milestones.sql): others only get verified ones back, the owner gets all of theirs.
    msOn ? supabase.from("milestones").select(await milestoneCols()).eq("owner_id", id).order("achieved_on", { ascending: false }).limit(300) : Promise.resolve({ data: [] }),
    supabase.from("community_members").select(`role, communities!inner(${clubCols})`).eq("uid", id).neq("communities.type", "class").limit(12),
    supabase.from("follows").select("follower, follower_info").eq("target", id).order("created_at", { ascending: false }).limit(5),
    supabase.from("community_members").select("communities(id, name)").eq("uid", user.id).limit(50),
    own ? Promise.resolve({ data: [] }) : supabase.from("follows").select("target").eq("follower", user.id).limit(500),
    own || f.profileViewSharing ? Promise.resolve() : recordProfileView(id),
    own ? copilotEnabled() : Promise.resolve(false),
  ]);
  if (!pr.data) notFound();
  const p = pr.data as unknown as Profile & { open_to?: string[]; links?: ProfileLink[]; location?: string; grad_year?: number | null };
  const mediaOn = f.media;

  const posts = (postsRes.data ?? []) as unknown as Post[];
  // Club projects they build on (supabase/club-projects.sql): teammates and project admins get them on
  // their own record, marked "with <club>". They don't run them, so no edit controls here.
  type Row = Omit<ProjectView, "details" | "link"> & { tools?: string[] };
  const teamRes = f.clubProjects
    ? await supabase.from("project_members").select(`role, projects!inner(id, title, summary, status, year, tags, private, updated_at, owner_id, community_id${stackOn ? ", tools" : ""}, club:communities(id, name))`).eq("uid", id).in("role", ["admin", "member"]).not("projects.community_id", "is", null).limit(100)
    : { data: [] };
  const teamRows: Row[] = ((teamRes.data ?? []) as unknown as { projects: (Row & { owner_id: string; community_id?: string }) | null }[])
    .flatMap((r) => (r.projects && r.projects.owner_id !== id ? [{ ...r.projects, canEdit: false }] : []));
  const projectRows = [...((projectsRes.data ?? []) as unknown as Row[]), ...teamRows].filter((r) => !preview || !r.private);
  const following = ((myFollows.data ?? []) as { target: string }[]).map((r) => r.target).filter((t) => t !== id);
  // Second round: what depends on the first (your likes on these posts, project write-ups, mutual follows).
  const [likesRes, detailsRes, mutualRes, winsRes, replies] = await Promise.all([
    posts.length ? supabase.from("likes").select("post_id").eq("user_id", user.id).in("post_id", posts.map((x) => x.id)) : Promise.resolve({ data: [] }),
    projectRows.length ? supabase.from("project_details").select(f.projectSpecs ? "project_id, details, link, specs" : "project_id, details, link").in("project_id", projectRows.map((x) => x.id)) : Promise.resolve({ data: [] }),
    following.length ? supabase.from("follows").select("follower, follower_info", { count: "exact" }).eq("target", id).in("follower", following.slice(0, 300)).limit(2) : Promise.resolve({ data: [], count: 0 }),
    // Challenge placements (supabase/challenges.sql): public once the sponsor announces winners.
    f.challenges ? supabase.from("challenge_entries").select("challenge_id, placement, challenges(title, status, organizations(name))").eq("uid", id).not("placement", "is", null).limit(20) : Promise.resolve({ data: [] }),
    // The latest comments under each post, so they can be liked, replied to, edited and deleted here too.
    cardReplies(supabase, user.id, posts.map((x) => x.id)),
  ]);
  const viewer = { id: user.id, first: me?.first_name ?? "", last: me?.last_name ?? "" };
  type Win = { challenge_id: string; placement: number; challenges: { title: string; status: string; organizations: { name: string } | null } | null };
  const wins = ((winsRes.data ?? []) as unknown as Win[]).filter((w) => w.challenges?.status === "closed").sort((a, b) => a.placement - b.placement);
  // Their LinkedIn, only if they chose to show it (supabase/linkedin-public.sql); an error before that step runs.
  const [goal, record, liRes] = await Promise.all([goalP, recordP, supabase.rpc("profile_linkedin", { p_id: id })]);
  const linkedinUrl = !liRes.error && typeof liRes.data === "string" && liRes.data.startsWith("https://www.linkedin.com/in/") ? liRes.data : null;
  const liked = new Set(((likesRes.data ?? []) as { post_id: string }[]).map((l) => l.post_id));
  const details = new Map(((detailsRes.data ?? []) as unknown as { project_id: string; details: string; link: string; specs?: { label: string; value: string }[] }[]).map((d) => [d.project_id, d]));
  const byId = Object.fromEntries(projectRows.map((r) => [r.id, r]));
  const ms = ((msRes.data ?? []) as unknown as Milestone[]).filter((m) => !preview || (m.status === "verified" && !m.private));
  const flat = <T,>(rows: { communities: T | T[] | null }[]) => rows.flatMap((r) => (Array.isArray(r.communities) ? r.communities : r.communities ? [r.communities] : []));
  const myClubsBare: Club[] = flat((myClubRows.data ?? []) as unknown as { communities: Club | Club[] | null }[]);
  // On your own profile: who could sign your work in each club (its officers, not you), so the ask
  // form can say so up front (lib/signers.ts).
  const officers = mine && myClubsBare.length
    ? await supabase.from("community_members").select("community_id, uid, role, first_name, last_name").in("community_id", myClubsBare.map((c) => c.id)).in("role", ["moderator", "admin", "owner"]).limit(500)
    : { data: [] };
  const signers = signersFor((officers.data ?? []) as MemberRow[], user.id);
  const myClubs: Club[] = mine ? myClubsBare.map((c) => ({ ...c, signers: signers.get(c.id) ?? [] })) : myClubsBare;
  const clubs = ((theirClubs.data ?? []) as unknown as ClubRow[]).filter((r) => r.communities).map((r) => ({ ...r.communities!, role: r.role }));
  const projects: ProjectView[] = projectRows.map((r) => ({ ...r, details: details.get(r.id)?.details ?? null, link: details.get(r.id)?.link ?? null, specs: details.get(r.id)?.specs ?? [], milestones: msOn && (own || !r.private) ? ms.filter((m) => m.project_id === r.id) : undefined }));
  // Proof shows work on public projects (and your own private ones, to you), like the feed and résumé.
  const titles = new Map(projectRows.filter((r) => mine || !r.private).map((r) => [r.id, r.title]));
  // Work verified in a class (supabase/school-portal.sql) says its term too: "ME 410 · Capstone Design · Fall 2026".
  const signedIn = [...new Set(ms.filter((m) => m.status === "verified" && m.community_id).map((m) => m.community_id as string))];
  const { data: classRows } = signedIn.length && f.schoolPortal ? await supabase.from("communities").select("id, term").eq("type", "class").in("id", signedIn) : { data: [] };
  const classIds = new Set(((classRows ?? []) as { id: string }[]).map((c) => c.id));
  const termOf = new Map(((classRows ?? []) as { id: string; term: string }[]).filter((c) => c.term).map((c) => [c.id, c.term]));
  const where = (m: { community_id: string | null; community_name: string }) => (m.community_id && termOf.has(m.community_id) ? `${m.community_name} · ${termOf.get(m.community_id)}` : m.community_name);
  const signedForRecord = signedRecordMilestones(ms, titles);
  const proofBase: ProofItem[] = signedForRecord.map((m) => ({ id: m.id, title: m.title, detail: m.detail, achieved_on: m.achieved_on, community_id: m.community_id, community_name: where(m), reviewer_name: m.reviewer_name, vouched_by: m.vouched_by, reviewer_role: m.reviewer_role, in_class: !!m.community_id && classIds.has(m.community_id), reviewed_at: m.reviewed_at, private: m.private, project_private: byId[m.project_id] ? !!byId[m.project_id].private : true, project: { id: m.project_id, title: titles.get(m.project_id)! } }));
  // Pro sign-offs (supabase/pro-verification.sql): an engineer's name, title, employer and note. Work
  // they signed comes first: Pro-verified, then club-verified (Linear FIX-72).
  type ProRow = { milestone_id: string; reviewer_name: string; reviewer_title: string; employer_name: string; note: string; created_at: string };
  const { data: proRows } = f.proVerification && proofBase.length ? await supabase.from("pro_reviews").select("milestone_id, reviewer_name, reviewer_title, employer_name, note, created_at").in("milestone_id", proofBase.map((m) => m.id)).order("created_at", { ascending: true }).limit(200) : { data: [] };
  const proBy = new Map<string, ProofItem["pro"]>();
  for (const r of (proRows ?? []) as ProRow[]) proBy.set(r.milestone_id, [...(proBy.get(r.milestone_id) ?? []), { name: r.reviewer_name, title: r.reviewer_title, employer: r.employer_name, note: r.note, at: r.created_at }]);
  const proof: ProofItem[] = proofBase.map((m) => ({ ...m, pro: proBy.get(m.id) })).sort((a, b) => Number(Boolean(b.pro?.length)) - Number(Boolean(a.pro?.length)));
  // The proof graph (lib/proof-graph.ts): who signed their work and where those people are from. Only
  // public, signed work, for everyone (the owner too), so it's the same picture a shared link shows.
  // A milestone whose project isn't loaded here counts as private and stays out.
  const graphMs: GraphMilestone[] = ms.filter((m) => m.status === "verified").map((m) => ({
    id: m.id, title: m.title, achieved_on: m.achieved_on, status: m.status, private: m.private,
    project: { id: m.project_id, title: byId[m.project_id]?.title ?? "", private: byId[m.project_id] ? byId[m.project_id].private : true },
    reviewer_name: m.reviewer_name, reviewer_role: m.reviewer_role, vouched_by: m.vouched_by,
    community_id: m.community_id, community_name: m.community_name, community_kind: m.community_id && termOf.has(m.community_id) ? "class" : "club",
    pro: proBy.get(m.id)?.map((r) => ({ name: r.name, title: r.title, employer: r.employer })),
  }));
  // Your share link, if you've shared your graph (supabase/proof-graph.sql; row-level security: yours only).
  const { data: graphShare } = mine && f.proofGraph ? await supabase.from("proof_graph_shares").select("token").eq("owner_id", user.id).maybeSingle() : { data: null };
  // Study groups they led, as the members confirmed it (supabase/study-groups.sql).
  const { data: ledRows } = f.studyGroups ? await supabase.from("study_leads").select("community_id, leader, confirmed_by, created_at, communities(name, course, term)").eq("leader", id).limit(500) : { data: [] };
  const led = studyProof((ledRows ?? []) as unknown as Parameters<typeof studyProof>[0]);
  // The clubs behind the proof (vouched-for milestones have no club, so they're not counted here).
  const verifiedBy = [...proof.filter((m): m is ProofItem & { community_id: string } => !!m.community_id).reduce((acc, m) => acc.set(m.community_id, { name: m.community_name, n: (acc.get(m.community_id)?.n ?? 0) + 1 }), new Map<string, { name: string; n: number }>())].sort((a, b) => b[1].n - a[1].n);

  const name = `${p.first_name} ${p.last_name}`.trim();
  // Who signed, for the ledger's first cell: clubs first, then the people who signed outside one.
  const signerNames = [...new Set([...verifiedBy.map(([, v]) => v.name), ...proof.filter((m) => !m.community_id).map((m) => m.vouched_by || m.reviewer_name)].filter(Boolean))].slice(0, 2);
  const joined = new Date(p.created_at).toLocaleDateString("en-US", { month: "long", year: "numeric" });
  const openTo = p.open_to ?? [];
  const links = p.links ?? [];
  const waiting = ms.filter((m) => m.status === "pending").length;
  // Backed by GitHub with nobody asked to sign (supabase/backed.sql): its own count, in its own colour.
  const isBacked = (m: Milestone) => (Array.isArray(m.milestone_backings) ? m.milestone_backings.length > 0 : !!m.milestone_backings);
  const backedCount = ms.filter((m) => m.status === "logged" && isBacked(m)).length;
  // The record over time (lib/record-timeline.ts): projects as lanes, signed work on its dates. Built
  // from what this viewer may see: visitors get public projects and verified work only.
  const timeline = msOn ? buildTimeline({ now: requestTime(), own: mine, projects: projectRows.filter((r) => mine || !r.private), milestones: ms.map((m) => ({ ...m, backed: isBacked(m) })), posts }) : null;
  // The record by year (lib/record-years.ts), once it reaches past what the 12-month chart draws. The
  // same rows and the same rule on who sees what.
  const recordYears = msOn ? buildYears({ now: requestTime(), own: mine, projects: projectRows.filter((r) => mine || !r.private), milestones: ms.map((m) => ({ ...m, backed: isBacked(m) })) }) : null;
  // Your goal, on your own chart (visitors see it in the header line instead).
  const goalText = goal && goal.status === "active" ? goalTitle(goal) : null;
  const followers = ((followRows.data ?? []) as { follower: string; follower_info: { firstName?: string; lastName?: string } }[]).map((x) => ({ id: x.follower, first: x.follower_info?.firstName ?? "", last: x.follower_info?.lastName ?? "" }));
  const mutual = ((mutualRes.data ?? []) as { follower_info: { firstName?: string; lastName?: string } }[]).map((x) => `${x.follower_info?.firstName ?? ""} ${x.follower_info?.lastName ?? ""}`.trim());
  const mutualCount = (mutualRes as { count?: number | null }).count ?? mutual.length;
  const sharedClubs = own ? [] : clubs.filter((c) => myClubs.some((m) => m.id === c.id));
  // Now building: their most recently updated project that's still in progress (public, unless it's you).
  // Skills from their work: the tools across their projects, most used first.
  const skills = [...projectRows.flatMap((x) => x.tools ?? []).reduce((m, t) => m.set(t, (m.get(t) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]).slice(0, 12);
  const steps: Step[] = [
    ...(mediaOn ? [{ done: !!p.avatar_path, label: "Add a profile photo", href: "#top" }] : []),
    { done: !!p.headline, label: "Write a headline", href: "#edit-profile" },
    { done: !!p.bio, label: "Add a short bio", href: "#edit-profile" },
    { done: projects.length > 0, label: "Add a project", href: "#projects" },
    ...(stackOn ? [{ done: projectRows.some((x) => (x.tools ?? []).length > 0), label: "Say what you built with", href: "#projects" }] : []),
    ...(msOn ? [{ done: proof.length > 0, label: "Get a milestone verified", href: "#proof" }] : []),
    ...(extrasOn ? [{ done: openTo.length > 0, label: "Say what you're open to", href: "#open-to" }, { done: links.length > 0, label: "Add your GitHub or a link", href: "#open-to" }] : []),
    { done: clubs.length > 0, label: "Join a club", href: "/communities?tab=discover" },
    { done: posts.length > 0, label: "Share your first post", href: "/feed#composer" },
  ];

  return (
    <div id="top" className="scroll-mt-24">
      {!own && f.profileViewSharing && <ShareProfileVisit key={p.id} profileId={p.id} />}
      {/* Record redesign (2026-11-30, Linear and Mercury in spirit): no banner. One slim bar says where
          you are, the person sits in one compact row, and their proof reads as a ledger. */}
      <PlaceBar
        place="record" label="Record"
        crumbs={mine ? [] : [{ label: preview ? "Preview as a visitor" : name || "Member" }]}
        tabs={mine ? [{ id: "profile", label: "Profile", href: "/profile" }, { id: "analytics", label: "Progress", href: "/dashboard" }] : undefined}
        active="profile"
        actions={
          <div data-tour={mine ? "share" : undefined} className="flex flex-wrap items-center gap-1.5">
            <CopyLink path={`/u/${p.id}`} label="Share" className="h-8 rounded-md px-2.5 text-[13px] font-medium [&_svg]:size-3.5" />
            <Link href={`/u/${p.id}/resume`} className={btnCls}><FileText /> Résumé</Link>
            {mine ? (
              <>
                <EditProfile headline={p.headline} bio={p.bio} />
                <MoreMenu tour="analytics" label="More profile actions" items={[
                  { href: "/dashboard", label: "Dashboard", icon: <BarChart3 /> },
                  { href: `/u/${p.id}?view=visitor`, label: "Preview as a visitor", icon: <Eye /> },
                  // The review packet (lib/review-packet.ts): your signed work over a period, for a performance review.
                  ...(canUse("reviewPacket", user) ? [{ href: `/u/${p.id}/review`, label: "Review packet", icon: <ClipboardList /> }] : []),
                ]} />
              </>
            ) : preview ? (
              <Link href={`/u/${p.id}`} className={btnPrimaryCls}>Done previewing</Link>
            ) : null}
          </div>
        }
      />
      {mine && sp.welcome === "1" && <FirstMilestoneWelcome supabase={supabase} userId={user.id} milestone={typeof sp.result === "string" ? ms.find((m) => m.id === sp.result) : ms[0]} student={p.account_type === "student"} />}
      {preview && (
        <p role="status" className="mb-4 flex items-start gap-2 rounded-xl border border-line bg-surface-2/70 px-4 py-2.5 text-[13px] text-text-2">
          <Eye className="mt-0.5 size-4 shrink-0" /> This is how other members see your profile. Private projects, private milestones and anything not yet verified are left out.
        </p>
      )}

      {/* The banner (sleek pass, 2026-11-30): a slim cover photo, or a soft surface until there is one,
          with the person's photo on its edge. Yours has Add a cover / Change cover. */}
      <div>
        <CoverBanner path={p.cover_path} editable={mine && mediaOn} userId={user.id} className="h-20 sm:h-28" />
        <div className="relative z-10 -mt-9 px-4 sm:px-5">
          <span className="inline-flex rounded-full ring-4 ring-bg">
            <WithPresence id={p.id} dot="size-3.5 ring-2"><ProfilePhoto path={p.avatar_path} first={p.first_name} last={p.last_name} editable={mine && mediaOn} userId={user.id} size={68} /></WithPresence>
          </span>
        </div>
      </div>

      {/* Who: name, headline, one line of facts. Connect or message on the right. */}
      <header className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-[1.5rem] leading-tight font-semibold tracking-[-0.025em]">{name || "Brazework member"}</h1>
            <OnlineLabel id={p.id} />
            {openTo.length > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[color-mix(in_oklab,var(--ok)_10%,transparent)] px-2 text-[12px] leading-6 font-medium text-ok">
                <Briefcase className="size-3.5" aria-hidden="true" /> Open to {openTo.map(openToLabel).join(", ").toLowerCase()}
              </span>
            )}
          </div>
          {p.headline && <p className="mt-0.5 text-[15px] text-text-2">{p.headline}</p>}
          <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-muted">
            {p.account_type === "student" ? "Student" : "Professional"}
            {p.grad_year && <> · {classOf(p.grad_year)}</>}
            {p.field && <> · {p.field}</>}
            {p.location && <> · <MapPin className="size-3.5" /> {p.location}</>}
            <> · Joined {joined}</>
            {linkedinUrl ? (
              <> · <a href={linkedinUrl} target="_blank" rel="noopener noreferrer me" data-linkedin className="inline-flex items-center gap-1 font-medium text-text-2 transition hover:text-text hover:underline"><LinkedinMark /> LinkedIn</a></>
            ) : mine && !liRes.error ? (
              <> · <Link href="/settings#profile" className="inline-flex items-center gap-1 transition hover:text-text"><LinkedinMark /> Show your LinkedIn</Link></>
            ) : null}
            {!own && <ReportLink kind="person" id={p.id} label={name || "this member"} className="ml-2" />}
          </p>
          {goal && !mine && <div className="mt-2"><GoalLine goal={goal} /></div>}
          <div id="about" className="scroll-mt-24">
            {p.bio ? <p className="mt-3 max-w-2xl text-[14px] leading-relaxed whitespace-pre-wrap text-text-2">{p.bio}</p> : mine && <p className="mt-3 text-[13px] text-muted">Add a short bio so people know what you work on.</p>}
          </div>
        </div>
        {!own && !preview && rel && <div className="shrink-0"><ConnectButtons personId={p.id} firstName={p.first_name} relationship={rel} /></div>}
      </header>

      {/* BRA-84: the record as a balance, the same card as Home's (components/app/record-curve.tsx):
          what's signed in large light type, twelve weeks of it as a line you can scrub, what waits, and
          the rest of the record (projects, posts, GitHub) as quiet pills that open their place. */}
      {msOn ? (
        <RecordCurve className="mt-7" ghost={mine} weeks={weeklySigned(signedForRecord.map((m) => m.reviewed_at), requestTime())}
          total={proof.length + led.length} waiting={mine ? waiting : 0}
          label={mine ? "Signed results on your record" : "Signed results"}
          note={signerNames.length ? `Signed by ${signerNames.join(", ")}` : mine ? (waiting ? `${waiting} waiting to be signed` : "Ask someone who saw your work to sign it") : undefined}
          actions={<>
            <Link href={mine ? "/projects" : "#projects"} className={recordPill}><FolderGit2 className="size-4" /> {projects.length} project{projects.length === 1 ? "" : "s"}</Link>
            <Link href="#posts" className={recordPill}>{posts.length} post{posts.length === 1 ? "" : "s"}</Link>
            {backedCount > 0 && <Link href="#projects" className={recordPill}>{backedCount} backed by GitHub</Link>}
            {mine && record && <Link href="/dashboard" className={recordPill}>{record.looked ?? 0} looked this month</Link>}
          </>} />
      ) : null}
      {wins.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Challenge wins">
          {wins.slice(0, 3).map((w) => (
            <Link key={w.challenge_id} href={`/challenges/${w.challenge_id}`} title={w.challenges?.title} className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-line bg-surface px-2 text-[12px] leading-6 font-medium transition hover:bg-hover">
              <Trophy className="size-3.5 shrink-0" /> <span className="truncate">{["1st", "2nd", "3rd"][w.placement - 1]} · {w.challenges?.organizations?.name ?? "Sponsor"} challenge</span>
            </Link>
          ))}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-w-0 flex-col gap-4">
          {/* Proof leads: the work someone signed comes before everything else on the page. */}
          {/* The record as one card: the last twelve months, or by year (components/profile/record-card.tsx). */}
          {(timeline || recordYears) && <RecordCard timeline={timeline} years={recordYears} own={mine} goal={mine ? goalText : null} ember={!!copilotOn} />}
          {msOn && <div id="proof" data-tour="proof" className="scroll-mt-24"><ProofTimeline items={proof} own={mine} led={led} /></div>}
          {/* Who stands behind the work, as a picture, with the same facts as a list (BRA-11). */}
          {msOn && <ProofGraphCard member={{ id: p.id, name, photo: avatarSrc(p) }} milestones={graphMs} own={mine} action={mine && f.proofGraph ? <ProofGraphShare token={(graphShare as { token?: string } | null)?.token ?? null} /> : undefined} />}
          {/* Projects, with their milestones, straight after the proof (they sat below everything else). */}
          <section id="projects" data-tour="projects-tab" className="scroll-mt-24">
            <SwitchTabs
              name="Profile"
              trailing={mine ? <div className="[&>button]:h-8 [&>button]:rounded-full [&>button]:px-3 [&>button]:text-[13px]"><ProjectEditor interests={p.interests ?? []} copilot={copilotOn} stack={stackOn} specsOn={f.projectSpecs} /></div> : undefined}
              items={[
                {
                  id: "projects", label: "Projects", count: projects.length,
                  content: (
                    <>
                      {/* The cards straight away (no "Project list" fold): projects are the work. */}
                      <ProjectGrid projects={projects} own={mine} field={p.field} professional={p.account_type === "professional"} interests={p.interests ?? []} copilot={copilotOn} clubs={msOn && mine ? myClubs : undefined} vouches={f.vouches} backing={f.backed && !!githubConfig()} stack={stackOn} specsOn={f.projectSpecs} showUnsigned={f.unsignedShown} />
                      {!projects.length && <EmptyState icon={<FolderGit2 className="size-6" />} title={mine ? "Show what you've built" : "No projects yet"} body={mine ? "Add a project with a summary, what you did and a link. Keep the write-up private and share only the card if you like." : undefined} />}
                      {projects.some((x) => x.private) && !mine && <p className="mt-3 flex items-center gap-1.5 text-xs text-faint"><Lock className="size-3" /> Private projects show their card only.</p>}
                    </>
                  ),
                },
                {
                  id: "posts", label: "Posts", count: posts.length,
                  content: (
                    <div className="flex flex-col gap-4">
                      {posts.map((post, i) => <PostCard key={post.id} post={post} liked={liked.has(post.id)} own={mine} index={i} project={post.project_id ? byId[post.project_id] ?? null : null} replies={replies.get(post.id) ?? []} viewer={viewer} />)}
                      {!posts.length && <EmptyState icon={<MessageSquare className="size-6" />} title={mine ? "You haven't posted yet" : "No posts yet"} body={mine ? "Share an update, a question or a result from the feed." : undefined} action={mine ? <Link href="/feed" className="text-sm underline underline-offset-4">Go to the feed</Link> : undefined} />}
                    </div>
                  ),
                },
              ]}
            />
          </section>
          {mine ? (hideStrength ? null : <ProfileStrength steps={steps} />) : <SharedContext clubs={sharedClubs} mutual={mutual} mutualCount={mutualCount} />}
          {mine && f.goals && record && <GoalCard goal={goal} record={record} profileId={p.id} accountType={p.account_type} />}

          {/* Proof without revealing (redacted-proof.sql): private signed work, as one line each. */}
          {f.redactedProof && <Suspense fallback={null}><ConfidentialWork member={p.id} mine={mine} /></Suspense>}
        </div>

        {/* The sidebar: who they are at a glance. Sticky on wide screens, after the work on phones. */}
        {/* The side column as one property panel (Linear's issue properties), not a stack of cards. */}
        <div className="flex flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
          {extrasOn && <div id="open-to" className="scroll-mt-24"><ExtrasCard openTo={openTo} location={p.location ?? ""} links={links} own={mine} /></div>}
          {(skills.length > 0 || clubs.length > 0 || followers.length > 0 || (counts.followers ?? 0) + (counts.following ?? 0) + (counts.connections ?? 0) > 0 || p.interests?.length > 0) && (
          <Properties label={`About ${p.first_name || "this member"}`}>
            {clubs.length > 0 && (
              <PropertyGroup title="Clubs">
                <ul className="-mx-1.5 space-y-0.5">
                  {clubs.map((c) => (
                    <li key={c.id}>
                      <Link href={`/c/${c.id}`} className="flex items-center gap-2 rounded-md px-1.5 py-1 transition hover:bg-hover">
                        <CommunityBadge id={c.id} name={c.name} size={22} logo={c.logo_path || null} accent={c.accent || null} />
                        <span className="min-w-0 flex-1 truncate text-[13px]">{c.name}</span>
                        {c.role !== "member" && <span className="text-[11px] text-faint capitalize">{c.role}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </PropertyGroup>
            )}
            {skills.length > 0 && (
              <PropertyGroup title={`Skills from ${mine ? "your" : "their"} work`}>
                <div className="flex flex-wrap gap-1">{skills.map(([t, n]) => <Link key={t} href={`/projects?tool=${encodeURIComponent(t)}`} className="rounded-md border border-line px-1.5 font-mono text-[11px] leading-5 text-text-2 transition hover:border-line-strong hover:text-text">{t}{n > 1 && <span className="text-faint"> ×{n}</span>}</Link>)}</div>
              </PropertyGroup>
            )}
            {(followers.length > 0 || (counts.followers ?? 0) + (counts.following ?? 0) + (counts.connections ?? 0) > 0) && (
              <PropertyGroup title="Network">
                {followers.length > 0 && <div className="mb-2"><MemberFaces faces={followers.map((x) => ({ uid: x.id, first: x.first, last: x.last }))} ids={followers.map((x) => x.id)} total={counts.followers ?? followers.length} size={24} /></div>}
                <dl className="space-y-0.5 text-[13px]">
                  {([["followers", counts.followers, "Followers"], ["following", counts.following, "Following"], ["connections", counts.connections, "Connections"]] as const).map(([tab, n, label]) => {
                    const inner = <><dt className="text-muted">{label}</dt><dd className="font-medium tabular-nums">{n ?? "—"}</dd></>;
                    return mine ? <Link key={tab} href={`/network?tab=${tab}`} className="-mx-1.5 flex items-center justify-between rounded-md px-1.5 py-1 transition hover:bg-hover">{inner}</Link> : <div key={tab} className="flex items-center justify-between py-1">{inner}</div>;
                  })}
                </dl>
              </PropertyGroup>
            )}
            {p.interests?.length > 0 && (
              <PropertyGroup title="Interests">
                <div className="flex flex-wrap gap-1">{p.interests.map((t) => <Link key={t} href={`/projects?topic=${encodeURIComponent(t)}`} className="rounded-md border border-line px-1.5 text-[12px] leading-5 text-text-2 transition hover:border-line-strong hover:text-text">#{t}</Link>)}</div>
              </PropertyGroup>
            )}
          </Properties>
          )}
          {/* Where to go next, from here: the other places of the workspace. */}
          {mine && (
            <Properties label="Jump to">
              <PropertyGroup title="From your record">
                <ul className="-mx-1.5 space-y-0.5 text-[13px]">
                  <li><Link href="/projects" className="flex items-center gap-2 rounded-md px-1.5 py-1 text-text-2 transition hover:bg-hover hover:text-text"><FolderGit2 className="size-3.5 text-muted" /> Log work on a project</Link></li>
                  {copilotOn && <li><Link href={`/copilot?q=${encodeURIComponent("What should I get signed next?")}`} className="flex items-center gap-2 rounded-md px-1.5 py-1 text-text-2 transition hover:bg-hover hover:text-text"><Ember size={14} /> Ask Torch what to get signed next</Link></li>}
                  <li><Link href="/messages" className="flex items-center gap-2 rounded-md px-1.5 py-1 text-text-2 transition hover:bg-hover hover:text-text"><MessageSquare className="size-3.5 text-muted" /> Chats</Link></li>
                </ul>
              </PropertyGroup>
            </Properties>
          )}
        </div>
      </div>

      <div className="mt-12">
        <Suspense fallback={<StripSkeleton w={200} h={250} />}>
          <PeopleStrip field={p.field} interests={p.interests ?? []} exclude={[p.id]} title={p.field ? `More builders in ${p.field}` : "More builders like this"} />
        </Suspense>
      </div>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div aria-busy="true">
      <Skeleton className="h-[340px]" />
      <Skeleton className="mt-8 h-12" />
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2"><Skeleton className="h-48" /><Skeleton className="h-48" /></div>
    </div>
  );
}

// LinkedIn's "in" mark, drawn plain in the text colour (the icon set has no brand icons).
function LinkedinMark() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 shrink-0" fill="currentColor">
      <rect x="0.5" y="0.5" width="15" height="15" rx="3" fill="none" stroke="currentColor" />
      <rect x="3.5" y="6.5" width="2" height="6" rx="0.4" />
      <circle cx="4.5" cy="4.3" r="1.15" />
      <path d="M7.5 6.5h1.9v.9c.4-.7 1.2-1.1 2.1-1.1 1.6 0 2.1 1 2.1 2.6v3.6h-2V9.3c0-.8-.2-1.3-.9-1.3-.8 0-1.2.6-1.2 1.4v3.1h-2z" />
    </svg>
  );
}

const recordPill = "inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[13px] font-medium text-text-2 tabular-nums transition hover:border-line-strong hover:bg-hover/60 hover:text-text";
