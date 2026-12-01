import type { Metadata } from "next";
import { CalendarDays, FileText, Globe, GraduationCap, MessagesSquare, PartyPopper, PenLine, Settings, UserPlus, BadgeCheck } from "lucide-react";
import { openClubChat } from "@/lib/chats";
import Link from "next/link";
import { BuildersThisTerm, termStart } from "./builders";
import { ClubProjects } from "./club-projects";
import { ClassBoard } from "./class-board";
import { CourseStrip } from "./course-strip";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LiveRefresh } from "@/components/app/live-refresh";
import { Celebrate } from "@/components/app/celebrate";
import { CopyLink } from "@/components/app/copy-link";
import { EmptyState, Panel, Skeleton, Tabs } from "@/components/app/page-ui";
import { Ledger, PlaceBar, Properties, PropertyGroup, Row, Rows, SectionHead, btnCls, btnPrimaryCls } from "@/components/app/workspace";
import { Kicker } from "@/components/ui";
import { PRIVACY_LABEL, TYPE_LABEL, can, membersLabel, rank, type CommunityPost } from "@/lib/communities";
import { PostCard } from "../../feed/post-card";
import { cardReplies } from "@/lib/card-replies";
import { CommunityBadge, MetaLine, RoleChip } from "../../communities/_components/badge";
import { ClubPictureButton } from "../../communities/_components/club-picture-button";
import { inLog, withHost, type HostedEvent } from "@/lib/events";
import { requestTime } from "@/lib/forge";
import { EventCard } from "../../events/event-card";
import { CalendarImport, EventEditor, EventRow } from "../../org/org-client";
import { CommunityComposer, HeldActions, JoinButton, ModRemove } from "./community-client";
import { dbFeatures, eventWithHost, postSelect } from "@/lib/db-features";
import Image from "next/image";
import { avatarSrc, mediaUrl } from "@/lib/media";
import { loadCommunity } from "./data";
import { ChapterInvite, ChapterLine } from "./chapter";
import { MemberFaces, type Face } from "@/components/network/member-faces";
import { leadCounts, studyLine, type LeadRow } from "@/lib/study";
import { StudyLeads } from "./study-leads";
import { NextUp } from "./next-up";
import { ClubSetup } from "./setup";
import { clubSetupSteps } from "@/lib/guide";
import { reusableInvite, setupProgress, type InviteRow } from "@/lib/club-setup";
import { DISMISS_PREFIX } from "@/lib/dismiss";
import { env } from "@/lib/env";
import { cookies } from "next/headers";

export const metadata: Metadata = { title: "Community" };

export default function CommunityPage({ params, searchParams }: PageProps<"/c/[id]">) {
  return (
    <div className="mx-auto max-w-3xl lg:max-w-6xl">
      <LiveRefresh tables={["posts", "community_members", "community_requests", "events"]} />
      <Suspense fallback={<><Skeleton className="h-56" /><Skeleton className="mt-6 h-72" /></>}>
        <Community params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Community({ params, searchParams }: { params: PageProps<"/c/[id]">["params"]; searchParams: PageProps<"/c/[id]">["searchParams"] }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, user, profile, community: c, me, requested } = await loadCommunity(id);
  if (!c) notFound();
  const role = me?.role ?? null;
  const isMod = can(role, "review");
  const canHost = can(role, "hostEvents");
  const tab = sp.tab === "held" && isMod ? "held" : sp.tab === "about" ? "about" : sp.tab === "events" ? "events" : "posts";

  const [visible, held] = await Promise.all([
    supabase.from("posts").select(await postSelect()).eq("community_id", id).eq("status", "visible").order("created_at", { ascending: false }).limit(60),
    isMod ? supabase.from("posts").select(await postSelect()).eq("community_id", id).eq("status", "held").order("created_at", { ascending: false }).limit(100) : Promise.resolve({ data: [] }),
  ]);
  const { clubEvents, media: mediaEnabled, invites: invitesOn, groupChats, videoCaptions: captionsEnabled, clubProfile } = await dbFeatures();
  const { data: evRows } = clubEvents
    ? await supabase.from("events").select(await eventWithHost()).eq("community_id", id).order("starts_at", { ascending: true }).limit(100)
    : { data: [] };
  const now = requestTime();
  const events = ((evRows ?? []) as unknown as Parameters<typeof withHost>[0][]).map(withHost) as HostedEvent[];
  // Officers: what's waiting on them, at the top of the club.
  const officer = rank(role) >= 3;
  const { milestones: msOn, verification: verifyOn, clubClaims: claimsOn } = await dbFeatures();
  // The headline number: work this club signed off on this term.
  const { count: verifiedTerm } = msOn
    ? await supabase.from("milestones").select("id", { count: "exact", head: true }).eq("community_id", id).eq("status", "verified").gte("reviewed_at", termStart(now).toISOString())
    : { count: 0 };
  // A verified club has a school-email officer and enough members with club-verified work (verification.sql).
  const { data: clubVerified } = verifyOn ? await supabase.rpc("club_is_verified", { p_cid: id }) : { data: false };
  // Verified by its school as one of the school's clubs (supabase/school-links.sql, step 56).
  const { data: schoolLink } = (await dbFeatures()).schoolLinks ? await supabase.from("club_school_links").select("school_name, school_domain").eq("community_id", id).eq("status", "verified").maybeSingle() : { data: null };
  const [toVerify, joinReqs] = officer ? await Promise.all([
    msOn ? supabase.from("milestones").select("id", { count: "exact", head: true }).eq("community_id", id).in("status", ["pending", "disputed"]) : Promise.resolve({ count: 0 }),
    can(role, "approve") ? supabase.from("community_requests").select("uid", { count: "exact", head: true }).eq("community_id", id) : Promise.resolve({ count: 0 }),
  ]) : [{ count: 0 }, { count: 0 }];
  const nextEvent = events.find((e) => Date.parse(e.ends_at) > now) ?? null;
  const upcomingEvents = events.filter((e) => !inLog(e, now));
  const pastEvents = events.filter((e) => inLog(e, now)).reverse();
  const evIds = upcomingEvents.map((e) => e.id);
  const [myRsvps, mySaves] = evIds.length
    ? await Promise.all([supabase.from("event_rsvps").select("event_id").eq("user_id", user.id).in("event_id", evIds), supabase.from("event_saves").select("event_id").eq("user_id", user.id).in("event_id", evIds)])
    : [{ data: [] }, { data: [] }];
  const goingSet = new Set((myRsvps.data ?? []).map((r: { event_id: string }) => r.event_id));
  const savedSet = new Set((mySaves.data ?? []).map((r: { event_id: string }) => r.event_id));
  const posts = (visible.data ?? []) as unknown as CommunityPost[];
  // Who's here: newest members' faces, and ids for the live "online now" count.
  const { data: memberRows } = await supabase.from("community_members").select("uid, first_name, last_name").eq("community_id", id).order("joined_at", { ascending: false }).limit(500);
  const members = (memberRows ?? []) as { uid: string; first_name: string; last_name: string }[];
  const faces: Face[] = members.slice(0, 6).map((m) => ({ uid: m.uid, first: m.first_name, last: m.last_name }));
  // Study groups (supabase/study-groups.sql): who members confirmed led the sessions.
  const study = c.type === "study" && (await dbFeatures()).studyGroups;
  const { data: leadRows } = study ? await supabase.from("study_leads").select("community_id, leader, confirmed_by, created_at").eq("community_id", id).limit(2000) : { data: [] };
  const leads = leadCounts((leadRows ?? []) as LeadRow[], user.id);
  // Setup, for the club's owner and admins (rank 4+), until it's done or they hide it.
  const lead = rank(role) >= 4 && !(await cookies()).has(`${DISMISS_PREFIX}club-setup-${id}`);
  const setupSteps = lead && c.type !== "class" ? await clubSetupSteps(supabase, await dbFeatures(), { id: c.id, name: c.name, about: c.about, rules: c.rules, member_count: c.member_count }) : [];
  // A class (supabase/school-portal.sql) has no club setup: its roster comes from Your school.
  const showSetup = lead && setupSteps.length > 0 && !setupProgress(setupSteps).complete;
  const { data: inviteRows } = showSetup && invitesOn ? await supabase.from("community_invites").select("code, expires_at, max_uses, uses, revoked").eq("community_id", id).order("created_at", { ascending: false }).limit(20) : { data: [] };
  const setupInvite = reusableInvite((inviteRows ?? []) as InviteRow[], now)?.code ?? null;
  const leadPeople = members.map((m) => ({ uid: m.uid, first: m.first_name, last: m.last_name, n: leads.get(m.uid)?.n ?? 0, mine: leads.get(m.uid)?.mine ?? false }));
  const thisWeek = posts.filter((p) => Date.parse(p.created_at) > now - 7 * 864e5).length;
  const heldPosts = (held.data ?? []) as unknown as CommunityPost[];
  const ids = posts.map((p) => p.id);
  const [[likes], replies] = await Promise.all([
    ids.length
      ? Promise.all([supabase.from("likes").select("post_id").eq("user_id", user.id).in("post_id", ids)])
      : Promise.resolve([{ data: [] }] as const),
    // The latest comments under each post, so they can be liked, replied to, edited and deleted here too.
    cardReplies(supabase, user.id, ids),
  ]);
  // Members can reply; anyone who can see the club can like.
  const liked = new Set((likes.data ?? []).map((l: { post_id: string }) => l.post_id));

  // What waits on this officer, and only that (the To do list below).
  const todos = [
    { n: toVerify.count ?? 0, label: "milestones to verify", one: "milestone to verify", href: `/c/${c.id}/manage?tab=verify`, show: msOn },
    { n: joinReqs.count ?? 0, label: "join requests", one: "join request", href: `/c/${c.id}/manage?tab=requests`, show: can(role, "approve") },
    { n: (held.data ?? []).length, label: "held posts to review", one: "held post to review", href: `/c/${c.id}?tab=held`, show: isMod },
  ].filter((t) => officer && t.show && t.n > 0);
  const kind = c.type === "class" ? "Class" : c.type === "study" ? "Study group" : "Club";
  return (
    <>
      {/* Clubs redesign (2026-11-30): the workspace bar, then the club in one compact row, its numbers
          as a ledger, and two columns: what to do and the club's feed on the left, who's building and
          what's been signed on the right. No tall banner; a cover photo, if the club has one, is a slim band. */}
      <PlaceBar place="clubs" label="Clubs" crumbs={[{ label: c.type === "class" ? "Your school" : "Your clubs", href: c.type === "class" ? "/school" : "/communities" }, { label: c.name }]}
        actions={<>
          <CopyLink path={`/c/${c.id}`} label="Share" className="h-8 rounded-md px-2.5 text-[13px] font-medium [&_svg]:size-3.5" />
          {me && groupChats && (
            <form action={openClubChat.bind(null, c.id)}>
              <button className={btnCls}><MessagesSquare /> {c.type === "class" ? "Class chat" : "Club chat"}</button>
            </form>
          )}
          {rank(role) >= 2 && (
            <Link href={`/c/${c.id}/manage`} className={btnCls}><Settings /> Manage</Link>
          )}
          {rank(role) >= 2 && invitesOn && c.type !== "class" && (
            <Link href={`/c/${c.id}/manage?tab=invite`} className={btnPrimaryCls}><UserPlus /> Invite</Link>
          )}
          {/* The core loop, one tap from the club: log what you built, and its officers sign it. */}
          {me && c.type !== "class" && rank(role) < 2 && msOn && (
            <Link href="/projects" className={btnPrimaryCls}><PenLine /> Get work signed</Link>
          )}
          <span className="[&_button]:h-8 [&_button]:rounded-md [&_button]:px-3 [&_button]:text-[13px]"><JoinButton cid={c.id} privacy={c.privacy} state={me ? "member" : requested ? "requested" : "none"} isOwner={role === "owner"} /></span>
        </>} />

      {c.cover_path && (
        <div className="relative mb-5 h-20 overflow-hidden rounded-xl border border-line">
          <Image src={mediaUrl(c.cover_path)} alt="" fill sizes="(min-width: 1024px) 1152px, 100vw" className="object-cover" priority />
        </div>
      )}

      <header className="flex flex-col gap-4 sm:flex-row sm:items-start">
        {/* Owners and admins can set the club's picture right here (it shows on cards and in the club's chats). */}
        <div className="relative shrink-0 self-start">
          <CommunityBadge id={c.id} name={c.name} size={56} logo={c.logo_path} accent={c.accent} className="border border-line" />
          {mediaEnabled && clubProfile && can(role, "editInfo") && <ClubPictureButton cid={c.id} userId={user.id} has={!!c.logo_path} />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h1 className="text-[1.5rem] leading-tight font-semibold tracking-[-0.025em]">{c.name}</h1>
            {role && role !== "member" && <RoleChip role={role} />}
            {clubVerified && <span title="A school-email officer runs it, and its members have club-verified work" className="inline-flex items-center gap-1 rounded-md bg-[color-mix(in_oklab,var(--ok)_10%,transparent)] px-2 text-[12px] leading-6 font-medium text-ok"><BadgeCheck className="size-3.5" /> Verified {kind.toLowerCase()}</span>}
            {schoolLink && <span title={`Verified as a club of ${(schoolLink as { school_name: string }).school_name}`} className="inline-flex items-center gap-1 rounded-md bg-[color-mix(in_oklab,var(--ok)_10%,transparent)] px-2 text-[12px] leading-6 font-medium text-ok"><GraduationCap className="size-3.5" /> Verified club of {(schoolLink as { school_name: string }).school_name}</span>}
          </div>
          {c.tagline && <p className="mt-0.5 text-[15px] text-text-2">{c.tagline}</p>}
          <Suspense fallback={null}><div><ChapterLine cid={c.id} /></div></Suspense>
          {c.type === "class"
            ? <MetaLine parts={[[c.course, c.term].filter(Boolean).join(" · "), membersLabel(c.member_count), "Private to the class"]} />
            : <MetaLine parts={[membersLabel(c.member_count), PRIVACY_LABEL[c.privacy], c.field, TYPE_LABEL[c.type]]} />}
          {study && studyLine(c) && <p className="mt-1 text-[13px] font-medium text-text-2">{studyLine(c)}</p>}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            {c.website && /^https?:\/\/\S+$/i.test(c.website) && <a href={c.website} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-[12.5px] text-text-2 hover:text-text hover:underline"><Globe className="size-3.5" /> {c.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a>}
            {/* Money paths (lib/money.ts): a quiet line for visitors to a public club, never for its members. */}
            {!me && !study && c.type !== "class" && c.privacy === "public" && <Link href={`/book?kind=chapter&club=${encodeURIComponent(c.id)}`} className="inline-flex text-[12.5px] text-muted underline-offset-4 hover:text-text hover:underline">Sponsor this chapter</Link>}
          </div>
          {c.about && <p className="mt-2.5 max-w-2xl text-[14px] leading-relaxed text-text-2">{c.about}</p>}
        </div>
        <MemberFaces faces={faces} ids={members.map((m) => m.uid)} total={c.member_count} className="shrink-0" />
      </header>

      {/* Where the club stands, as a ledger. Officers also see what waits on them. */}
      <Ledger label="This club now" className="mt-6" cells={[
        { label: "Members", value: c.member_count, hint: c.privacy === "public" ? "Open to join" : "Approval to join" },
        { label: "Posts this week", value: thisWeek, href: `/c/${c.id}#club-feed`, hint: thisWeek ? undefined : "Quiet so far" },
        ...(msOn ? [{ label: "Signed this term", value: verifiedTerm ?? 0, tone: (verifiedTerm ?? 0) > 0 ? ("ok" as const) : undefined, hint: "Work its officers signed" }] : []),
        ...(officer && msOn ? [{ label: "To verify", value: toVerify.count ?? 0, href: `/c/${c.id}/manage?tab=verify`, tone: (toVerify.count ?? 0) > 0 ? ("wait" as const) : undefined, hint: (toVerify.count ?? 0) > 0 ? "Waiting on officers" : "All caught up" }] : []),
        // When, not what: the next event's title stays its own link (To do, the Events tab), so this cell is never mistaken for it.
        { label: "Coming up", value: upcomingEvents.length, href: `/c/${c.id}?tab=events`, hint: nextEvent ? nextIn(nextEvent.starts_at, now) : "No events planned" },
      ]} />
      {typeof sp.chat_error === "string" && <p role="alert" className="mt-4 rounded-xl border border-danger/30 bg-danger/10 px-4 py-2.5 text-[13px] text-danger">{sp.chat_error}</p>}
      {sp.joined === "1" && (
        <p className="relative mt-4 flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-[13px] shadow-[var(--shadow)]">
          <Celebrate /> <PartyPopper className="size-4 text-accent" /> Welcome to {c.name}. Say hello in the club feed below.
        </p>
      )}
      {sp.created === "chapter" && officer && <ChapterInvite cid={c.id} name={c.name} code={typeof sp.invite === "string" ? sp.invite : null} />}
      {sp.created === "1" && <p className="relative mt-4 flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-[13px] shadow-[var(--shadow)]"><Celebrate /> <PartyPopper className="size-4 text-accent" /> Your community is live. Invite your club: share this page&apos;s link.</p>}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0">
        {me && nextEvent && !officer && <NextUp event={nextEvent} going={goingSet.has(nextEvent.id)} now={now} />}
        {showSetup && <ClubSetup cid={c.id} name={c.name} steps={setupSteps} origin={env.siteUrl} invite={setupInvite} />}
        {/* A class at a glance: every group for faculty, your own project for a student (class-board.tsx). */}
        {c.type === "class" && me && <Suspense fallback={null}><CourseStrip cid={c.id} staff={rank(role) >= 3} /></Suspense>}
        {c.type === "class" && me && <Suspense fallback={null}><ClassBoard cid={c.id} faculty={officer} /></Suspense>}
        {officer && c.type !== "class" && (
          <section aria-label="To do" className="mt-4 first:mt-0">
            <SectionHead title="To do" count={todos.reduce((n, t) => n + t.n, 0) || undefined} />
            <Rows label="Officer to-dos">
              {/* Only what waits on you: a row of zeros is noise. Nothing waiting says so in one line. */}
              {todos.map((t) => (
                <Row key={t.label} href={t.href} title={t.n === 1 ? t.one : t.label}
                  leading={<span className="grid h-6 min-w-6 place-items-center rounded-md bg-text px-1.5 text-[12px] font-semibold text-surface tabular-nums">{t.n}</span>} />
              ))}
              {!todos.length && <Row href={`/c/${c.id}/manage`} leading={<span className="grid size-6 place-items-center"><BadgeCheck className="size-4 text-ok" /></span>}
                title={<span className="font-normal text-text-2">All caught up: nothing to verify, approve or review</span>} />}
              <Row href={nextEvent ? `/events/${nextEvent.id}` : `/c/${c.id}?tab=events`} leading={<span className="grid size-6 place-items-center"><CalendarDays className="size-4 text-faint" /></span>}
                title={<span className="font-normal text-text-2">{nextEvent ? `Next: ${nextEvent.title}` : "No event planned. Host one"}</span>} />
              {/* The semester report (manage/report-client.tsx): what the club built, for a dean, an advisor or a sponsor. */}
              {rank(role) >= 4 && <Row href={`/c/${c.id}/manage#report`} leading={<span className="grid size-6 place-items-center"><FileText className="size-4 text-faint" /></span>}
                title={<span className="font-normal text-text-2">Semester report: share what the club built with your dean or sponsors</span>} />}
            </Rows>
          </section>
        )}
        {/* The club's own projects (FIX-264): for whoever can see the club, as its posts are. */}
        {(c.privacy === "public" || me) && <Suspense fallback={null}><ClubProjects cid={c.id} name={c.name} lead={rank(role) >= 4} interests={profile?.interests ?? []} isClass={c.type === "class"} member={!!me} /></Suspense>}
      {/* The club's feed, events and rules, under underline tabs that stay at hand. */}
      <div id="club-feed" className="sticky top-[var(--m-top)] z-20 mt-8 scroll-mt-24 bg-bg/85 backdrop-blur md:top-0">
        <Tabs active={tab} tabs={[
          { id: "posts", label: "Posts", href: `/c/${c.id}` },
          { id: "events", label: "Events", href: `/c/${c.id}?tab=events`, count: upcomingEvents.length },
          ...(isMod ? [{ id: "held", label: "Held for review", href: `/c/${c.id}?tab=held`, count: heldPosts.length }] : []),
          { id: "about", label: "About & rules", href: `/c/${c.id}?tab=about` },
        ]} />
      </div>

      <div className="mt-4 flex flex-col gap-4">
        {tab === "posts" && (
          <>
            {me ? <CommunityComposer cid={c.id} first={profile.first_name} last={profile.last_name} interests={profile.interests ?? []} topics={c.topics ?? []} userId={user.id} mediaEnabled={mediaEnabled} captionsEnabled={captionsEnabled} avatarSrc={avatarSrc(profile)} /> : (
              <p className="rounded-2xl border border-dashed border-line px-4 py-3 text-sm text-muted">{c.privacy === "public" ? "Join to post and comment." : "Members can post here. Ask to join to take part."}</p>
            )}
            {posts.map((p, i) => (
              <div key={p.id}>
                <PostCard post={p} liked={liked.has(p.id)} own={p.author_id === user.id} index={i} replies={replies.get(p.id) ?? []} viewer={me ? { id: user.id, first: profile.first_name, last: profile.last_name } : undefined} />
                {can(role, "removePosts") && p.author_id !== user.id && <ModRemove cid={c.id} postId={p.id} />}
              </div>
            ))}
            {!posts.length && <EmptyState title="No posts yet" body={me ? "Start the conversation." : "Posts from members show up here."} />}
          </>
        )}
        {tab === "held" &&
          (heldPosts.length ? heldPosts.map((p, i) => (
            <div key={p.id} className="rounded-3xl border border-dashed border-line-strong p-2">
              <PostCard post={p} liked={false} index={i} />
              <HeldActions cid={c.id} postId={p.id} />
            </div>
          )) : <EmptyState title="Nothing waiting for review" body="Posts caught by auto-moderation wait here until a moderator publishes or removes them." />)}
        {tab === "events" && (
          <>
            {!clubEvents && (
              <p className="rounded-3xl border border-dashed border-line p-4 text-sm text-muted">Club events turn on once the database update in <code className="font-mono text-xs">supabase/club-events.sql</code> is applied.</p>
            )}
            {canHost && clubEvents && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-surface-2 p-4">
                <p className="text-sm text-text-2">Club events show up here and in everyone&apos;s Events page{c.privacy === "approval" ? " (members only, since this club approves who joins)" : ""}.</p>
                <span className="flex flex-wrap gap-2"><CalendarImport communityId={c.id} /><EventEditor communityId={c.id} /></span>
              </div>
            )}
            {upcomingEvents.map((e) => <EventCard key={e.id} event={e} going={goingSet.has(e.id)} saved={savedSet.has(e.id)} now={now} />)}
            {!upcomingEvents.length && <EmptyState title="No upcoming events" body={canHost ? "Host a build night, demo day or info session." : "When the club's admins host something, it shows up here."} />}
            {canHost && pastEvents.length > 0 && (
              <section className="mt-4">
                <Kicker>Past events</Kicker>
                <div className="mt-3 flex flex-col gap-3">{pastEvents.map((e) => <EventRow key={e.id} event={e} editable={false} />)}</div>
              </section>
            )}
            {canHost && upcomingEvents.length > 0 && (
              <section className="mt-4">
                <Kicker>Manage upcoming</Kicker>
                <div className="mt-3 flex flex-col gap-3">{upcomingEvents.map((e) => <EventRow key={e.id} event={e} editable />)}</div>
              </section>
            )}
          </>
        )}
        {tab === "about" && (
          <Panel className="p-6">
            <Kicker>About</Kicker>
            <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-text-2">{c.about}</p>
            {(c.topics ?? []).length > 0 && <div className="mt-4 flex flex-wrap gap-1.5">{c.topics.map((t) => <Link key={t} href={`/projects?topic=${encodeURIComponent(t)}`} className="rounded-full border border-line px-3 py-1 text-xs text-text-2 transition hover:border-transparent hover:bg-text hover:text-surface">#{t}</Link>)}</div>}
            <div className="mt-6"><Kicker>Rules</Kicker></div>
            <ol className="mt-3 flex flex-col gap-2">
              {rulesOf(c.rules).map((r, i) => (
                <li key={i} className="flex gap-3 rounded-2xl border border-line bg-surface-2/60 p-3.5 text-sm leading-relaxed text-text-2 transition hover:border-line-strong">
                  <span className="bg-text grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold text-surface">{i + 1}</span>
                  <span className="whitespace-pre-wrap">{r}</span>
                </li>
              ))}
            </ol>
            <p className="mt-6 text-xs text-faint">Started by {c.owner_name || "a Brazework member"}.</p>
            {claimsOn && role !== "owner" && (
              <p className="mt-1 text-xs text-faint">Are you this organization&apos;s officer, and someone else started it on Brazework? <Link href={`/c/${c.id}/claim`} className="font-medium text-text-2 underline-offset-2 hover:underline">Claim this club</Link></p>
            )}
          </Panel>
        )}
      </div>
      </div>

      {/* Who's building, and what this club has signed: the club's proof, beside its feed. */}
      <aside aria-label={`About ${c.name}`} className="flex flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
        {study && <StudyLeads cid={c.id} me={user.id} member={!!me} people={leadPeople} />}
        {msOn && <Suspense fallback={null}><BuildersThisTerm cid={c.id} /></Suspense>}
        <Properties label="Club details">
          <PropertyGroup title="About" action={<Link href={`/c/${c.id}?tab=about`} className="text-[12px] text-muted hover:text-text">Rules</Link>}>
            <dl className="space-y-1 text-[13px]">
              <div className="flex justify-between gap-3"><dt className="text-muted">Kind</dt><dd className="truncate">{TYPE_LABEL[c.type] ?? kind}</dd></div>
              {c.field && <div className="flex justify-between gap-3"><dt className="text-muted">Field</dt><dd className="truncate">{c.field}</dd></div>}
              <div className="flex justify-between gap-3"><dt className="text-muted">Joining</dt><dd className="truncate">{PRIVACY_LABEL[c.privacy]}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted">Started by</dt><dd className="truncate">{c.owner_name || "A member"}</dd></div>
            </dl>
            {(c.topics ?? []).length > 0 && <div className="mt-2.5 flex flex-wrap gap-1">{c.topics.map((t) => <Link key={t} href={`/projects?topic=${encodeURIComponent(t)}`} className="rounded-md border border-line px-1.5 text-[12px] leading-5 text-text-2 transition hover:border-line-strong hover:text-text">#{t}</Link>)}</div>}
          </PropertyGroup>
          {me && (
            <PropertyGroup title="From this club">
              <ul className="-mx-1.5 space-y-0.5 text-[13px]">
                <li><Link href="/projects" className="flex items-center gap-2 rounded-md px-1.5 py-1 text-text-2 transition hover:bg-hover hover:text-text"><PenLine className="size-3.5 text-muted" /> Log work for its officers to sign</Link></li>
                <li><Link href="/profile#proof" className="flex items-center gap-2 rounded-md px-1.5 py-1 text-text-2 transition hover:bg-hover hover:text-text"><BadgeCheck className="size-3.5 text-muted" /> Your record</Link></li>
                <li><Link href={`/c/${c.id}?tab=events`} className="flex items-center gap-2 rounded-md px-1.5 py-1 text-text-2 transition hover:bg-hover hover:text-text"><CalendarDays className="size-3.5 text-muted" /> Events</Link></li>
              </ul>
            </PropertyGroup>
          )}
        </Properties>
      </aside>
      </div>
    </>
  );
}

// Rules as a numbered list: one per line or paragraph, with any "1." / "-" the owner typed removed.
function rulesOf(text: string) {
  const lines = (text || "").split(/\n+/).map((l) => l.replace(/^\s*(\d+[.)]|[-*•])\s*/, "").trim()).filter(Boolean);
  return lines.length ? lines : ["Be kind and stay on topic."];
}

// "Next one in 3 days": when the club's next event starts, for the ledger.
function nextIn(starts: string, now: number) {
  const days = Math.round((Date.parse(starts) - now) / 864e5);
  return days <= 0 ? "Next one today" : days === 1 ? "Next one tomorrow" : `Next one in ${days} days`;
}
