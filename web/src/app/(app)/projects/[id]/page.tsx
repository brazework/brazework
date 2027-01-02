import { looksOf } from "../../feed/look";
import { ProjectSignoff } from "./signoff";
import { SponsorPanel, type SponsorView } from "./sponsor-panel";
import { SponsorThread } from "./sponsor-thread";
import type { SponsorMessage } from "@/lib/sponsors";
import type { Metadata } from "next";
import { ReportLink } from "@/components/report/report-dialog";
import { ArrowLeft, BadgeCheck, ChevronDown, Ellipsis, ExternalLink, Images, Megaphone, Play } from "lucide-react";
import { MediaGrid } from "@/components/media/media-grid";
import { signedUrls } from "@/lib/signed-urls";
import { mediaUrl, type MediaItem } from "@/lib/media";
import Link from "next/link";
import { Earlier } from "@/components/ember/earlier";
import { chatsAbout } from "@/lib/copilot-chats";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CopyLink } from "@/components/app/copy-link";
import { EmptyState, Panel, Skeleton } from "@/components/app/page-ui";
import { Ember } from "@/components/ember/ember";
import { SendPost } from "@/components/share/send-post";
import { Kicker } from "@/components/ui";
import { dbFeatures, postSelect, milestoneCols } from "@/lib/db-features";
import { requestTime, type Post } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import { cardReplies } from "@/lib/card-replies";
import { AddMilestone, MilestoneTimeline, type Milestone } from "../../u/[id]/milestones";
import { PostUpdate } from "./post-update";
import { resultIn } from "@/lib/add-work";
import { buildLog, lastActivity, liveStatus, type BuildEvent } from "@/lib/build-log";
import { AboutBuild, BuildLogTimeline } from "./build-log-view";
import { DeleteProject, MakePublic, TeamList } from "./team";
import { WhereNext } from "./where-next";
import { WhoSaw } from "./who-saw";
import { withoutTitle } from "@/lib/in-short";
import { EditProject } from "@/app/(app)/u/[id]/profile-client";
import { photosOf } from "@/lib/photos";
import { GitHubConnect } from "./github-connect";
import { RecentWork } from "./recent-work";
import { loadRecentWork } from "@/lib/recent-work-load";
import { ReadThis } from "@/components/torch/did/did";
import { torchDid } from "@/lib/torch-work-actions";
import { copilotEnabled } from "@/lib/copilot";
import { ProjectFiles, type ProjectFileItem } from "@/components/projects/project-files";
import { kindOfFile } from "@/lib/project-file-types";
import { githubConfig } from "@/lib/github-app";
import { loadGoal, loadRecord } from "@/lib/goal-load";
import { nextStep } from "@/lib/next-step";
import type { Found } from "@/lib/torch-work";
import { signersFor, type MemberRow } from "@/lib/signers";
import type { ToolDraft } from "@/lib/tool-drafts";
import { ProjectNext } from "./project-next";
import { ProjectHero } from "./project-hero";
import { takesOf } from "../../feed/takes";
import { MadeWith } from "@/components/projects/made-with";
import { madeWith } from "@/lib/made-with";
import { viewUrl } from "@/lib/file-view";
import type { Look } from "../../feed/look";
import { ProjectDrafts, draftTitle } from "./project-drafts";
import { Workspace } from "@/components/build/workspace";
import { ProgressCard } from "@/components/build/progress-card";
import type { BuildNote } from "@/lib/build-workspace";

export const metadata: Metadata = { title: "Project" };

export default function ProjectPage({ params, searchParams }: PageProps<"/projects/[id]">) {
  return (
    <div className="mx-auto w-full max-w-6xl">
      <Link href="/projects" className="mb-5 inline-flex items-center gap-1.5 text-sm text-muted hover:text-text max-md:-mt-2.5 max-md:mb-2.5 max-md:py-2.5"><ArrowLeft className="size-4" /> Projects</Link>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <ProjectView params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type Project = { tools?: string[]; id: string; title: string; summary: string; status: "in_progress" | "completed"; year: number | null; tags: string[]; private: boolean; updated_at: string; created_at: string; owner_id: string; community_id?: string | null; club?: { id: string; name: string } | null; profiles: { first_name: string; last_name: string; headline: string; field: string; account_type?: string } | null };

// A project's home: what it is, the write-up, what its club has verified, its updates over time,
// and who built it. The owner posts updates here; anyone can send it on or ask Torch about it.
const TalkedAbout = async ({ id }: { id: string }) => <Earlier chats={await chatsAbout("project", id)} title="Talked about with Torch" />;

async function ProjectView({ params, searchParams }: { params: PageProps<"/projects/[id]">["params"]; searchParams: PageProps<"/projects/[id]">["searchParams"] }) {
  const { id } = await params;
  const sp = await searchParams;
  const ghNote = sp.github;
  // /ask (Home's "Ask for a signature", BRA-103) lands here with ?ask=1: the milestone form opens.
  const askNow = sp.ask === "1";
  const { supabase, user, profile: viewerProfile } = await getViewer();
  if (!user) redirect("/login");
  const { milestones: msOn, projectTools: stackOn, projectSpecs: specsOn, projectFiles: filesOn, updateFiles: updFilesOn, github: ghOn, projectAccess: accessOn, clubProjects: clubOn } = await dbFeatures();
  const { data } = await supabase.from("projects").select(`id, title, summary, status, year, tags, private, updated_at, created_at, owner_id, profiles!projects_owner_id_fkey(first_name, last_name, headline, field, account_type)${stackOn ? ", tools" : ""}${clubOn ? ", community_id, club:communities(id, name)" : ""}`).eq("id", id).maybeSingle();
  const p = data as unknown as Project | null;
  const own = p?.owner_id === user.id;
  // Your role on it (step 55): owner, admin, teammate ("member") or viewer. A private project is for
  // them only; builders (owner, admins, teammates) post on it; the owner and admins manage the team.
  const { data: roleData } = p && !own && accessOn ? await supabase.rpc("project_role", { p_project: id, p_uid: user.id }) : { data: null };
  const role = own ? "owner" : ((roleData as string | null) ?? null);
  const builder = role === "owner" || role === "admin" || role === "member";
  const canManage = role === "owner" || role === "admin";
  // A club project (supabase/club-projects.sql) is also run by every owner and admin of its club: they
  // edit it and set it public or private, like its owner.
  const { data: clubRole } = p?.community_id && !own && role === "admin" ? await supabase.from("community_members").select("role").eq("community_id", p.community_id).eq("uid", user.id).maybeSingle() : { data: null };
  const editor = own || ["owner", "admin"].includes((clubRole as { role: string } | null)?.role ?? "");
  if (!p || (p.private && !role)) return <EmptyState title="This project isn't available" body="It may be private, or it was removed." mood="surprised" action={<span className="flex flex-wrap gap-2"><Link href="/projects" className="btn-ink inline-flex h-10 items-center rounded-full px-4 text-sm font-medium">Your projects</Link><Link href="/explore" className="inline-flex h-10 items-center rounded-full border border-line px-4 text-sm font-medium hover:bg-hover">See what people build</Link></span>} />;

  const [det, ms, ups, more, teamRes, clubRes, filesRes, ghEvents, ghRepos] = await Promise.all([
    supabase.from("project_details").select(specsOn ? "details, link, specs" : "details, link").eq("project_id", id).maybeSingle(),
    msOn ? supabase.from("milestones").select(await milestoneCols()).eq("project_id", id).order("achieved_on", { ascending: false }).limit(100) : Promise.resolve({ data: [] }),
    supabase.from("posts").select(await postSelect()).eq("project_id", id).eq("status", "visible").order("created_at", { ascending: false }).limit(30),
    supabase.from("projects").select("id, title, status").eq("owner_id", p.owner_id).eq("private", false).neq("id", id).order("updated_at", { ascending: false }).limit(4),
    (await dbFeatures()).verification ? supabase.from("project_members").select(accessOn ? "uid, role, profiles(first_name, last_name, headline)" : "uid, profiles(first_name, last_name, headline)").eq("project_id", id).order("added_at", { ascending: true }).limit(20) : Promise.resolve({ data: [] }),
    builder ? supabase.from("community_members").select("community_id, communities(id, name)").eq("uid", user.id).limit(50) : Promise.resolve({ data: [] }),
    filesOn ? supabase.from("project_files").select(updFilesOn ? "id, kind, name, path, size, url, added_by, created_at, post_id" : "id, kind, name, path, size, url, added_by, created_at").eq("project_id", id).order("created_at", { ascending: false }).limit(100) : Promise.resolve({ data: [] }),
    // Live from GitHub (supabase/github.sql, FIX-92 phase 3): what happened on its linked repos.
    ghOn ? supabase.from("build_events").select("id, kind, title, url, actor, state, occurred_at").eq("project_id", id).order("occurred_at", { ascending: false }).limit(60) : Promise.resolve({ data: [] }),
    ghOn ? supabase.from("project_repos").select("repo_id, full_name, html_url").eq("project_id", id).limit(5) : Promise.resolve({ data: [] }),
  ]);
  const events = (ghEvents.data ?? []) as BuildEvent[];
  const repos = (ghRepos.data ?? []) as { repo_id: number; full_name: string; html_url: string }[];
  // The files folder: photos and videos get a signed link up front for their previews (the bucket is
  // private). Documents and 3D models are view-only outside the team (project-files-view-only.sql): the
  // reader and the 3D viewer fetch them through /api/project-files/<id>, and only builders download.
  type FileRow = Omit<ProjectFileItem, "src"> & { path: string | null };
  const fileRows = (filesRes.data ?? []) as unknown as FileRow[];
  const previewPaths = fileRows.filter((f) => f.path && ["image", "video"].includes(kindOfFile(f.name) ?? "")).map((f) => f.path!);
  // Reused between renders (lib/signed-urls.ts), so the browser and the image cache keep their copies.
  const srcByPath = previewPaths.length ? await signedUrls(supabase, "project-files", previewPaths) : new Map<string, string>();
  const files: ProjectFileItem[] = fileRows.map(({ path, ...f }) => ({ ...f, src: path ? srcByPath.get(path) ?? null : null }));
  const filesByPost = files.reduce((m, f) => (f.post_id ? m.set(f.post_id, [...(m.get(f.post_id) ?? []), f]) : m), new Map<string, ProjectFileItem[]>());
  type TM = { uid: string; role?: "admin" | "member" | "viewer"; profiles: { first_name: string; last_name: string; headline: string } | null };
  const teamRows = (teamRes.data ?? []) as unknown as TM[];
  const pics = await photosOf(supabase, [p.owner_id, ...teamRows.map((t) => t.uid)]);
  const everyone = teamRows.map((t) => ({ id: t.uid, role: t.role ?? "member", first: t.profiles?.first_name ?? "", last: t.profiles?.last_name ?? "", headline: t.profiles?.headline ?? "", photo: pics[t.uid] ?? null }));
  // The builders show as the team; viewers only to the people managing it.
  const team = everyone.filter((t) => t.role !== "viewer");
  // Who the owner or an admin can add: people in their clubs. (Your clubs also fill the milestone form.)
  const myClubIds = ((clubRes.data ?? []) as { community_id: string }[]).map((r) => r.community_id);
  const myClubs = ((clubRes.data ?? []) as unknown as { communities: { id: string; name: string } | { id: string; name: string }[] | null }[]).flatMap((r) => (Array.isArray(r.communities) ? r.communities : r.communities ? [r.communities] : []));
  const { data: clubPeople } = canManage && myClubIds.length
    ? await supabase.from("community_members").select("uid, first_name, last_name").in("community_id", myClubIds).neq("uid", user.id).limit(200)
    : { data: [] };
  const candidates = [...new Map(((clubPeople ?? []) as { uid: string; first_name: string; last_name: string }[]).map((c) => [c.uid, { id: c.uid, first: c.first_name, last: c.last_name }])).values()];
  const details = (det.data as unknown as { details: string; link: string; specs?: { label: string; value: string }[] } | null) ?? { details: "", link: "" };
  const specs = details.specs ?? [];
  const link = /^https?:\/\/\S+$/i.test(details.link) ? details.link : "";
  const milestones = (ms.data ?? []) as unknown as unknown as Milestone[];
  const verified = milestones.filter((m) => m.status === "verified");
  // Only the viewer's own: a teammate's shown, unsigned milestone (BRA-112) isn't theirs to send.
  const signoffResults = milestones.filter((m) => !m.community_id && (m.status === "draft" || m.status === "logged") && (!m.owner_id || m.owner_id === user.id)).map((m) => ({ id: m.id, title: m.title }));
  // The flow redesign (lib/next-step.ts): the one step this project needs next (toward the member's
  // goal when they have one), the drafts Torch or their tools left for it, and who could sign a waiting
  // milestone, by name (lib/signers.ts).
  const f = await dbFeatures();
  const [draftRes, officerRes, goal, record] = builder ? await Promise.all([
    f.mcpWorkflows ? supabase.from("tool_drafts").select("id, kind, via, source, created_at, payload").eq("status", "waiting").eq("payload->>project_id", id).order("created_at", { ascending: false }).limit(10) : Promise.resolve({ data: [] }),
    myClubIds.length ? supabase.from("community_members").select("community_id, uid, role, first_name, last_name").in("community_id", myClubIds).in("role", ["moderator", "admin", "owner"]).limit(100) : Promise.resolve({ data: [] }),
    f.goals ? loadGoal(supabase, user.id) : Promise.resolve(null),
    f.goals ? loadRecord(supabase, user.id) : Promise.resolve(null),
  ]) : [{ data: [] }, { data: [] }, null, null];
  // A class project's capstone sponsor (supabase/capstone-sponsors.sql, BRA-32).
  const [sponsorRes, canSponsorRes, threadRes] = f.capstoneSponsors && p.community_id
    ? await Promise.all([supabase.rpc("project_sponsor", { p_project: id }), supabase.rpc("can_set_sponsor", { p_project: id }), supabase.rpc("sponsor_thread", { p_project: id })])
    : [{ data: null }, { data: false }, { data: null }];
  const sponsor = (sponsorRes.data ?? null) as SponsorView | null;
  const canSponsor = canSponsorRes.data === true;
  // Talk to this team: what the sponsor and the team wrote, for the team and the class's faculty (null for anyone else).
  const thread = (threadRes.data ?? null) as SponsorMessage[] | null;
  const waitingDrafts = (draftRes.data ?? []) as unknown as ToolDraft[];
  // What gathered for the log, or came from an AI tool, has its own card above the workspace (supabase/build-workspace.sql).
  const progress = waitingDrafts.filter((d) => d.kind === "progress"), drafts = waitingDrafts.filter((d) => d.kind !== "progress");
  const { data: noteRows } = builder && f.buildWorkspace ? await supabase.from("build_notes").select("id, kind, body, state, via, created_at, done_at").eq("project_id", id).neq("state", "dropped").order("created_at", { ascending: false }).limit(120) : { data: null };
  const officers = (officerRes.data ?? []) as unknown as MemberRow[];
  const signers = signersFor(officers, user.id);
  const next = nextStep({ builder, milestones, drafts: drafts.map((d) => ({ id: d.id, title: draftTitle(d) })), signers, goal, record });
  const waitingOn = next?.kind === "ask_sign" ? milestones.find((m) => m.id === next.milestoneId)?.community_id : null;
  const asker = waitingOn ? officers.find((o) => o.community_id === waitingOn && o.uid !== user.id) : undefined;
  // Nothing signed or waiting yet, and they already said a result with a number: ask who saw it, in their words.
  // What Torch found when it read the project comes first (checked against their words, lib/torch-work.ts), with who they said saw it.
  const { data: read } = next?.kind === "first_milestone" && p.owner_id === user.id && f.torchWork ? await supabase.from("torch_work").select("found").eq("project_id", id).maybeSingle() : { data: null };
  const drafted = (read as { found: Partial<Found> } | null)?.found, saw = drafted?.saw?.name ?? "";
  const found = next?.kind === "first_milestone" && p.owner_id === user.id ? drafted?.result?.title || resultIn(p.summary) : "";
  // Adding a milestone happens here, for the owner too (it used to send them to their profile).
  const milestoneForm = { projectId: id, projectTitle: p.title, clubs: myClubs.map((c) => ({ ...c, signers: signers.get(c.id) ?? [] })), vouches: f.vouches, backing: f.backed && !!githubConfig(), field: p.profiles?.field, showUnsigned: f.unsignedShown, professional: p.profiles?.account_type === "professional", startOpen: askNow, startWith: found, startDetail: found === drafted?.result?.title ? drafted?.result?.detail ?? "" : "", saw: saw };
  const addMilestone = builder && (myClubs.length > 0 || f.vouches)
    ? <AddMilestone {...milestoneForm} />
    : null;
  const posts = (ups.data ?? []) as unknown as Post[];
  const ids = posts.map((x) => x.id);
  const [[likes], replies] = await Promise.all([
    ids.length
      ? Promise.all([supabase.from("likes").select("post_id").eq("user_id", user.id).in("post_id", ids)])
      : Promise.resolve([{ data: [] }] as const),
    // The latest comments under each post, so they can be liked, replied to, edited and deleted here too.
    cardReplies(supabase, user.id, ids),
  ]);
  const liked = new Set((likes.data ?? []).map((l: { post_id: string }) => l.post_id));
  // How many public projects use each tool (for "N other projects use it").
  const tools = p.tools ?? [];
  const useCounts = stackOn && tools.length ? await Promise.all(tools.map((t) => supabase.from("projects").select("id", { count: "exact", head: true }).eq("private", false).contains("tools", [t]))) : [];
  const uses = Object.fromEntries(tools.map((t, i) => [t, useCounts[i]?.count ?? 1]));
  const emberOn = own && stackOn && (await copilotEnabled());
  // For the owner, once a repo is linked and backing is on: what GitHub already knows they shipped.
  const recent = own && ghOn && f.backed && repos.length > 0 && githubConfig() ? await loadRecentWork(p.id, user.id) : [];
  // The cover is the newest photo from its updates; the gallery is every photo and video.
  const gallery = posts.flatMap((x) => (x.media ?? []) as MediaItem[]).slice(0, 12);
  const cover = gallery.find((m) => m.type === "image");
  const owner = p.profiles;
  const ownerName = `${owner?.first_name ?? ""} ${owner?.last_name ?? ""}`.trim() || "Brazework member";
  const ask = `Tell me about the project "${p.title}" by ${ownerName} on Brazework: what it is in plain words, what's impressive about it, and what it shows they can do.`;

  // The live build log (FIX-92): momentum over 12 weeks, where it stands now, one timeline, and the
  // 30-second version for someone hiring (lib/build-log.ts).
  const now = requestTime();
  const verifiedAt = verified.map((m) => Date.parse(m.reviewed_at || m.achieved_on));
  const postAt = posts.map((x) => Date.parse(x.created_at));
  const githubAt = events.map((e) => Date.parse(e.occurred_at));
  const last = lastActivity([...postAt, ...verifiedAt, ...githubAt, Date.parse(p.updated_at)]);
  const live = liveStatus(p.status, last, now);
  const log = buildLog(posts, milestones, events);
  // What leads the page: a photo from its updates, then a picture in its files, then a video.
  const shown = (kind: Look["kind"]) => { const x = fileRows.find((r) => r.path && kindOfFile(r.name) === kind); return x ? { kind, name: x.name, src: viewUrl(x.id) } : null; };
  const look: Look | null = cover ? { kind: "image", name: cover.alt || "Photo", src: mediaUrl(cover.path) } : shown("image") ?? shown("video") ?? (await looksOf(supabase, [p.id]))[p.id] ?? null;
  const takes = (await takesOf(supabase, [p.id]))[p.id] ?? [];
  // Everything it was made with, from where it already lives (lib/made-with.ts): the linked repo, files, links, numbers, tools.
  const made = madeWith({ repos: repos.map((r) => ({ ...r, events: repos.length === 1 ? events.length : 0 })), files: fileRows, link, specs, tools, photos: gallery.filter((m) => m.type === "image").length });
  // Just made, by its owner: nothing logged, signed or planned. One thing to do, and room to keep building; the rest comes as it fills.
  const bare = own && !milestones.length && !log.length && !noteRows?.length && !drafts.length && !progress.length;
  // Started from an opening or a plan, with nothing made yet: the plan leads, and who saw it comes once there's something to see.
  const planning = own && !milestones.length && !log.length && !fileRows.length && (noteRows ?? []).some((n) => n.kind === "plan" && n.state === "open");
  const pic = gallery.some((m) => m.type === "image") || fileRows.some((x) => x.path && /\.(jpe?g|png|webp)$/i.test(x.name)) ? look : null;
  // Once asked, the same card says so and stays put until it is signed.
  const young = own && !log.length && milestones.length < 2, asked = young && milestones[0]?.status === "pending" && !milestones[0].community_id;
  const proofLink = [link, ...events.map((e) => e.url ?? ""), p.summary.match(/https:\/\/\S+/)?.[0] ?? ""].find((u) => /^https:\/\/\S+$/.test(u)) ?? "";
  const whoSaw = own && !planning && f.vouches && (asked || next?.kind === "first_milestone")
    ? <WhoSaw waiting={asked} photo={pic?.kind === "image"} link={proofLink} projectId={p.id} line={(found || (withoutTitle(p.title, p.summary) || p.title).split(/\n|(?<=[.!?])\s/)[0].replace(/[.\s]+$/, "")).slice(0, 120)} name={saw} professional={p.profiles?.account_type === "professional"} more={<AddMilestone {...milestoneForm} label="A club, a link or later" />} /> : null;
  const about = <AboutBuild link="" specs={[]} tools={made.length ? [] : tools} uses={uses} details={details.details} />;
  // Torch's read of the project sits in the main column at full width (the side column made it a tall, narrow strip, 2026-12-31).
  const torchRead = emberOn ? <ReadThis project={p.id} start={(await torchDid(p.id))[0] ?? null} /> : null;

  return (
    <div className="pj-page">
      <ProjectHero title={p.title} summary={p.summary} look={look} takes={takes} adding={builder ? <a className="pj-add glass-over" href="#log">Add a photo or file</a> : null} live={live} last={last} isPrivate={p.private} club={p.club ?? null} people={team.length + 1}
        owner={{ id: p.owner_id, first: owner?.first_name ?? "", last: owner?.last_name ?? "", name: ownerName, line: owner?.headline || owner?.field || "", photo: pics[p.owner_id] ?? null }}
        signed={verified.map((m) => ({ id: m.id, open: !p.private && !(m as { private?: boolean }).private, title: m.title, by: m.vouched_by || m.reviewer_name || m.community_name || "someone who saw it" }))} waiting={builder ? milestones.filter((m) => m.status === "pending").map((m) => m.title) : []}>
        {/* One main action: whoever builds it posts what changed; anyone else sees it made. */}
        {builder ? <a href="#log" className="btn-ink pj-main"><Megaphone aria-hidden="true" /> Add what you did</a> : <Link href={`/projects/${p.id}/reel`} className="btn-ink pj-main"><Play aria-hidden="true" className="fill-current" /> Watch how it was built</Link>} {!builder && <Link href={`/copilot?q=${encodeURIComponent(`Help me build something like “${p.title}”${tools.length ? ` (built with ${tools.slice(0, 4).join(", ")})` : ""}, aimed at my own goal. Lay out the steps, the parts and tools, what each step would prove, and what to log and get signed along the way. Then offer to start it as a project on my record, with this plan as its first update and a note that the plan was drafted with Torch, so what I build and explain myself stays separate from what the AI wrote.`)}`} className="pj-main pj-build">Build one like this</Link>}
        {!own && <Link href={`/messages/new?to=${p.owner_id}`} className="inline-flex items-center px-4 text-sm font-medium">Message {owner?.first_name || "them"}</Link>}
        <CopyLink path={`/projects/${p.id}`} label="Share" />
        {editor && <EditProject stack={stackOn} specsOn={specsOn} copilot={own && (await copilotEnabled())} className="inline-flex items-center gap-1.5 px-3 text-sm font-medium" project={{ id: p.id, title: p.title, summary: p.summary, status: p.status, year: p.year, tags: p.tags ?? [], private: p.private, updated_at: p.updated_at, details: details.details, link: details.link, tools: p.tools ?? [], specs, club: p.club ?? null, canEdit: true }} />}
        {editor && p.private && <MakePublic projectId={p.id} />}
        <details className="pj-more">
          <summary aria-label="More"><Ellipsis aria-hidden="true" /></summary>
          <div>
            {builder && <Link href={`/projects/${p.id}/reel`}><Play aria-hidden="true" /> Watch how it was built</Link>}
            {link && <a href={link} target="_blank" rel="noopener noreferrer nofollow"><ExternalLink aria-hidden="true" /> {new URL(link).host.replace(/^www\./, "")}</a>}
            <SendPost projectId={p.id} compact={false} />
            {editor && <EditProject label="Edit the project" stack={stackOn} specsOn={specsOn} copilot={own && (await copilotEnabled())} project={{ id: p.id, title: p.title, summary: p.summary, status: p.status, year: p.year, tags: p.tags ?? [], private: p.private, updated_at: p.updated_at, details: details.details, link: details.link, tools: p.tools ?? [], specs, club: p.club ?? null, canEdit: true }} />}
            {!role && <ReportLink kind="project" id={p.id} label="this project" />}
            {editor && <DeleteProject projectId={p.id} title={p.title} signed={verified.length} isPrivate={p.private} />}
          </div>
        </details>
      </ProjectHero>
      {made.length > 0 && !(builder && f.buildWorkspace) && <MadeWith made={made} />}
    <div className="pj-rest">
      <div className="flex min-w-0 flex-col gap-10">
        {young && whoSaw}
        {/* The build as they left it, for the people building it, then what happened since, waiting for its owner's yes. */}
        {builder && f.buildWorkspace && <Workspace project={p.id} title={p.title} owner={own} now={now} last={posts.find((x) => x.body?.trim()) ? { text: posts.find((x) => x.body?.trim())!.body, at: Date.parse(posts.find((x) => x.body?.trim())!.created_at) } : null} start={(noteRows ?? []) as BuildNote[]} />}
        {progress.length > 0 && <div id="drafts" className="flex scroll-mt-24 flex-col gap-4">{progress.map((d) => <ProgressCard key={d.id} draft={d} isPrivate={p.private} photos={Object.fromEntries(files.flatMap((x) => (x.src && kindOfFile(x.name) === "image" ? [[x.id, x.src]] : [])))} />)}</div>}
        {own && verified.length > 0 && f.opportunities && <Suspense fallback={null}><WhereNext signed={verified.map((m) => m.id)} now={now} /></Suspense>}
        {!bare && !asked && !planning && torchRead}
        {/* Next: the one most useful step for whoever builds it (lib/next-step.ts). */}
        {planning ? null : whoSaw ? !young && whoSaw : next && !(next.kind === "ask_sign" && !asker && !next.toward) && <ProjectNext step={next} add={addMilestone} found={found} message={asker ? { id: asker.uid, name: `${asker.first_name} ${asker.last_name ? `${asker.last_name[0]}.` : ""}`.trim() } : null} shared={next.kind === "share_signed" && !!milestones.find((m) => m.id === next.milestoneId)?.shared_at} />}

        {/* Their own merged pull requests from the last 90 days, one tap from the record (lib/recent-work-pick.ts). */}
        {recent.length > 0 && <RecentWork projectId={p.id} items={recent} />}

        {/* A sign-off: several of its results, one person, one email (signoff.tsx). For the owner, once
            there are at least two results nobody has been asked about and no club has. */}
        {own && signoffResults.length >= 2 && <ProjectSignoff projectId={p.id} results={signoffResults} done={p.status === "completed"} />}


        {/* Milestones: what was signed, by whom, and what's waiting; drafts for it right here. */}
        {(milestones.length > 0 || drafts.length > 0 || (builder && next?.kind !== "first_milestone")) && (
          // #milestones: where the Projects page's cards and the Next strip point; #proof: older links.
          <div id="milestones" className="scroll-mt-24">
          <span id="proof" className="block scroll-mt-24" aria-hidden="true" />
          <Panel className="p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight"><BadgeCheck className="size-5 text-ok" /> Milestones</h2>
              <span className="text-xs text-muted">{own ? "Verified ones show to everyone; pending and declined ones only to you." : "Each one signed by someone who saw it happen: a club officer, a professor or a coworker."}</span>
            </div>
            <ProjectDrafts anchor={!progress.length} drafts={drafts} projectTitle={p.title} clubName={new Map(myClubs.map((c) => [c.id, c.name]))} />
            {milestones.length > 0 && <MilestoneTimeline items={milestones} own={own} projectPrivate={!!p.private} professional={p.profiles?.account_type === "professional"} viewer={user.id} />}
            {/* Everyone building it adds milestones here (the Next strip has the button when it's the first). */}
            {addMilestone && next?.kind !== "first_milestone" && <div className="mt-4">{addMilestone}</div>}
          </Panel>
          </div>
        )}

        {/* Talk to this team (BRA-32): the sponsor's messages and the team's replies, once there's a sponsor or a message. */}
        {thread && (sponsor || thread.length > 0) && <SponsorThread projectId={p.id} company={sponsor?.company ?? thread.find((m) => m.company)?.company ?? "Your sponsor"} messages={thread} canReply={!!sponsor?.contacts?.some((c) => !c.stopped) || (!!sponsor && sponsor.contacts === null)} />}

        {/* What you and Torch said about this work: only you see it. */}
        {builder && <Suspense fallback={null}><TalkedAbout id={p.id} /></Suspense>}

        {/* The build log: every update and every verified milestone, newest first, on one line. Posts
            made from a member's AI tool show "via Claude Code" etc. in their card. */}
        <section id="log" aria-label="Build log" className="flex scroll-mt-24 flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold tracking-tight">Build log</h2>
            {repos.length > 0 && (
              <div className="flex flex-wrap gap-2 text-xs">
                {repos.map((r) => <a key={r.full_name} href={r.html_url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 rounded-md border border-line px-1.5 py-0.5 font-medium text-text-2 hover:text-text"><span className="size-1.5 rounded-full bg-ok" aria-hidden="true" /> Live from {r.full_name}</a>)}
              </div>
            )}
          </div>
          {builder && <PostUpdate projectId={p.id} title={p.title} attach={filesOn} />}
          {log.length > 0 && <BuildLogTimeline entries={log} liked={liked} me={user.id} projectId={p.id} ownerId={p.owner_id} filesByPost={filesByPost} replies={replies} viewer={{ id: user.id, first: viewerProfile?.first_name ?? "", last: viewerProfile?.last_name ?? "" }} />}
          {!log.length && !bare && (own ? (
            <p className="glass-card rounded-xl px-4 py-3 text-sm text-muted">
              Log what you did, what broke and what you learned: a few lines a week adds up to proof. Or let your AI tool do it as you work: <Link href="/settings/tools" className="font-medium text-text underline underline-offset-4">connect Claude Code, Cursor or Codex</Link>.
            </p>
          ) : <p className="text-sm text-muted">No updates yet.</p>)}
        </section>

        {/* Every photo and video from its updates, in one place. */}
        {/* The build log already shows each photo with what was said about it. The gallery is for a project with enough to look through. */}
        {gallery.length > 3 && (
          <Panel className="p-6">
            <h2 className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight"><Images className="size-5 text-muted" /> Gallery</h2>
            <MediaGrid media={gallery} alt={`From ${p.title}`} />
          </Panel>
        )}

        {/* For the people building it, their workspace comes first and this comes here. */}
        {made.length > 0 && !bare && builder && f.buildWorkspace && <MadeWith made={made} />}

        {/* The project's folder: documents, CAD, 3D models (rotatable), code and links. */}
        {filesOn && !(bare && fileRows.length < 2) && <ProjectFiles projectId={p.id} items={files} me={user.id} ownerId={p.owner_id} />}
      </div>

      <aside className="flex flex-col gap-4">
        {(team.length > 0 || canManage) && <Panel>
          <Kicker>{team.length ? "The team" : "Building it with you"}</Kicker>
          <TeamList projectId={p.id} people={canManage ? everyone : team} candidates={candidates} manage={canManage} isOwner={own} roles={accessOn} me={user.id} />
        </Panel>}
        {(sponsor || canSponsor) && <SponsorPanel projectId={p.id} sponsor={sponsor} canEdit={canSponsor} />}
        {/* Rendered once (no hidden copy for phones): the side column follows the log on a phone. */}
        {about}
        {own && ghOn && githubConfig() && (
          <details open={repos.length > 0 || typeof ghNote === "string"} className="group rounded-2xl border border-line bg-surface p-4">
            <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
              GitHub repository <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="pt-3"><GitHubConnect supabase={supabase} projectId={p.id} linked={repos} note={typeof ghNote === "string" ? ghNote : undefined} /></div>
          </details>
        )}
        {!own && <Link href={`/copilot?q=${encodeURIComponent(ask)}`} className="glass-card flex items-center gap-3 rounded-3xl p-4 transition">
          <Ember size={36} />
          <span className="min-w-0"><span className="block text-sm font-medium">Ask Torch about this project</span><span className="block text-xs text-muted">What it is, and what it shows they can do.</span></span>
        </Link>}
        {(more.data ?? []).length > 0 && (
          <Panel>
            <Kicker>More from {owner?.first_name || "them"}</Kicker>
            <ul className="mt-3 space-y-1">
              {((more.data ?? []) as { id: string; title: string; status: string }[]).map((m) => (
                <li key={m.id}><Link href={`/projects/${m.id}`} className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-sm transition hover:bg-hover/70"><span className="truncate">{m.title}</span><span className="shrink-0 text-[11px] text-faint">{m.status === "completed" ? "Done" : "Building"}</span></Link></li>
              ))}
            </ul>
          </Panel>
        )}
      </aside>
    </div>
    </div>
  );
}

