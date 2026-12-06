import { BadgeCheck, ClipboardCheck, FolderGit2, Lock, MessagesSquare, PenLine, Settings, UserRoundX, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { BarList, ChartCard, Figure, Legend, Ring, WeekChart, type WeekEntry } from "@/components/app/charts";
import { LiveRefresh } from "@/components/app/live-refresh";
import { ClassSponsors } from "@/components/app/sponsors-engaged";
import { ClassSignoffBoard } from "@/components/app/class-signoffs";
import { NextStrip, nextButtonCls } from "@/components/app/next-strip";
import { HeadEyebrow, RecordChip, headTitleCls } from "@/components/app/record-chips";
import { Timeline, TimelineRow } from "@/components/app/timeline";
import { VerifiedStamp, VouchStamp, WaitingStamp } from "@/components/app/verified-seal";
import { SIGNER_ROLES } from "@/lib/vouch-email";
import { Ledger, PlaceBar, Properties, PropertyGroup, Row, Rows, SectionHead, btnCls, btnPrimaryCls } from "@/components/app/workspace";
import { Avatar } from "@/components/ui";
import { openClubChat } from "@/lib/chats";
import { classBoard, type BoardMilestone, type BoardProject } from "@/lib/class-board";
import { rank, type Community } from "@/lib/communities";
import { dbFeatures } from "@/lib/db-features";
import { requestTime, timeAgo } from "@/lib/forge";
import { fmtHours, medianHoursToSign, signedStreak, weekHint, weekly } from "@/lib/school-analytics";
import { getViewer } from "@/lib/supabase/server";
import { RosterForm } from "../../school/portal-forms";
import { termStart } from "./builders";
import { ClubProjects } from "./club-projects";
import { VerifyQueue, type QueueItem } from "./manage/verify";
import { photosOf } from "@/lib/photos";

// A class (supabase/school-portal.sql), drawn around Brazework's loop and nothing else: students log
// milestones on their group's project, faculty sign them here, and signed work goes on each
// student's record with the class and the term. No grades, quizzes or attendance (BRA-12): the
// school's LMS keeps those. Row-level security decides what each person reads: faculty read every
// class project and its non-draft milestones; a student reads their own.
//
// - Faculty: what waits for their signature (signable in place), every project group, who has no
//   project yet, and what was signed lately.
// - A student: their own project and its milestones, and the one next step.
// - Anyone else who can see the class (the school's admins): its name and totals, never the work.

type Member = { uid: string; role: string; profiles: { first_name: string; last_name: string } | { first_name: string; last_name: string }[] | null };
type Ms = BoardMilestone & { id: string; title: string; achieved_on: string; created_at: string; reviewed_at: string | null; reviewer_name: string | null; reviewer_role?: string | null };
const FACULTY = ["owner", "admin", "moderator"];

// Who signed a class milestone (BRA-32). The class's faculty verify it as the class: "Verified by ME 410"
// (their reviewer_role is the class role, like "faculty"). Someone who signed it by email (a capstone
// sponsor, a coworker) signs as themselves, with one of the signer relationships as reviewer_role
// (lib/vouch-email.ts SIGNER_ROLES), so it reads "Signed by <their name and role>", never as the class.
function signedStamp(m: Ms, code: string) {
  const when = m.reviewed_at ? timeAgo(m.reviewed_at) : null;
  if (m.reviewer_role && Object.hasOwn(SIGNER_ROLES, m.reviewer_role)) {
    return <VouchStamp by={m.reviewer_name || "someone who saw the work"} when={when} note={m.reviewer_role === "sponsor" ? "Capstone sponsor" : undefined} />;
  }
  return <VerifiedStamp size="sm" club={code} by={m.reviewer_name} when={when} />;
}

export async function ClassView({ c, role, school, domain }: { c: Community; role: string | null; school: string | null; domain: string | null }) {
  const { supabase, user, profile } = await getViewer();
  if (!user) return null;
  const f = await dbFeatures();
  const faculty = rank(role) >= 3;
  const member = !!role;
  const now = requestTime();

  const [mem, pr, ms, ros, queue] = member ? await Promise.all([
    supabase.from("community_members").select("uid, role, profiles(first_name, last_name)").eq("community_id", c.id).limit(1000),
    supabase.from("projects").select("id, title, owner_id, updated_at").eq("community_id", c.id).order("updated_at", { ascending: false }).limit(200),
    f.milestones
      ? supabase.from("milestones").select("id, project_id, owner_id, status, title, achieved_on, created_at, reviewed_at, reviewer_name, reviewer_role").eq("community_id", c.id).neq("status", "draft").order("created_at", { ascending: false }).limit(2000)
      : Promise.resolve({ data: [] }),
    faculty ? supabase.from("class_roster").select("email", { count: "exact", head: true }).eq("community_id", c.id) : Promise.resolve({ count: null }),
    faculty && f.milestones
      ? supabase.from("milestones").select("id, owner_id, title, detail, evidence, achieved_on, created_at, status, reviewer_name, review_note, project:projects(title, summary), owner:profiles!milestones_owner_id_fkey(first_name, last_name, headline)").eq("community_id", c.id).eq("status", "pending").order("created_at", { ascending: true }).limit(50)
      : Promise.resolve({ data: [] }),
  ]) : [{ data: [] }, { data: [] }, { data: [] }, { count: null }, { data: [] }];
  // The school's admins aren't in the class: their totals come from the school's own numbers.
  const totals = !member && domain
    ? (((await supabase.rpc("school_overview", { p_domain: domain })).data as { by_class?: { id: string; members: number; projects: number; verified: number; plans_signed?: number; results_signed?: number }[] } | null)?.by_class ?? []).find((r) => r.id === c.id) ?? null
    : null;

  const members = ((mem.data ?? []) as unknown as Member[]).map((m) => {
    const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
    return { uid: m.uid, role: m.role, first: p?.first_name ?? "", last: p?.last_name ?? "", name: p ? `${p.first_name} ${p.last_name}`.trim() : "A student" };
  });
  const pics = await photosOf(supabase, [...members.map((m) => m.uid), ...((queue.data ?? []) as unknown as QueueItem[]).map((m) => m.owner_id)]);
  const nameOf = new Map(members.map((m) => [m.uid, m.name]));
  const staff = members.filter((m) => FACULTY.includes(m.role));
  const students = members.filter((m) => !FACULTY.includes(m.role));
  const projects = (pr.data ?? []) as BoardProject[];
  const milestones = (ms.data ?? []) as Ms[];
  const { data: team } = projects.length ? await supabase.from("project_members").select("project_id, uid").in("project_id", projects.map((p) => p.id)).limit(2000) : { data: [] };
  const board = classBoard(projects, milestones, (team ?? []) as { project_id: string; uid: string }[], members);
  const titleOf = new Map(projects.map((p) => [p.id, p.title]));
  const signedTerm = milestones.filter((m) => m.status === "verified" && m.reviewed_at && Date.parse(m.reviewed_at) >= termStart(now).getTime()).length;
  const toSign = ((queue.data ?? []) as unknown as QueueItem[]).map((m) => ({ ...m, photo: pics[m.owner_id] ?? null }));
  const professor = staff.find((s) => s.role === "owner") ?? staff[0];
  const profName = professor ? `${professor.first} ${professor.last}`.trim() : "your professor";
  const roster = Math.max(ros.count ?? 0, students.length);
  const code = c.course || c.name.split("·")[0].trim();
  const title = c.name.replace(/^[^·]+·\s*/, "");

  // A student's own work in this class.
  const myRows = board.rows.filter((r) => r.team.includes(user.id));
  const mine = milestones.filter((m) => myRows.some((r) => r.id === m.project_id));
  // Their own milestones count toward their record; the timeline shows the whole group's.
  const own = mine.filter((m) => m.owner_id === user.id);
  const mySigned = own.filter((m) => m.status === "verified").length;
  const myWaiting = own.filter((m) => m.status === "pending" || m.status === "disputed").length;
  // Analytics (lib/school-analytics.ts): the class week by week, who has signed work, how fast faculty sign.
  const weeks = weekly(milestones, now, 12);
  const signedBy = new Set(milestones.filter((m) => m.status === "verified").map((m) => m.owner_id));
  const withSigned = students.filter((s) => signedBy.has(s.uid)).length;
  const median = medianHoursToSign(milestones);
  const perStudent = students.map((s) => {
    const theirs = milestones.filter((m) => m.owner_id === s.uid);
    return { key: s.uid, label: s.name, href: `/u/${s.uid}#proof`, signed: theirs.filter((m) => m.status === "verified").length, waiting: theirs.filter((m) => m.status === "pending" || m.status === "disputed").length };
  }).sort((a, b) => b.signed - a.signed || b.waiting - a.waiting || String(a.label).localeCompare(String(b.label)));
  // A student's own: their weeks, their pace, their part of the group's signed work.
  const myWeeks = weekly(own, now, 12);
  const groupSigned = mine.filter((m) => m.status === "verified").length;
  // What each week's column opens to (week-chart.tsx): signed work in the week it was signed, waiting
  // work in the week it was asked, each to its project's log.
  const toEntry = (m: Ms, who: boolean): WeekEntry | null => {
    const waiting = m.status === "pending" || m.status === "disputed";
    if (!waiting && !(m.status === "verified" && m.reviewed_at)) return null;
    const project = titleOf.get(m.project_id) ?? "Class project";
    return { key: m.id, at: waiting ? m.created_at : m.reviewed_at!, title: m.title, meta: who ? `${nameOf.get(m.owner_id) ?? "A student"} · ${project}` : project, href: `/projects/${m.project_id}#log`, waiting };
  };
  const classEntries = milestones.map((m) => toEntry(m, true)).filter((e): e is WeekEntry => !!e);
  const myEntries = own.map((m) => toEntry(m, false)).filter((e): e is WeekEntry => !!e);
  const recentSigned = milestones.filter((m) => m.status === "verified").sort((a, b) => Date.parse(b.reviewed_at ?? b.created_at) - Date.parse(a.reviewed_at ?? a.created_at)).slice(0, 6);

  return (
    <>
      {/* Milestones aren't on Realtime, so the class also re-checks every 30 s while it's open; a new
          project, a signature notification or someone joining refreshes it at once. */}
      <LiveRefresh tables={["projects", "notifications", "community_members"]} every={30} />
      <PlaceBar place="school" label="School" crumbs={[{ label: school || "Your school", href: "/school" }, { label: code }]}
        actions={member ? <>
          {f.groupChats && <form action={openClubChat.bind(null, c.id)}><button className={btnCls}><MessagesSquare /> Class chat</button></form>}
          {faculty && <Link href={`/c/${c.id}/manage`} className={btnCls}><Settings /> Manage</Link>}
          {!faculty && myRows[0] && <Link href={`/projects/${myRows[0].id}?ask=1#milestones`} className={btnPrimaryCls}><PenLine /> Log a milestone</Link>}
        </> : undefined} />

      {/* Home's page head (components/app/record-chips.tsx): the course code and term as a quiet line,
          the class's name, and who can see it as a chip. Where you stand is the Ledger right under it. */}
      <section aria-label="Where you stand" className="pt-1">
        <HeadEyebrow>
          <span className="font-mono">{code}</span>
          {c.term && <><span aria-hidden="true">·</span><span>{c.term}</span></>}
          {staff.length > 0 && <><span aria-hidden="true">·</span><span>{staff.map((s) => s.name).join(", ")}</span></>}
        </HeadEyebrow>
        <h1 className={headTitleCls}>{title}</h1>
        {c.about && <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-text-2">{c.about}</p>}
        <div className="mt-3.5 flex flex-wrap items-center gap-2">
          <RecordChip tone="neutral" icon={<Lock />}>Private to the class</RecordChip>
        </div>
      </section>

      {!member ? (
        // The school's admins (and anyone else who can open it): totals only.
        <div className="mt-6 flex flex-col gap-4">
          <Ledger label="This class" cells={[
            { label: "Members", value: totals?.members ?? c.member_count, hint: "Students and class staff" },
            ...(totals ? [
              { label: "Projects", value: totals.projects },
              { label: "Signed", value: totals.verified, tone: totals.verified ? ("ok" as const) : undefined, hint: "By its faculty" },
              // The professor's signatures at the start and the end (class-signoffs.sql, BRA-9).
              ...(totals.plans_signed !== undefined ? [
                { label: "Plans signed", value: totals.plans_signed, tone: totals.plans_signed ? ("ok" as const) : undefined, hint: "At the start" },
                { label: "Signed at the end", value: totals.results_signed ?? 0, tone: totals.results_signed ? ("ok" as const) : undefined, hint: "Projects whose result the professor signed" },
              ] : []),
            ] : []),
          ]} />
          <p className="flex items-start gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-[13px] text-muted shadow-[var(--shadow)]">
            <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>Class work stays with its students and faculty. Your school page counts what&apos;s signed here, and the evidence export lists it: who did it, who signed it, and the proof.</span>
          </p>
          <Suspense fallback={null}><ClassSponsors cid={c.id} /></Suspense>
        </div>
      ) : (
        <>
          <Ledger label="This class now" className="mt-6" cells={faculty ? [
            { label: "Students", value: students.length, hint: roster > students.length ? `${students.length} of ${roster} on the roster joined` : "Everyone on the roster joined" },
            { label: "Projects", value: board.rows.length, href: "#groups", hint: board.unassigned.length ? `${board.unassigned.length} not on one yet` : "Everyone's on a project" },
            { label: "Signed this term", value: signedTerm, tone: signedTerm ? "ok" : undefined, href: "#signed", hint: "On students' records" },
            { label: "Waiting for you", value: toSign.length, tone: toSign.length ? "wait" : undefined, href: "#to-sign", hint: toSign.length ? "Sign or decline below" : "All caught up" },
          ] : [
            { label: "Your signed work", value: mySigned, tone: mySigned ? "ok" : undefined, href: "/profile#proof", hint: "On your record" },
            { label: `Waiting for ${professor?.first || "your professor"}`, value: myWaiting, tone: myWaiting ? "wait" : undefined, hint: myWaiting ? "They're notified" : "Nothing waiting" },
            { label: "Class projects", value: board.rows.length, href: myRows.length ? "#mine" : "#projects" },
            { label: "Classmates", value: Math.max(0, students.length - 1) },
          ]} />

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div className="flex min-w-0 flex-col gap-8">
              {/* The one next step. */}
              {faculty ? (
                toSign.length ? (
                  <NextStrip icon={<ClipboardCheck />} action={<a href="#to-sign" className={nextButtonCls}>Review below</a>}>
                    {toSign.length === 1 ? "One milestone is" : `${toSign.length} milestones are`} waiting for your signature.
                  </NextStrip>
                ) : board.unassigned.length ? (
                  <NextStrip icon={<UserRoundX />} action={<a href="#groups" className={nextButtonCls}>See who</a>}>
                    {board.unassigned.length === 1 ? "One student isn't" : `${board.unassigned.length} students aren't`} on a project yet. Start one for a group, or nudge them to start their own.
                  </NextStrip>
                ) : (
                  <NextStrip icon={<BadgeCheck />}>All caught up. When a student asks you to sign a milestone, it shows up here and you&apos;re notified.</NextStrip>
                )
              ) : !myRows.length ? (
                <NextStrip icon={<FolderGit2 />} action={<a href="#projects" className={nextButtonCls}>Start it</a>}>
                  Start your group&apos;s project, or ask a teammate to add you to theirs. Then log milestones with their proof for {profName} to sign.
                </NextStrip>
              ) : myWaiting ? (
                <NextStrip icon={<ClipboardCheck />} action={<Link href={`/projects/${myRows[0].id}`} className={nextButtonCls}>Open your project</Link>}>
                  {myWaiting === 1 ? "One milestone is" : `${myWaiting} milestones are`} waiting for {profName} to sign. Keep building: log the next one when it happens.
                </NextStrip>
              ) : (
                <NextStrip icon={<PenLine />} action={<Link href={`/projects/${myRows[0].id}?ask=1#milestones`} className={nextButtonCls}>Log a milestone</Link>}>
                  Did something work, pass a test or ship? Log it with the proof and ask {profName} to sign it.
                </NextStrip>
              )}

              {/* Faculty sign here, in place (the same queue as Manage → Verify). */}
              {faculty && toSign.length > 0 && (
                <section id="to-sign" aria-labelledby="to-sign-h" className="scroll-mt-24">
                  <SectionHead id="to-sign-h" title="Waiting for your signature" count={toSign.length} />
                  <VerifyQueue items={toSign} />
                </section>
              )}

              {/* A student's own project in this class, with its milestones. */}
              {!faculty && myRows.length > 0 && (
                <section id="mine" aria-labelledby="mine-h" className="scroll-mt-24">
                  <SectionHead id="mine-h" title="Your project" />
                  <Rows label="Your projects in this class">
                    {myRows.map((r) => (
                      <Row key={r.id} href={`/projects/${r.id}`} leading={<FolderGit2 className="size-4 text-text-2" />} title={r.title}
                        meta={r.team.map((u) => (u === user.id ? "You" : nameOf.get(u) ?? "A classmate")).join(", ")}
                        columns={<><Signed n={r.verified} /><Waiting n={r.waiting} /><span suppressHydrationWarning>{timeAgo(r.updated_at)}</span></>} />
                    ))}
                  </Rows>
                  {mine.length > 0 && (
                    <Timeline label="Your milestones in this class" className="mt-4 ml-2.5">
                      {mine.slice(0, 8).map((m) => (
                        <TimelineRow key={m.id} state={m.status === "verified" ? "signed" : m.status === "pending" || m.status === "disputed" ? "waiting" : "declined"}
                          title={<Link href={`/projects/${m.project_id}#log`} className="hover:underline">{m.title}</Link>}
                          meta={titleOf.get(m.project_id)}
                          seal={m.status === "verified"
                            ? signedStamp(m, code)
                            : m.status === "pending" || m.status === "disputed" ? <WaitingStamp size="sm" forWhom={profName} since={timeAgo(m.created_at)} /> : undefined} />
                      ))}
                    </Timeline>
                  )}
                </section>
              )}

              {/* A student's own analytics: their weeks, their pace, their part of the group's signed work. */}
              {!faculty && myRows.length > 0 && (
                <section id="progress" aria-labelledby="progress-h" className="@container scroll-mt-24">
                  <SectionHead id="progress-h" title="Your progress" note="Your own numbers in this class" action={<Legend />} />
                  <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-[minmax(0,1fr)_15rem]">
                    <ChartCard title="Your milestones, week by week" aside={signedStreak(myWeeks) > 1 ? `${signedStreak(myWeeks)}-week streak` : weekHint(myWeeks)}>
                      <WeekChart weeks={myWeeks} label="Your milestones per week" entries={myEntries} />
                    </ChartCard>
                    <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @2xl:grid-cols-1">
                      <ChartCard title="Your part of the group's work">
                        <Ring part={mySigned} whole={groupSigned} label={groupSigned ? "Of what's signed" : "Nothing signed yet"} sub={myRows[0]?.title} size={76} />
                      </ChartCard>
                      <ChartCard title="Time to sign">
                        <Figure value={fmtHours(medianHoursToSign(own))} label={`Median for ${professor?.first || "your professor"} to sign yours`} hint={myWaiting ? `${myWaiting} waiting now` : "Nothing waiting"} />
                      </ChartCard>
                    </div>
                  </div>
                </section>
              )}

              {/* The class at a glance, for faculty: the term week by week, who has signed work, how fast. */}
              {faculty && (
                <section id="pulse" aria-labelledby="pulse-h" className="@container scroll-mt-24">
                  <SectionHead id="pulse-h" title="Class pulse" note="The last 12 weeks" action={<Legend />} />
                  <div className="grid grid-cols-1 gap-3 @2xl:grid-cols-[minmax(0,1fr)_15rem]">
                    <ChartCard title="Signed and waiting, week by week" aside={weekHint(weeks)}>
                      <WeekChart weeks={weeks} label="Class milestones per week" entries={classEntries} />
                    </ChartCard>
                    <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @2xl:grid-cols-1">
                      <ChartCard title="Students with signed work">
                        <Ring part={withSigned} whole={students.length} label={withSigned === students.length && students.length ? "Everyone has signed work" : "Have signed work"} sub={students.length - withSigned ? `${students.length - withSigned} still to go` : undefined} size={76} />
                      </ChartCard>
                      <ChartCard title="Time to sign">
                        <Figure value={fmtHours(median)} label="Median, asked to signed" hint={median === null ? "Shows once you've signed something" : median <= 48 ? "Students hear back fast" : "Quicker signatures keep groups moving"} />
                      </ChartCard>
                    </div>
                  </div>
                  <ChartCard title="Each student's work" className="mt-3" aside={`${students.length} students`}>
                    <BarList rows={perStudent} label="Each student's signed and waiting work" empty="No students have joined yet." />
                  </ChartCard>
                </section>
              )}

              {/* Every project group, for faculty. */}
              {faculty && (
                <section id="groups" aria-labelledby="groups-h" className="scroll-mt-24">
                  <SectionHead id="groups-h" title="Project groups" count={board.rows.length} note={board.rows.length ? `${board.verified} signed · ${board.waiting} waiting` : undefined}
                    action={<Suspense fallback={null}><ClubProjects cid={c.id} name={c.name} lead={rank(role) >= 4} interests={profile?.interests ?? []} isClass member startOnly /></Suspense>} />
                  {board.rows.length ? (
                    <Rows label="Project groups">
                      {board.rows.map((r) => (
                        <Row key={r.id} href={`/projects/${r.id}`} leading={<FolderGit2 className="size-4 text-text-2" />} title={r.title}
                          meta={r.team.length ? r.team.map((u) => nameOf.get(u) ?? "A student").join(", ") : "No students yet"}
                          columns={<><Signed n={r.verified} /><Waiting n={r.waiting} /><span suppressHydrationWarning className="w-14 text-right">{timeAgo(r.updated_at)}</span></>} />
                      ))}
                    </Rows>
                  ) : (
                    <p className="rounded-xl border border-dashed border-line-strong px-4 py-4 text-[13px] text-muted">No projects yet. Students start their group&apos;s project from this page; you can start one for a group with New project.</p>
                  )}
                  {board.unassigned.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-muted">
                      <UserRoundX className="size-4 shrink-0" aria-hidden="true" />
                      <span className="font-medium text-text-2">Not on a project yet</span>
                      {board.unassigned.map((u) => {
                        const s = members.find((m) => m.uid === u);
                        return <Link key={u} href={`/u/${u}`} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-1.5 py-0.5 text-text-2 hover:border-line-strong hover:text-text"><Avatar first={s?.first ?? "?"} last={s?.last ?? ""} src={pics[u]} size={16} />{s?.name ?? "A student"}</Link>;
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* The professor's signatures on each project's plan and result (class-signoffs.sql, BRA-9). */}
              <Suspense fallback={null}><ClassSignoffBoard cid={c.id} /></Suspense>

              <Suspense fallback={null}><ClassSponsors cid={c.id} /></Suspense>

              {/* Signed lately: the proof this class has produced, as it goes on students' records. */}
              {(faculty || recentSigned.length > 0) && (
                <section id="signed" aria-labelledby="signed-h" className="scroll-mt-24">
                  <SectionHead id="signed-h" title={faculty ? "Signed lately" : "Signed in this class"} count={recentSigned.length || undefined} />
                  {recentSigned.length ? (
                    <Timeline label="Signed lately" className="ml-2.5">
                      {recentSigned.map((m) => (
                        <TimelineRow key={m.id} state="signed"
                          title={<Link href={`/projects/${m.project_id}#log`} className="hover:underline">{m.title}</Link>}
                          meta={<>{nameOf.get(m.owner_id) ?? "A student"} · {titleOf.get(m.project_id) ?? "a class project"}</>}
                          seal={signedStamp(m, code)} />
                      ))}
                    </Timeline>
                  ) : <p className="text-[13px] text-muted">Nothing signed yet this term. What you sign shows here and on each student&apos;s record, with the class and the term.</p>}
                </section>
              )}

              {/* A student not on a project yet: start one, or see the class's projects to ask to join one.
                  Everyone else sees the projects above (Your project, Project groups), so not twice. */}
              {!faculty && !myRows.length && <Suspense fallback={null}><ClubProjects cid={c.id} name={c.name} lead={rank(role) >= 4} interests={profile?.interests ?? []} isClass member /></Suspense>}
            </div>

            <Properties label="Class details" className="lg:sticky lg:top-6 lg:self-start">
              <PropertyGroup title="Class">
                <dl className="space-y-1 text-[13px]">
                  <div className="flex justify-between gap-3"><dt className="text-muted">Course</dt><dd className="truncate font-mono text-[12px]">{code}</dd></div>
                  {c.term && <div className="flex justify-between gap-3"><dt className="text-muted">Term</dt><dd className="truncate">{c.term}</dd></div>}
                  <div className="flex justify-between gap-3"><dt className="text-muted">Students</dt><dd className="tabular-nums">{students.length}</dd></div>
                  {school && <div className="flex justify-between gap-3"><dt className="text-muted">School</dt><dd className="truncate">{school}</dd></div>}
                </dl>
              </PropertyGroup>
              <PropertyGroup title="Faculty">
                <ul className="space-y-1.5 text-[13px]">
                  {staff.map((s) => (
                    <li key={s.uid}><Link href={`/u/${s.uid}`} className="flex items-center gap-2 text-text-2 hover:text-text"><Avatar first={s.first} last={s.last} src={pics[s.uid]} size={20} /><span className="truncate">{s.name}</span><span className="ml-auto text-[12px] text-faint">{s.role === "owner" ? "Professor" : "Staff"}</span></Link></li>
                  ))}
                </ul>
              </PropertyGroup>
              {faculty && (
                <PropertyGroup title="Roster">
                  <p className="text-[12.5px] text-muted">Students on the roster join with their school email, now or when they sign up.</p>
                  <details className="mt-1.5 text-[13px]">
                    <summary className="cursor-pointer text-text-2 hover:text-text">Add or replace emails</summary>
                    <RosterForm cid={c.id} />
                  </details>
                </PropertyGroup>
              )}
              <PropertyGroup title="How this class works">
                <ul className="space-y-1.5 text-[12.5px] leading-relaxed text-muted">
                  <li className="flex gap-2"><Users className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> Each group builds on one class project.</li>
                  <li className="flex gap-2"><PenLine className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> Students log milestones with their proof.</li>
                  <li className="flex gap-2"><BadgeCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> Faculty sign what they saw; it goes on the student&apos;s record.</li>
                  <li className="flex gap-2"><ClipboardCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> The professor signs each team&apos;s plan at the start and its result at the end, by email.</li>
                </ul>
              </PropertyGroup>
            </Properties>
          </div>
        </>
      )}
    </>
  );
}

function Signed({ n }: { n: number }) {
  return <span className={n ? "inline-flex items-center gap-1 text-ok" : "inline-flex items-center gap-1 text-faint"}><BadgeCheck className="size-3.5" aria-hidden="true" />{n}<span className="sr-only"> signed</span></span>;
}

function Waiting({ n }: { n: number }) {
  return <span className={n ? "inline-flex items-center gap-1 text-text-2" : "inline-flex items-center gap-1 text-faint"}><span aria-hidden="true" className="block size-3 rounded-full border-2 border-dashed border-wait" />{n}<span className="sr-only"> waiting</span></span>;
}
