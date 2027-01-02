import { githubConfig } from "@/lib/github-app";
import { canUse } from "@/lib/plans";
import type { Metadata } from "next";
import { ReportLink } from "@/components/report/report-dialog";
import { BarChart3, ClipboardList, Eye, FileText, Trophy } from "lucide-react";
import { MoreMenu } from "@/components/app/more-menu";
import { avatarSrc } from "@/lib/media";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ConfidentialWork } from "./confidential-work";
import { CopyLink } from "@/components/app/copy-link";
import { signersFor, type MemberRow } from "@/lib/signers";
import { GoalLine } from "@/components/app/goal-card";
import { loadGoal } from "@/lib/goal-load";
import { Skeleton } from "@/components/app/page-ui";
import { loadParts } from "@/lib/place-parts";
import { barTabs } from "@/lib/places";
import { PlaceBar, btnCls, btnPrimaryCls } from "@/components/app/workspace";
import { classOf, openToLabel, type ProfileLink } from "@/lib/profile-meta";
import { ExtrasCard } from "./extras-client";
import { studyProof } from "@/lib/study";
import { ProofTimeline, SharedContext, type ProofItem, type Step } from "./profile-parts";
import { ConnectButtons } from "@/components/network/connect-buttons";
import { getNetworkCounts, getRelationship } from "@/components/network/queries";
import { signedRecordMilestones } from "@/lib/record-timeline";
import { requestTime, type Post, type Profile } from "@/lib/forge";
import { fitsOf } from "@/lib/torch-work";
import { asOpening, WAYS } from "@/lib/ways";
import { env } from "@/lib/env";
import { recordProfileView } from "@/lib/network";
import { ShareProfileVisit } from "./share-profile-visit";
import { dbFeatures, postSelect, milestoneCols } from "@/lib/db-features";
import { runsCompany } from "@/lib/runs-company";
import { getViewer } from "@/lib/supabase/server";
import { cardReplies } from "@/lib/card-replies";
import { cookies } from "next/headers";
import { DismissButton } from "@/components/app/dismiss";
import { DISMISS_PREFIX } from "@/lib/dismiss";
import { copilotEnabled } from "@/lib/copilot";
import { PostCard } from "../../feed/post-card";
import { PeopleStrip } from "../../feed/discover";
import { StripSkeleton } from "@/components/app/discover-cards";
import { ProfilePhoto } from "@/components/media/profile-media";
import { WithPresence } from "@/components/presence/presence";
import { Behind, Groups, Lately as LatelyList, NextStep, People, SignedForOthers, type Step as Lately } from "@/components/folio/about-cards";
import { buildsOf, type Who } from "@/components/folio/builds";
import { AskWork } from "@/components/folio/ask-work";
import { Gallery, type Piece } from "@/components/folio/gallery";
import { brainFacts } from "@/lib/record-brain";
import { skillsIn } from "@/lib/outside";
import { takesOf } from "../../feed/takes";
import { looksOf } from "../../feed/look";
import { readArranged, skillsFrom, type Result } from "@/lib/portfolio";
import { classesAmong, signerRole, signedOn } from "@/lib/signed-result";
import { FolioEditor } from "./folio-editor";
import { EditProfile, ProjectGrid, type ProjectView } from "./profile-client";
import type { Club, Milestone } from "./milestones";
import { FirstMilestoneWelcome } from "./welcome";
import { OpenQuestions } from "@/components/profile/open-questions";
import { approvedLine, backedWhat } from "@/lib/backing";
import { Fold } from "@/components/folio/edit-fold";
import { ProofGraphShare } from "@/components/profile/proof-graph-share";
import type { GraphMilestone } from "@/lib/proof-graph";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage({ params, searchParams }: PageProps<"/u/[id]">) {
  return (
    <div className="mx-auto w-full max-w-[var(--page)]">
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

  // Everything that only needs the profile's id, at once (one round of requests, not seven).
  const [pr, rel, counts, postsRes, projectsRes, msRes, theirClubs, followRows, myClubRows, myFollows, , copilotOn] = await Promise.all([
    supabase.from("profiles").select(`id, first_name, last_name, account_type, headline, bio, field, interests, onboarded, created_at${f.media ? ", avatar_path, cover_path" : ""}${extrasOn ? ", open_to, links, location" : ""}${f.gradYear ? ", grad_year" : ""}`).eq("id", id).maybeSingle(),
    own ? Promise.resolve(null) : getRelationship(id),
    getNetworkCounts(id),
    supabase.from("posts").select(await postSelect()).eq("author_id", id).is("community_id", null).order("created_at", { ascending: false }).limit(50),
    supabase.from("projects").select(`id, title, summary, status, year, tags, private, created_at, updated_at${stackOn ? ", tools" : ""}${f.clubProjects ? ", club:communities(id, name)" : ""}`).eq("owner_id", id).order("created_at", { ascending: false }).limit(100),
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
  type Row = Omit<ProjectView, "details" | "link"> & { tools?: string[]; created_at?: string };
  const teamRes = f.clubProjects
    ? await supabase.from("project_members").select(`role, projects!inner(id, title, summary, status, year, tags, private, created_at, updated_at, owner_id, community_id${stackOn ? ", tools" : ""}, club:communities(id, name))`).eq("uid", id).in("role", ["admin", "member"]).not("projects.community_id", "is", null).limit(100)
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
  const [goal, liRes, company, forOthersRes] = await Promise.all([goalP, supabase.rpc("profile_linkedin", { p_id: id }), runsCompany(id),
    // What they signed for other people: public, verified, newest first (the graph runs both ways).
    msOn ? supabase.from("milestones").select("id, title, reviewed_at, owner_id, owner:profiles!milestones_owner_id_fkey(first_name, last_name)").eq("reviewer_id", id).eq("status", "verified").eq("private", false).order("reviewed_at", { ascending: false }).limit(6) : Promise.resolve({ data: [] })]);
  const signedForOthers = ((forOthersRes.data ?? []) as unknown as { id: string; title: string; reviewed_at: string | null; owner_id: string; owner: { first_name: string; last_name: string } | null }[])
    .filter((m) => m.owner_id !== id).map((m) => ({ id: m.id, title: m.title, on: signedOn(m.reviewed_at), owner: { id: m.owner_id, name: `${m.owner?.first_name ?? ""} ${m.owner?.last_name ?? ""}`.trim() } }));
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
  // Work a professor signed in a class before classes went away still reads as faculty-signed (lib/signed-result.ts).
  const classIds = await classesAmong(supabase, ms.filter((m) => m.status === "verified").map((m) => m.community_id));
  const signedForRecord = signedRecordMilestones(ms, titles);
  const proofBase: ProofItem[] = signedForRecord.map((m) => ({ id: m.id, title: m.title, detail: m.detail, achieved_on: m.achieved_on, community_id: m.community_id, community_name: m.community_name, reviewer_name: m.reviewer_name, vouched_by: m.vouched_by, reviewer_role: m.reviewer_role, in_class: !!m.community_id && classIds.has(m.community_id), reviewed_at: m.reviewed_at, private: m.private, project_private: byId[m.project_id] ? !!byId[m.project_id].private : true, project: { id: m.project_id, title: titles.get(m.project_id)! } }));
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
  const graphMs: (GraphMilestone & { detail?: string })[] = ms.filter((m) => m.status === "verified").map((m) => ({
    id: m.id, title: m.title, detail: m.detail, achieved_on: m.achieved_on, status: m.status, private: m.private,
    project: { id: m.project_id, title: byId[m.project_id]?.title ?? "", private: byId[m.project_id] ? byId[m.project_id].private : true },
    reviewer_name: m.reviewer_name, reviewer_role: m.reviewer_role, vouched_by: m.vouched_by,
    community_id: m.community_id, community_name: m.community_name, community_kind: m.community_id && classIds.has(m.community_id) ? "class" : "club",
    pro: proBy.get(m.id)?.map((r) => ({ name: r.name, title: r.title, employer: r.employer })),
  }));
  // Your share link, if you've shared your graph (supabase/proof-graph.sql; row-level security: yours only).
  const { data: graphShare } = mine && f.proofGraph ? await supabase.from("proof_graph_shares").select("token").eq("owner_id", user.id).maybeSingle() : { data: null };
  // Study groups they led, as the members confirmed it (supabase/study-groups.sql).
  const { data: ledRows } = f.studyGroups ? await supabase.from("study_leads").select("community_id, leader, confirmed_by, created_at, communities(name, course, term)").eq("leader", id).limit(500) : { data: [] };
  const led = studyProof((ledRows ?? []) as unknown as Parameters<typeof studyProof>[0]);
  // The clubs behind the proof (vouched-for milestones have no club, so they're not counted here).

  const name = `${p.first_name} ${p.last_name}`.trim();
  // What they made, first: their own files, read as whoever is looking, with what was signed on each.
  const seen = projectRows.filter((r) => mine || !r.private);
  // The portfolio (supabase/portfolio.sql): what's signed and public, the skills it shows, and the order they chose.
  const arranged = readArranged(f.portfolio ? ((await supabase.from("portfolios").select("tone, lead, sections, entries, handle, public").eq("uid", id).maybeSingle()).data as Record<string, unknown> | null) : null);
  const results: Result[] = signedForRecord.filter((m) => mine || !m.private).map((m) => ({ id: m.id, title: m.title, detail: m.detail, project: titles.get(m.project_id) ?? "", by: m.vouched_by || m.reviewer_name || "an officer", role: m.vouched_by ? "" : [signerRole(m.reviewer_role, !!m.community_id && classIds.has(m.community_id)), m.community_name].filter(Boolean).join(", "), on: signedOn(m.achieved_on) }));
  const signedIds = new Map(signedForRecord.map((m) => [m.id, m.project_id]));
  const signedOnProject = (pid: string) => results.filter((r) => signedIds.get(r.id) === pid);
  const looks = f.projectFiles ? await looksOf(supabase, seen.map((r) => r.id)) : {};
  const shown = skillsFrom(results, seen.map((r) => ({ id: r.id, title: r.title, summary: r.summary, tools: r.tools ?? [] })));
  const nSigned = signedForRecord.length, nPeople = new Set(signedForRecord.map((m) => m.reviewer_name).filter(Boolean)).size;
  const openTo = p.open_to ?? [];
  const links = p.links ?? [];
  const mutual = ((mutualRes.data ?? []) as { follower_info: { firstName?: string; lastName?: string } }[]).map((x) => `${x.follower_info?.firstName ?? ""} ${x.follower_info?.lastName ?? ""}`.trim());
  const mutualCount = (mutualRes as { count?: number | null }).count ?? mutual.length;
  const sharedClubs = own ? [] : clubs.filter((c) => myClubs.some((m) => m.id === c.id));
  // Now building: their most recently updated project that's still in progress (public, unless it's you).
  const steps: (Step & { why: string })[] = [
    ...(mediaOn ? [{ done: !!p.avatar_path, label: "Add a profile photo", why: "People sign for someone they recognize.", href: "#top" }] : []),
    { done: !!p.headline, label: "Write a headline", why: "One line on what you build, under your name.", href: "#edit-profile" },
    { done: !!p.bio, label: "Add a short bio", why: "Two sentences on what you work on and what you want next.", href: "#edit-profile" },
    { done: projects.length > 0, label: "Add a project", why: "Anything you made counts, finished or not.", href: "#projects" },
    ...(stackOn ? [{ done: projectRows.some((x) => (x.tools ?? []).length > 0), label: "Say what you built with", why: "Your skills come from the tools on your projects.", href: projects.length > 0 ? "#edit-work" : "#projects" }] : []),
    ...(msOn ? [{ done: proof.length > 0, label: "Get a result verified", why: "Add the evidence, and someone who was there confirms it. It counts for more everywhere you send it.", href: projects.length > 0 ? "#edit-work" : "#projects" }] : []),
    ...(extrasOn ? [{ done: openTo.length > 0, label: "Say what you're open to", why: "Companies and clubs only see you for what you pick.", href: "#open-to" }, { done: links.length > 0, label: "Add your GitHub or a link", why: "It shows under your name, for anyone who wants to look closer.", href: "#open-to" }] : []),
    { done: clubs.length > 0, label: "Join a club", why: "Its officers can sign what they saw you do.", href: "/communities?tab=discover" },
    { done: posts.length > 0, label: "Share your first post", why: "Show a photo of what is on your bench right now.", href: "/feed#composer" },
  ];

  // The ones they picked, then signed work and work with something to look at.
  const rank = (r: { id: string; private: boolean }) => (arranged.lead.includes(r.id) ? 100 - arranged.lead.indexOf(r.id) : (r.private ? 0 : 1 + (signedOnProject(r.id).length ? 2 : 0) + (looks[r.id] ? 3 : 0)));
  const ordered = [...projects].sort((a, b) => rank(b) - rank(a));
  const { builds, moments } = buildsOf({ projects: process.env.NODE_ENV !== "production" && sp.one === "1" ? ordered.slice(0, 1) : ordered, looks, posts, milestones: ms, results, projectOf: signedIds, own: mine });
  const who: Who = { id: p.id, name: name || "Brazework member", first: p.first_name, last: p.last_name, headline: p.headline, line: [p.account_type === "student" ? "Student" : "Professional", p.field].filter(Boolean).join(", "), bio: p.bio, photo: avatarSrc(p), signed: nSigned, people: nPeople };
  // Each piece with its versions, what happened on it, and the skills its own words and signatures name.
  const takes = await takesOf(supabase, builds.map((b) => b.id));
  // What's open that each piece fits, for its owner only (lib/ways.ts, checked by hand).
  const today = new Date(requestTime()).toISOString().slice(0, 10), ways = WAYS.filter((w) => !w.closes || w.closes >= today).map(asOpening);
  // Checked with GitHub and not signed: it says exactly that. The database already hides private repos from everyone else.
  const backedOn = (project: string) => ms.flatMap((m) => { const x = [m.milestone_backings ?? []].flat()[0]; return x && m.project_id === project && m.status !== "verified" && (mine || !m.private) ? [{ id: m.id, title: m.title, url: x.url, what: backedWhat(x), approved: approvedLine(x) }] : []; });
  const pieces: Piece[] = builds.filter((b) => mine || !b.hidden).map((b) => ({ ...b, backed: backedOn(b.id), fits: mine ? fitsOf([b.title, b.summary, ...b.tools, ...b.signed.map((r) => `${r.title}. ${r.detail}`)].join(". "), { needs: [], open: [], ways }, 2).map((x) => ({ title: x.title, by: x.by, url: x.url })) : [], takes: takes[b.id] ?? [], moments: moments.filter((m) => m.build === b.id), does: [...new Set([...skillsIn([b.title, b.summary, ...b.tools, ...b.signed.flatMap((r) => [r.title, r.detail])].join(". ")), ...shown.skills.filter((k) => (k.signed && signedIds.get(k.signed.id) === b.id) || k.used === b.title).map((k) => k.name)])] }));
  const facts = brainFacts(graphMs), pictures = Object.fromEntries(pieces.flatMap((b) => { const l = b.looks.find((x) => x.kind === "image"); return l ? [[b.id, l.src]] : []; }));
  // Everything that happened, with the day each project was started.
  const lately: Lately[] = [...moments.filter((m) => mine || !byId[m.build]?.private), ...projectRows.filter((r) => r.created_at && (mine || !r.private)).map((r): Lately => ({ id: r.id, at: r.created_at!, when: signedOn(r.created_at!), build: r.id, title: r.title, kind: "start", text: r.title, by: "", look: looks[r.id] ?? null, href: `/projects/${r.id}` }))].sort((a, b) => a.at.localeCompare(b.at));
  const todo = steps.find((x) => !x.done);
  const know = [p.account_type === "student" ? "Student" : "", p.field].filter(Boolean).join(", ");

  return (
    <div id="top" className="scroll-mt-24">
      {!own && f.profileViewSharing && <ShareProfileVisit key={p.id} profileId={p.id} />}
      {/* Record redesign (2026-11-30, Linear and Mercury in spirit): no banner. One slim bar says where
          you are, the person sits in one compact row, and their proof reads as a ledger. */}
      <PlaceBar
        place="record" label="Portfolio"
        crumbs={mine ? [] : [{ label: preview ? "Preview as a visitor" : name || "Member" }]}
        tabs={mine ? barTabs("record", "profile", await loadParts()) : undefined}
        active="profile"
        actions={
          <div data-tour={mine ? "share" : undefined} className="pf-act flex flex-wrap items-center gap-1.5">
            <CopyLink path={arranged.public && arranged.handle ? `/by/${arranged.handle}` : `/u/${p.id}`} label="Share" className="h-8 rounded-md px-2.5 text-[max(12px,0.8125rem)] font-medium [&_svg]:size-3.5" />
            {!mine && <Link href={`/u/${p.id}/resume`} className={btnCls}><FileText /> Résumé</Link>}
            {mine ? (
              <>
                <EditProfile headline={p.headline} bio={p.bio} />
                {f.portfolio && <FolioEditor start={arranged} projects={projectRows.filter((r) => r.canEdit !== false).map((r) => ({ id: r.id, title: r.title, hidden: !!r.private, signed: signedOnProject(r.id).length }))} results={results.map((r) => ({ id: r.id, title: r.title }))} first={p.first_name} last={p.last_name} site={env.siteUrl.replace(/^https?:\/\//, "")} />}
                <MoreMenu tour="analytics" label="More profile actions" items={[
                  { href: `/u/${p.id}/resume`, label: "Résumé", icon: <FileText /> },
                  { href: "/dashboard", label: "Progress", icon: <BarChart3 /> },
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
      {mine && sp.welcome === "1" && <FirstMilestoneWelcome supabase={supabase} userId={user.id} milestone={typeof sp.result === "string" ? ms.find((m) => m.id === sp.result) : ms[0]} student={p.account_type === "student"} goal={goal?.status === "active" ? goal.target : ""} />}
      {preview && (
        <p role="status" className="mb-4 flex items-start gap-2 rounded-xl border border-line bg-surface-2/70 px-4 py-2.5 text-[max(12px,0.8125rem)] text-text-2">
          <Eye className="mt-0.5 size-4 shrink-0" /> This is how other members see your profile. Private projects, private milestones and anything not yet verified are left out.
        </p>
      )}

      <Gallery who={{ id: p.id, first: p.first_name }} pieces={pieces} facts={facts} own={mine} arranged={mine && f.portfolio ? arranged : undefined} head={<>
        <WithPresence id={p.id} dot="size-3 ring-2"><ProfilePhoto path={p.avatar_path} first={p.first_name} last={p.last_name} editable={mine && mediaOn} userId={user.id} size={104} /></WithPresence>
        <div className="ga-id" id="about"><h1>{who.name}</h1><p>{p.bio || who.headline || who.line}</p>
          <p className="ga-facts">{[p.bio ? p.headline : "", p.grad_year && classOf(p.grad_year), p.location, company && `Runs ${company}`].filter(Boolean).join(" · ")}{openTo.length > 0 && <b>{p.bio && p.headline || p.grad_year || p.location || company ? " · " : ""}Open to {openTo.map(openToLabel).join(", ").toLowerCase()}</b>}{linkedinUrl && <> · <a href={linkedinUrl} target="_blank" rel="noopener noreferrer me" data-linkedin className="inline-flex items-center gap-1 font-medium hover:underline"><LinkedinMark /> LinkedIn</a></>}</p></div>
        {!own && !preview && rel ? <ConnectButtons personId={p.id} firstName={p.first_name} relationship={rel} /> : mine && <Link href={`/u/${p.id}?view=visitor`} className="ga-view"><Eye className="size-4" aria-hidden="true" /> See it as a company</Link>}
      </>} />
      {mine && !hideStrength && todo && <NextStep label={todo.label} why={todo.why} href={todo.href} hide={<DismissButton id="profile-strength" label="Hide what's next" />} />}
      <Behind sections={arranged.sections} skills={shown.skills} interests={p.interests ?? []} entries={arranged.entries} results={results} shots={Object.fromEntries(results.flatMap((x) => { const src = pictures[signedIds.get(x.id) ?? ""]; return src ? [[x.id, src]] : []; }))} own={mine} first={p.first_name} runs={company ? `Runs ${company}` : ""} studies={p.account_type === "student" ? know : ""} />
      {nSigned > 0 && msOn && <div data-tour="proof"><AskWork member={{ id: p.id, first: p.first_name }} facts={facts} own={mine} pictures={pictures} first={typeof sp.ask === "string" ? sp.ask.slice(0, 200) : ""} action={mine && f.proofGraph ? <ProofGraphShare token={(graphShare as { token?: string } | null)?.token ?? null} /> : undefined} /></div>}
      <div className="bh bh-small">
        <LatelyList steps={lately} own={mine} />
        {extrasOn && (mine || openTo.length + links.length > 0 || p.location) && <div id="open-to" className="bh-ex"><ExtrasCard openTo={openTo} location={p.location ?? ""} links={links} own={mine} /></div>}
        <SignedForOthers first={p.first_name} items={signedForOthers} />
        <Groups clubs={clubs} company={company} />
        <People counts={{ followers: counts.followers ?? null, following: counts.following ?? null, connections: counts.connections ?? null }} own={mine} />
      </div>
      {wins.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Challenge wins">
          {wins.slice(0, 3).map((w) => (
            <Link key={w.challenge_id} href={`/challenges/${w.challenge_id}`} title={w.challenges?.title} className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-surface px-3 text-[max(12px,0.8125rem)] leading-8 font-medium shadow-[var(--card)] transition hover:bg-hover">
              <Trophy className="size-3.5 shrink-0" /> <span className="truncate">{["1st", "2nd", "3rd"][w.placement - 1]} · {w.challenges?.organizations?.name ?? "Sponsor"} challenge</span>
            </Link>
          ))}
        </div>
      )}
      {mine && f.opportunities && <Suspense fallback={null}><OpenQuestions /></Suspense>}
      {!mine && <div className="mt-6"><SharedContext clubs={sharedClubs} mutual={mutual} mutualCount={mutualCount} /></div>}
      {/* Proof without revealing (redacted-proof.sql): private signed work, as one line each. */}
      {f.redactedProof && <Suspense fallback={null}><ConfidentialWork member={p.id} mine={mine} /></Suspense>}
      <div className="ac-folds">
        {msOn && proof.length + led.length > 0 && <Fold id="proof" title={proof.length + led.length === 1 ? "The signed result" : `All ${proof.length + led.length} signed results`}><ProofTimeline items={proof} own={mine} led={led} pictures={pictures} /></Fold>}
        {mine && projects.length > 0 && <Fold id="edit-work" title="Edit projects and results"><ProjectGrid projects={ordered} looks={looks} own={mine} field={p.field} professional={p.account_type === "professional"} interests={p.interests ?? []} copilot={copilotOn} clubs={msOn && mine ? myClubs : undefined} vouches={f.vouches} backing={f.backed && !!githubConfig()} stack={stackOn} specsOn={f.projectSpecs} showUnsigned={f.unsignedShown} /></Fold>}
        {posts.length > 0 && <Fold id="posts" title={posts.length === 1 ? "The post" : `All ${posts.length} posts`}><div className="flex max-w-[42rem] flex-col gap-6">{posts.map((post, i) => <PostCard key={post.id} post={post} liked={liked.has(post.id)} own={mine} index={i} project={post.project_id ? byId[post.project_id] ?? null : null} replies={replies.get(post.id) ?? []} viewer={viewer} />)}</div></Fold>}
      </div>
      {!own && <div className="ga-foot">{goal && <GoalLine goal={goal} />}<ReportLink kind="person" id={p.id} label={name || "this member"} /></div>}

      {!own && <div className="mt-20">
        <Suspense fallback={<StripSkeleton w={200} h={250} />}>
          <PeopleStrip field={p.field} interests={p.interests ?? []} exclude={[p.id]} title={p.field ? `More builders in ${p.field}` : "More builders like this"} />
        </Suspense>
      </div>}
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

