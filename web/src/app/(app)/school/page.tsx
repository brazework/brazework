import type { Metadata } from "next";
import { ArrowRight, BadgeCheck, BookOpen, ClipboardCheck, ClipboardList, Download, GraduationCap, Lock, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EmptyState, PageHeader, Panel, Skeleton } from "@/components/app/page-ui";
import { Kicker } from "@/components/ui";
import { dbFeatures } from "@/lib/db-features";
import { cn, requestTime } from "@/lib/forge";
import { termsAround } from "@/lib/school-roster";
import { dueText } from "@/lib/course-math";
import { getViewer } from "@/lib/supabase/server";
import { CreateClassForm, FacultyForm, RemoveFaculty, RosterForm } from "./portal-forms";
import { CampusAdmins, type Placeable } from "./campus-admins";
import { ClubRequests, type QueueRow } from "./club-requests";
import { myTitle, type ScopeRow, type StaffRow } from "@/lib/school-scope";
import { CheckInForm } from "../c/[id]/course/course-client";
import { ABET_OUTCOMES } from "@/lib/course-math";

export const metadata: Metadata = { title: "Your school" };

// Your school: the student portal (the school-first realignment, 2026-11-26, docs/strategy.md;
// supabase/school-portal.sql). Your confirmed school email places you at your school. One page, three
// views stacked by what you are:
// - everyone: this semester's classes (rosters join you automatically) and the school's verified clubs;
// - faculty (on the school's own list): start a class, set its roster, see what's waiting to verify;
// - the school's admins: the numbers each office is measured on, the evidence export, the faculty list.
// Until the school has an official account, students see that it isn't on Brazework yet and what it
// would get. Nothing here is a promise dressed as a feature: what's coming says so.
export default function SchoolPage() {
  return (
    <div className="mx-auto max-w-3xl xl:max-w-5xl">
      <Suspense fallback={<><PageHeader title="Your school" /><Skeleton className="mt-6 h-24" /><Skeleton className="mt-4 h-64" /></>}>
        <School />
      </Suspense>
    </div>
  );
}

type Club = { id: string; name: string; member_count: number; verified_at: string | null };
type Klass = { id: string; name: string; course: string; term: string; role: string; member_count: number; projects: number; waiting: number };
type Overview = { students: number; faculty: number; classes: number; class_projects: number; verified_in_classes: number; verified_in_clubs: number; clubs: number; active_clubs: number; by_class: { id: string; name: string; term: string; members: number; projects: number; verified: number }[] };
type Faculty = { email: string; name: string; title: string };
type Due = { kind?: string; id: string; community_id: string; course: string; class_name: string; title: string; due_at: string | null; points: number; group_work: boolean; submitted_at: string | null; graded: boolean };
type CourseRow = { id: string; name: string; term: string; students: number; assignments: number; submissions: number; graded: number };

async function School() {
  const { supabase, user } = await getViewer();
  if (!user) redirect("/login");
  const mine = (await supabase.rpc("my_school")).data as { domain?: string; school?: string } | null;

  if (!mine?.domain)
    return (
      <>
        <PageHeader title="Your school" subtitle="Your class and club projects, with your school." />
        <div className="mt-6">
          <EmptyState icon={<GraduationCap className="size-6" />} title="Add your school email"
            body="Brazework places you at your school from your university email. Add it in Settings and your school, its clubs and your classes show up here."
            action={<Link href="/settings" className="inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-medium text-on-accent hover:opacity-90">Open Settings</Link>} />
        </div>
      </>
    );

  const domain = mine.domain;
  const name = mine.school || domain;
  const { schoolLinks, schoolPortal, courses, coursesB, campusAdmins, campusAdminsB } = await dbFeatures();
  // Join any class whose roster has your email before reading your classes.
  if (schoolPortal) await supabase.rpc("sync_my_classes");
  const [org, clubsRes, classesRes, facultyRes, runsRes, dueRes] = await Promise.all([
    schoolLinks ? supabase.from("organizations").select("official").eq("type", "school").eq("domain", domain).maybeSingle() : Promise.resolve({ data: null }),
    schoolLinks ? supabase.rpc("school_clubs", { p_domain: domain }) : Promise.resolve({ data: [] }),
    schoolPortal ? supabase.rpc("my_classes") : Promise.resolve({ data: [] }),
    schoolPortal ? supabase.rpc("is_faculty", { p_domain: domain }) : Promise.resolve({ data: false }),
    schoolPortal ? supabase.rpc("runs_school", { p_domain: domain }) : Promise.resolve({ data: false }),
    courses ? supabase.rpc("my_due", { p_days: 14 }) : Promise.resolve({ data: [] }),
  ]);
  const official = (org.data as { official?: boolean } | null)?.official === true;
  const clubs = (clubsRes.data ?? []) as Club[];
  const classes = (classesRes.data ?? []) as Klass[];
  const isFaculty = facultyRes.data === true;
  const runs = runsRes.data === true;
  const terms = termsAround(new Date(requestTime()));
  const now = classes.filter((c) => c.term === terms[0]);
  // What's due across your classes (Brazework Courses): not handed in yet, soonest first, then missing.
  const nowMs = requestTime();
  const due = ((dueRes.data ?? []) as Due[]).filter((d) => !d.submitted_at && !d.graded);
  const dueNext = [...due.filter((d) => !d.due_at || new Date(d.due_at).getTime() >= nowMs), ...due.filter((d) => d.due_at && new Date(d.due_at).getTime() < nowMs)].slice(0, 6);
  const other = classes.filter((c) => c.term !== terms[0]);
  const teaching = classes.filter((c) => ["owner", "admin", "moderator"].includes(c.role));
  // A student's own standing in each class: what's verified, and what waits on the professor.
  const studying = classes.filter((c) => !["owner", "admin", "moderator"].includes(c.role)).map((c) => c.id);
  const { data: myMs } = studying.length ? await supabase.from("milestones").select("community_id, status").eq("owner_id", user.id).in("community_id", studying).limit(500) : { data: [] };
  const standing = new Map<string, { verified: number; waiting: number }>();
  for (const m of (myMs ?? []) as { community_id: string; status: string }[]) {
    const s = standing.get(m.community_id) ?? { verified: 0, waiting: 0 };
    if (m.status === "verified") s.verified++; else if (m.status === "pending" || m.status === "disputed") s.waiting++;
    standing.set(m.community_id, s);
  }

  const [overviewRes, facultyList, coursesRes, outcomesRes] = runs
    ? await Promise.all([supabase.rpc("school_overview", { p_domain: domain }), supabase.from("school_faculty").select("email, name, title").eq("domain", domain).order("name").limit(500), courses ? supabase.rpc("school_courses", { p_domain: domain }) : Promise.resolve({ data: [] }), coursesB ? supabase.rpc("school_outcomes", { p_domain: domain }) : Promise.resolve({ data: [] })])
    : [{ data: null }, { data: [] }, { data: [] }, { data: [] }];
  const outcomeRows = (outcomesRes.data ?? []) as { outcome: string; course: string; term: string; students: number; average: number; meeting: number }[];
  const courseRows = ((coursesRes.data ?? []) as CourseRow[]).filter((c) => c.assignments > 0);
  const overview = overviewRes.data as Overview | null;
  const faculty = (facultyList.data ?? []) as Faculty[];

  // Campus admins (campus-admins.sql, BRA-7): everyone with a role at the school sees their own part of it.
  const staffRes = campusAdmins ? await supabase.rpc("is_school_staff", { p_domain: domain }) : { data: false };
  const isStaff = staffRes.data === true;
  const [scopeRes, adminsRes, placeRes] = isStaff
    ? await Promise.all([supabase.rpc("school_scope", { p_domain: domain }), supabase.rpc("school_admin_list", { p_domain: domain }), supabase.rpc("school_placeable", { p_domain: domain })])
    : [{ data: [] }, { data: [] }, { data: [] }];
  const scope = (scopeRes.data ?? []) as ScopeRow[];
  const staff = (adminsRes.data ?? []) as StaffRow[];
  const placeable = (placeRes.data ?? []) as Placeable[];
  // Club requests (campus-admins-b.sql, BRA-7): the waiting ones in your part of the school.
  const [queueRes, settingsRes] = isStaff && campusAdminsB
    ? await Promise.all([supabase.rpc("school_link_queue", { p_domain: domain }), supabase.from("school_settings").select("chairs_verify").eq("domain", domain).maybeSingle()])
    : [{ data: [] }, { data: null }];
  const queue = (queueRes.data ?? []) as QueueRow[];
  const chairsVerify = (settingsRes.data as { chairs_verify?: boolean } | null)?.chairs_verify === true;
  const campusAdmin = scope.some((r) => r.kind === "campus" && r.my_role === "admin");

  const role = runs ? "Campus admin" : (isStaff && myTitle(scope)) || (isFaculty ? "Faculty" : null);

  return (
    <>
      <PageHeader title={name}
        subtitle={<span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1"><GraduationCap className="size-4" aria-hidden="true" /> {domain}{official && <span className="inline-flex items-center gap-1 text-ok"><BadgeCheck className="size-3.5" aria-hidden="true" /> On Brazework</span>}{role && <span className="rounded-full border border-line px-2 py-0.5 text-xs text-text-2">{role}</span>}</span>} />

      {!official && !runs && !isFaculty && (
        <Panel className="mt-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="min-w-0 flex-1">
            <p className="font-medium">{name} isn&apos;t on Brazework yet</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">You&apos;re already here with your school email, so when your school joins, your record is waiting. Show a professor, your department or your dean what they&apos;d get: it&apos;s free for every student and club.</p>
          </div>
          <Link href="/schools" className="inline-flex h-10 shrink-0 items-center gap-1.5 self-start rounded-lg bg-accent px-4 text-sm font-medium text-on-accent hover:opacity-90 sm:self-auto">What schools get <ArrowRight className="size-4" aria-hidden="true" /></Link>
        </Panel>
      )}

      {/* The school's admins: the numbers each office is measured on. */}
      {runs && overview && (
        <section className="mt-8" aria-labelledby="school-numbers">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="school-numbers"><Kicker>Your school on Brazework</Kicker></h2>
            <a href="/school/evidence" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm transition hover:border-line-strong hover:bg-hover"><Download className="size-4" aria-hidden="true" /> Export evidence (CSV)</a>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
            {[
              ["Students", overview.students], ["Faculty", overview.faculty], ["Classes", overview.classes], ["Class projects", overview.class_projects],
              ["Verified in classes", overview.verified_in_classes], ["Verified in clubs", overview.verified_in_clubs], ["Verified clubs", overview.clubs], ["Clubs active (30 days)", overview.active_clubs],
            ].map(([k, v]) => (
              <div key={k as string} className="bg-surface p-4">
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{(v as number).toLocaleString("en-US")}</dd>
              </div>
            ))}
          </dl>
          {overview.by_class.length > 0 && (
            <div className="mt-4 overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="bg-surface-2 text-left text-xs text-muted"><tr><th className="px-4 py-2.5 font-medium">Class</th><th className="px-4 py-2.5 font-medium">Term</th><th className="px-4 py-2.5 text-right font-medium">Students</th><th className="px-4 py-2.5 text-right font-medium">Projects</th><th className="px-4 py-2.5 text-right font-medium">Verified</th></tr></thead>
                <tbody>
                  {overview.by_class.map((c) => (
                    <tr key={c.id} className="border-t border-line"><td className="px-4 py-2.5"><Link href={`/c/${c.id}`} className="font-medium hover:underline">{c.name}</Link></td><td className="px-4 py-2.5 text-muted">{c.term}</td><td className="px-4 py-2.5 text-right tabular-nums">{Math.max(0, c.members - 1)}</td><td className="px-4 py-2.5 text-right tabular-nums">{c.projects}</td><td className="px-4 py-2.5 text-right tabular-nums">{c.verified}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-2 text-xs text-faint">The export lists every verified milestone in your classes and verified clubs: the student, the class or club, the term, who verified it and the evidence. For accreditation (ABET) and your reports.</p>
          {courseRows.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-semibold">Courses run on Brazework</h3>
              <div className="mt-2 overflow-x-auto rounded-xl border border-line">
                <table className="w-full min-w-[520px] text-sm">
                  <thead className="bg-surface-2 text-left text-xs text-muted"><tr><th className="px-4 py-2.5 font-medium">Course</th><th className="px-4 py-2.5 font-medium">Term</th><th className="px-4 py-2.5 text-right font-medium">Students</th><th className="px-4 py-2.5 text-right font-medium">Assignments</th><th className="px-4 py-2.5 text-right font-medium">Handed in</th><th className="px-4 py-2.5 text-right font-medium">Grades released</th></tr></thead>
                  <tbody>{courseRows.map((c) => <tr key={c.id} className="border-t border-line"><td className="px-4 py-2.5 font-medium">{c.name}</td><td className="px-4 py-2.5 text-muted">{c.term}</td><td className="px-4 py-2.5 text-right tabular-nums">{c.students}</td><td className="px-4 py-2.5 text-right tabular-nums">{c.assignments}</td><td className="px-4 py-2.5 text-right tabular-nums">{c.submissions}</td><td className="px-4 py-2.5 text-right tabular-nums">{c.graded}</td></tr>)}</tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-faint">Counts only. Grades stay private to each student and their class&apos;s staff.</p>
            </div>
          )}
          {coursesB && (
            <div className="mt-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h3 className="text-sm font-semibold">Evidence by ABET outcome</h3>
                <a href="/school/outcomes" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm transition hover:border-line-strong hover:bg-hover"><Download className="size-4" aria-hidden="true" /> Export outcomes (CSV)</a>
              </div>
              {outcomeRows.length ? (
                <div className="mt-2 overflow-x-auto rounded-xl border border-line">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead className="bg-surface-2 text-left text-xs text-muted"><tr><th className="px-4 py-2.5 font-medium">Outcome</th><th className="px-4 py-2.5 font-medium">Course</th><th className="px-4 py-2.5 text-right font-medium">Assessed</th><th className="px-4 py-2.5 text-right font-medium">Average</th><th className="px-4 py-2.5 text-right font-medium">Meeting</th></tr></thead>
                    <tbody>{outcomeRows.map((o) => <tr key={`${o.outcome}|${o.course}|${o.term}`} className="border-t border-line"><td className="px-4 py-2.5 font-medium">{ABET_OUTCOMES.find((x) => x.id === o.outcome)?.label ?? o.outcome}</td><td className="px-4 py-2.5 text-muted">{o.course} · {o.term}</td><td className="px-4 py-2.5 text-right tabular-nums">{o.students}</td><td className="px-4 py-2.5 text-right tabular-nums">{o.average}%</td><td className="px-4 py-2.5 text-right tabular-nums">{o.meeting}%</td></tr>)}</tbody>
                  </table>
                </div>
              ) : <p className="mt-2 text-sm text-muted">When faculty tag rubric rows with an ABET outcome and release grades, attainment by outcome and course shows here: the table your self-study needs.</p>}
              <p className="mt-2 text-xs text-faint">Aggregates only, for courses with 3 or more students assessed. Never a student&apos;s name or grade.</p>
            </div>
          )}
        </section>
      )}

      {/* Classes: yours this term, then the rest. Faculty start them here. (A school admin who teaches
          nothing doesn't need an empty list.) */}
      {coursesB && classes.some((c) => !["owner", "admin", "moderator"].includes(c.role)) && <div className="mt-8"><CheckInForm /></div>}

      {dueNext.length > 0 && (
        <section className="mt-8" aria-labelledby="school-due">
          <h2 id="school-due"><Kicker>Due next</Kicker></h2>
          <ul className="glass-card mt-3 divide-y divide-[color-mix(in_oklab,var(--border)_70%,transparent)] rounded-2xl px-5">
            {dueNext.map((d) => {
              const late = d.due_at && new Date(d.due_at).getTime() < nowMs;
              return (
                <li key={d.id}>
                  <Link href={`/c/${d.community_id}/course/a/${d.id}`} className="group flex items-center gap-3 py-3">
                    <ClipboardList className="size-4 shrink-0 text-text-2" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium group-hover:underline">{d.title}</span>
                      <span className="block truncate text-xs text-muted">{d.course}{d.kind === "quiz" ? " · Quiz" : ""}{d.group_work ? " · Group work" : ""} · {d.points} points</span>
                    </span>
                    <span suppressHydrationWarning className={cn("shrink-0 text-xs font-medium", late ? "text-danger" : "text-text-2")}>{late ? "Missing" : dueText(d.due_at, nowMs)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {(isFaculty || classes.length > 0 || !runs) && <section className="mt-8" aria-labelledby="school-classes">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="school-classes"><Kicker>{isFaculty ? "Your classes" : `This semester · ${terms[0]}`}</Kicker></h2>
        </div>
        {isFaculty && <div className="mt-3 flex flex-col"><CreateClassForm terms={terms} /></div>}
        {classes.length ? (
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {[...now, ...other].map((c) => {
              const teaches = ["owner", "admin", "moderator"].includes(c.role);
              return (
                <li key={c.id} className="glass-card rounded-xl p-4">
                  <Link href={`/c/${c.id}`} className="group flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block font-mono text-[11px] text-faint">{c.course} · {c.term}</span>
                      <span className="mt-0.5 block truncate font-medium group-hover:underline">{c.name.replace(/^[^·]+·\s*/, "")}</span>
                    </span>
                    {teaches && c.waiting > 0 && <span className="shrink-0 rounded-full border border-dashed border-wait px-2 py-0.5 text-xs text-text-2">{c.waiting} to verify</span>}
                  </Link>
                  {courses && <Link href={`/c/${c.id}/course`} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-text-2 hover:text-text"><ClipboardList className="size-3.5" aria-hidden="true" /> {teaches ? "Course and gradebook" : "Course and grades"} <ArrowRight className="size-3.5" aria-hidden="true" /></Link>}
                  <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-muted"><span>{Math.max(0, c.member_count - 1)} students</span><span>{c.projects} {c.projects === 1 ? "project" : "projects"}</span>{teaches && <span className="inline-flex items-center gap-1"><Lock className="size-3" aria-hidden="true" /> Private to the class</span>}</p>
                  {!teaches && (() => {
                    const st = standing.get(c.id);
                    return (
                      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-2 text-xs">
                        {st && (st.verified || st.waiting) ? (
                          <>
                            <span className="inline-flex items-center gap-1 text-ok"><BadgeCheck className="size-3.5" aria-hidden="true" /> {st.verified} verified</span>
                            {st.waiting > 0 && <span className="inline-flex items-center gap-1 text-text-2"><span aria-hidden="true" className="block size-3 rounded-full border-2 border-dashed border-wait" /> {st.waiting} waiting for your professor</span>}
                          </>
                        ) : <span className="text-muted">Nothing logged yet. Open the class to start your project.</span>}
                      </p>
                    );
                  })()}
                  {teaches && (
                    <details className="mt-2 text-sm">
                      <summary className="cursor-pointer text-muted hover:text-text">Roster</summary>
                      <RosterForm cid={c.id} />
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {isFaculty ? "No classes yet. Start one, paste its roster, and your students are in it with their school email." : official || schoolPortal ? "No classes yet. When your professor adds your class with your school email, it shows up here and you're in it." : "When your school joins, your classes show up here, each with its projects and groups."}
          </p>
        )}
        {teaching.length > 0 && <p className="mt-2 text-xs text-faint">Students log milestones on their class projects; you verify the work and each person&apos;s part from the class page. Verified work shows on their record with the class and the term.</p>}
      </section>}

      {/* The school's verified clubs. */}
      <section className="mt-10" aria-labelledby="school-clubs">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="school-clubs"><Kicker>Verified clubs · {clubs.length}</Kicker></h2>
          <Link href="/communities?tab=discover" className="text-sm text-muted hover:text-text">Find a club</Link>
        </div>
        {clubs.length ? (
          <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {clubs.map((c) => (
              <li key={c.id}>
                <Link href={`/c/${c.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm transition hover:border-line-strong">
                  <span className="inline-flex min-w-0 items-center gap-2"><BadgeCheck className="size-4 shrink-0 text-ok" aria-hidden="true" /><span className="truncate font-medium">{c.name}</span></span>
                  <span className="shrink-0 text-xs text-muted">{c.member_count} {c.member_count === 1 ? "member" : "members"}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm leading-relaxed text-muted">No verified clubs yet. A club officer can ask to be verified as one of {name}&apos;s clubs from the club&apos;s Manage page.</p>
        )}
      </section>

      {/* Clubs asking to be verified: placed by the campus, decided by the dean's office (BRA-7). */}
      {isStaff && campusAdminsB && (
        <section id="club-requests" className="mt-10 scroll-mt-24" aria-labelledby="club-requests-h">
          <h2 id="club-requests-h"><Kicker>Clubs asking to be verified{queue.length ? ` · ${queue.length}` : ""}</Kicker></h2>
          <p className="mt-1 text-sm text-muted">The campus places each request in a college; that college&apos;s dean&apos;s office verifies it. Reminders go out after one week, and to campus admins after two.</p>
          <div className="mt-4"><ClubRequests domain={domain} queue={queue} rows={scope} chairsVerify={chairsVerify} campusAdmin={campusAdmin} /></div>
        </section>
      )}

      {/* Admins and structure: colleges, departments and who runs each, scoped to what you can see. */}
      {isStaff && scope.length > 0 && (
        <section className="mt-10" aria-labelledby="school-structure">
          <h2 id="school-structure"><Kicker>Admins and structure</Kicker></h2>
          <p className="mt-1 text-sm text-muted">Each college and department sees only its own clubs, classes and students. Brazework sets up campus admins; everyone else is added from here.</p>
          <div className="mt-4"><CampusAdmins domain={domain} rows={scope} staff={staff} items={placeable} me={user.id} /></div>
        </section>
      )}

      {/* The school's admins keep the faculty list: only people on it can start a class. */}
      {runs && (
        <section className="mt-10" aria-labelledby="school-faculty">
          <h2 id="school-faculty"><Kicker>Faculty · {faculty.length}</Kicker></h2>
          <p className="mt-1 text-xs text-faint">Only people on this list, signed in with that school email, can start a class and verify its projects. Anyone else with a school email can&apos;t.</p>
          <div className="mt-3 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <FacultyForm domain={domain} />
            <ul className="flex max-h-80 flex-col divide-y divide-line overflow-y-auto rounded-xl border border-line bg-surface text-sm">
              {faculty.map((f) => (
                <li key={f.email} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <span className="min-w-0"><span className="block truncate font-medium">{f.name || f.email}</span><span className="block truncate text-xs text-muted">{f.title ? `${f.title} · ` : ""}{f.email}</span></span>
                  <RemoveFaculty domain={domain} email={f.email} />
                </li>
              ))}
              {!faculty.length && <li className="px-4 py-6 text-center text-muted">No faculty yet. Paste or upload the list.</li>}
            </ul>
          </div>
        </section>
      )}

      {/* What the portal is, for a student whose school hasn't joined: what to expect. */}
      {!official && !runs && !isFaculty && classes.length === 0 && (
        <section className="mt-10" aria-labelledby="school-soon">
          <h2 id="school-soon"><Kicker>When your school joins</Kicker></h2>
          <ul className="mt-3 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
            {[
              { icon: BookOpen, title: "Your classes", body: "Each class's course in one place: modules, assignments, due dates and grades, with its projects and groups." },
              { icon: ClipboardCheck, title: "Verified class projects", body: "Your professor verifies the work and each person's part, by class and term." },
              { icon: Users, title: "Yours after graduation", body: "Move to a personal email when you graduate and keep every project and signature." },
            ].map((x) => (
              <li key={x.title} className="bg-surface p-4">
                <x.icon className="size-4 text-text-2" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium">{x.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted">{x.body}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className={cn("mt-10 inline-flex items-center gap-1.5 text-xs text-faint")}><ShieldCheck className="size-3.5" aria-hidden="true" /> Class work stays private to the class unless you share it. A grade is seen only by its student and the class&apos;s staff, never on a profile.</p>
    </>
  );
}
