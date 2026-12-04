import type { Metadata } from "next";
import { ArrowRight, BadgeCheck, Building2, ClipboardCheck, Download, FolderGit2, Globe, GraduationCap, Layers, Lock, PenLine, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LiveRefresh } from "@/components/app/live-refresh";
import { SchoolSponsors } from "@/components/app/sponsors-engaged";
import { NextStrip, nextButtonCls } from "@/components/app/next-strip";
import { EmptyState, Skeleton } from "@/components/app/page-ui";
import { RecordChip } from "@/components/app/record-chips";
import { Ledger, PlaceBar, Row, Rows, SectionHead, btnCls } from "@/components/app/workspace";
import { dbFeatures } from "@/lib/db-features";
import { requestTime } from "@/lib/forge";
import { termsAround } from "@/lib/school-roster";
import { BarList, ChartCard, Figure, Legend, Ring, WeekChart, type BarRow, type WeekEntry } from "@/components/app/charts";
import { fmtHours, medianHoursToSign, signedStreak, weekHint, weekly, weeklySigned, type Mark } from "@/lib/school-analytics";
import { getViewer } from "@/lib/supabase/server";
import { CreateClassForm, FacultyForm, RemoveFaculty } from "./portal-forms";
import { CampusAdmins, type Placeable } from "./campus-admins";
import { ClubRequests, type QueueRow } from "./club-requests";
import { N, SchoolHero, type LatestSigned } from "./school-hero";
import { needsYou } from "@/lib/school-requests";
import { myTitle, scopeTree, type ScopeRow, type ScopeUnit, type StaffRow } from "@/lib/school-scope";

export const metadata: Metadata = { title: "Your school" };

// Your school (the school-first realignment, 2026-11-26, docs/strategy.md; supabase/school-portal.sql).
// Your confirmed school email places you at your school. Brazework sits beside the school's LMS: no
// courses, grades, quizzes or attendance here (BRA-12). What's here is the loop: classes and clubs,
// the projects in them, and the work faculty and officers sign, which goes on each student's record.
// One place, four tabs, shown by what you are:
// - Overview: your one next step, your numbers and your classes (the school's admins see the school's).
// - Classes: this semester and the rest; faculty start classes here.
// - Clubs: the school's verified clubs, and those asking to be verified (the dean's offices).
// - Admin: faculty, colleges and departments, and who runs each (the school's admins).
// It re-renders as work moves (LiveRefresh), so a signature or a new class project shows without a reload.

type Tab = "overview" | "classes" | "clubs" | "admin";

export default function SchoolPage({ searchParams }: PageProps<"/school">) {
  return (
    <div className="mx-auto max-w-3xl lg:max-w-5xl">
      <LiveRefresh tables={["projects", "notifications", "community_members", "communities"]} every={30} />
      <Suspense fallback={<><Skeleton className="h-12" /><Skeleton className="mt-6 h-20" /><Skeleton className="mt-6 h-64" /></>}>
        <School searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type Club = { id: string; name: string; member_count: number; verified_at: string | null };
type Klass = { id: string; name: string; course: string; term: string; role: string; member_count: number; projects: number; waiting: number };
// plans_signed and results_signed come with supabase/class-signoffs.sql (BRA-9).
type Overview = { students: number; faculty: number; classes: number; class_projects: number; verified_in_classes: number; verified_in_clubs: number; clubs: number; active_clubs: number; plans_signed?: number; results_signed?: number; by_class: { id: string; name: string; term: string; members: number; projects: number; verified: number; plans_signed?: number; results_signed?: number }[] };
type Faculty = { email: string; name: string; title: string };

const TEACHES = ["owner", "admin", "moderator"];
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const courseOf = (c: { course?: string; name: string }) => c.course || c.name.split("·")[0].trim();
const titleOf = (name: string) => name.replace(/^[^·]+·\s*/, "");

async function School({ searchParams }: { searchParams: PageProps<"/school">["searchParams"] }) {
  const { supabase, user } = await getViewer();
  if (!user) redirect("/login");
  const sp = await searchParams;
  const mine = (await supabase.rpc("my_school")).data as { domain?: string; school?: string } | null;

  if (!mine?.domain)
    return (
      <>
        <PlaceBar place="school" label="School" heading />
        <EmptyState icon={<GraduationCap className="size-6" />} title="Add your school email"
          body="Brazework places you at your school from your university email. Add it in Settings and your school, its clubs and your classes show up here."
          action={<Link href="/settings" className={nextButtonCls}>Open Settings</Link>} />
      </>
    );

  const domain = mine.domain;
  const name = mine.school || domain;
  const { schoolLinks, schoolPortal, campusAdmins, campusAdminsB, schoolShowcase } = await dbFeatures();
  // Join any class whose roster has your email before reading your classes.
  if (schoolPortal) await supabase.rpc("sync_my_classes");
  const [org, clubsRes, classesRes, facultyRes, runsRes, staffRes] = await Promise.all([
    schoolLinks ? supabase.from("organizations").select("official").eq("type", "school").eq("domain", domain).maybeSingle() : Promise.resolve({ data: null }),
    schoolLinks ? supabase.rpc("school_clubs", { p_domain: domain }) : Promise.resolve({ data: [] }),
    schoolPortal ? supabase.rpc("my_classes") : Promise.resolve({ data: [] }),
    schoolPortal ? supabase.rpc("is_faculty", { p_domain: domain }) : Promise.resolve({ data: false }),
    schoolPortal ? supabase.rpc("runs_school", { p_domain: domain }) : Promise.resolve({ data: false }),
    campusAdmins ? supabase.rpc("is_school_staff", { p_domain: domain }) : Promise.resolve({ data: false }),
  ]);
  const official = (org.data as { official?: boolean } | null)?.official === true;
  const clubs = (clubsRes.data ?? []) as Club[];
  const classes = (classesRes.data ?? []) as Klass[];
  const isFaculty = facultyRes.data === true;
  const runs = runsRes.data === true;
  const isStaff = staffRes.data === true;
  const terms = termsAround(new Date(requestTime()));
  const teaching = classes.filter((c) => TEACHES.includes(c.role));
  const studying = classes.filter((c) => !TEACHES.includes(c.role));

  // A student's own record: every milestone they've asked to be signed, in classes, clubs or on their
  // own. Their standing in each class comes from the same rows.
  type MyMs = Mark & { id: string; title: string; project_id: string; community_id: string | null; community_name: string | null };
  const { data: myMsData } = await supabase.from("milestones").select("id, title, project_id, community_id, community_name, status, created_at, reviewed_at").eq("owner_id", user.id).neq("status", "draft").order("created_at", { ascending: false }).limit(1000);
  const myMs = (myMsData ?? []) as MyMs[];
  // Faculty: every milestone asked in the classes they teach (row-level security lets faculty read them).
  const teachIds = classes.filter((c) => TEACHES.includes(c.role)).map((c) => c.id);
  const { data: teachMsData } = teachIds.length ? await supabase.from("milestones").select("id, title, project_id, community_id, status, created_at, reviewed_at").in("community_id", teachIds).neq("status", "draft").limit(3000) : { data: [] };
  const teachMs = (teachMsData ?? []) as (Mark & { id: string; title: string; project_id: string; community_id: string })[];
  const standing = new Map<string, { signed: number; waiting: number }>();
  for (const m of myMs.filter((x) => x.community_id && studying.some((c) => c.id === x.community_id)) as { community_id: string; status: string }[]) {
    const s = standing.get(m.community_id) ?? { signed: 0, waiting: 0 };
    if (m.status === "verified") s.signed++; else if (m.status === "pending" || m.status === "disputed") s.waiting++;
    standing.set(m.community_id, s);
  }

  const [overviewRes, facultyList] = runs
    ? await Promise.all([supabase.rpc("school_overview", { p_domain: domain }), supabase.from("school_faculty").select("email, name, title").eq("domain", domain).order("name").limit(500)])
    : [{ data: null }, { data: [] }];
  const overview = overviewRes.data as Overview | null;
  // The dean's analytics come from the evidence export (who, where, who signed, when), never from the
  // work itself: class work stays with its students and faculty.
  // signoff (class-signoffs.sql, BRA-9): "plan" for a professor's signed plan, "result" for a result they
  // signed at the end. Plans aren't milestones, so the milestone charts leave them out.
  type Evidence = { student: string; project?: string; milestone: string; setting: string; verified_by: string | null; verifier_role: string | null; verified_on: string | null; milestone_id: string | null; signoff?: string };
  const exported = runs ? (((await supabase.rpc("school_evidence", { p_domain: domain })).data ?? []) as Evidence[]) : [];
  const evidence = exported.filter((e) => e.signoff !== "plan");
  // The professor's signatures at the start and the end, newest first.
  const classSigned = exported.filter((e) => e.signoff === "plan" || e.signoff === "result").slice(0, 8);
  const faculty = (facultyList.data ?? []) as Faculty[];

  // Campus admins (campus-admins.sql, BRA-7): everyone with a role at the school sees their own part of it.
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
  // The proof each club gave (a page on the school's site), readable by the staff who handle the request.
  const { data: proofRows } = queue.length ? await supabase.from("club_school_links").select("community_id, evidence_url").in("community_id", queue.map((q) => q.community_id)) : { data: [] };
  const clubProof = Object.fromEntries(((proofRows ?? []) as { community_id: string; evidence_url: string | null }[]).filter((r) => /^https?:\/\//i.test(r.evidence_url ?? "")).map((r) => [r.community_id, r.evidence_url as string]));
  // What waits on you: a request to place (campus) or to decide (the dean's office). The rest of the
  // queue is in your part of the school but someone else's call.
  const actionable = queue.filter(needsYou);
  const toPlace = actionable.filter((r) => !r.unit_id).length;
  // Your part of the school, for a college or department's people: the top of your tree (its counts
  // include what's below it) and the units under it.
  const tree = scopeTree(scope);
  const myUnits = tree.filter((u) => u.kind !== "campus");
  const scoped = !runs && myUnits.length > 0;
  const sum = (k: "classes" | "clubs" | "students" | "verified") => myUnits.reduce((n, u) => n + u[k], 0);
  const colleges = tree.find((u) => u.kind === "campus") ? tree.filter((u) => u.kind !== "campus") : [];
  const placedClasses = placeable.filter((p) => p.kind === "class");

  const role = runs ? "Campus admin" : (isStaff && myTitle(scope)) || (isFaculty ? "Faculty" : classes.length ? "Student" : null);
  const admin = runs || (isStaff && scope.length > 0);
  const tabs: { id: Tab; label: string; href: string; count?: number }[] = [
    { id: "overview", label: "Overview", href: "/school" },
    { id: "classes", label: "Classes", href: "/school?tab=classes" },
    { id: "clubs", label: "Clubs", href: "/school?tab=clubs", count: actionable.length || undefined },
    ...(admin ? [{ id: "admin" as const, label: "Admin", href: "/school?tab=admin" }] : []),
  ];
  const tab: Tab = tabs.some((t) => t.id === sp.tab) ? (sp.tab as Tab) : "overview";
  const toSign = teaching.reduce((n, c) => n + c.waiting, 0);
  const firstToSign = teaching.find((c) => c.waiting > 0);
  const notStarted = studying.find((c) => !standing.get(c.id) && c.term === terms[0]);
  const myWaiting = studying.reduce((n, c) => n + (standing.get(c.id)?.waiting ?? 0), 0);

  // Analytics (lib/school-analytics.ts, components/app/charts.tsx), by role.
  const now = requestTime();
  // The dean: signed work week by week, where it's signed, who signs, how many students have some.
  const schoolWeeks = weeklySigned(evidence.map((e) => e.verified_on), now, 12);
  const bySetting = [...evidence.reduce((m, e) => m.set(e.setting, (m.get(e.setting) ?? 0) + 1), new Map<string, number>())]
    .sort((a, b) => b[1] - a[1]);
  const classIdByName = new Map((overview?.by_class ?? []).map((c) => [c.name, c.id]));
  const clubIdByName = new Map(clubs.map((c) => [c.name, c.id]));
  const placeHref = (setting: string) => classIdByName.has(setting) ? `/c/${classIdByName.get(setting)}` : clubIdByName.has(setting) ? `/c/${clubIdByName.get(setting)}` : undefined;
  const settingRows: BarRow[] = bySetting.slice(0, 8).map(([setting, n]) => ({ key: setting, label: setting, signed: n, href: placeHref(setting), meta: classIdByName.has(setting) ? "Class" : "Club" }));
  const signerRows: BarRow[] = [...evidence.reduce((m, e) => { const k = e.verified_by || "A club officer"; const r = m.get(k) ?? { n: 0, role: e.verifier_role }; r.n++; return m.set(k, r); }, new Map<string, { n: number; role: string | null }>())]
    .sort((a, b) => b[1].n - a[1].n).slice(0, 6).map(([who, r]) => ({ key: who, label: who, signed: r.n, meta: r.role === "faculty" ? "Faculty" : r.role === "officer" ? "Club officer" : r.role === "sponsor" ? "Sponsor" : r.role ?? undefined }));
  const studentsWithSigned = new Set(evidence.map((e) => e.student)).size;
  const classesWithSigned = (overview?.by_class ?? []).filter((c) => c.verified > 0).length;
  // What a week opens to (week-chart.tsx). The dean's: who and where, to the class or club (the export
  // never carries a private milestone's title, school-showcase.sql).
  const schoolEntries: WeekEntry[] = evidence.filter((e) => e.verified_on).map((e, i) => ({ key: e.milestone_id ?? `p${i}`, at: `${e.verified_on}T12:00:00Z`, title: e.milestone, meta: `${e.student} · ${e.setting}${e.verified_by ? ` · signed by ${e.verified_by}` : ""}`, href: placeHref(e.setting) }));
  // Faculty: their classes week by week, each class's signed and waiting, how fast they sign.
  const teachWeeks = weekly(teachMs, now, 12);
  const teachRows: BarRow[] = teaching.map((c) => {
    const ms = teachMs.filter((m) => m.community_id === c.id);
    return { key: c.id, label: courseOf(c), href: `/c/${c.id}`, signed: ms.filter((m) => m.status === "verified").length, waiting: ms.filter((m) => m.status === "pending" || m.status === "disputed").length, meta: c.term ?? undefined };
  });
  const classNameOf = new Map(teaching.map((c) => [c.id, courseOf(c)]));
  const msEntry = (m: { id: string; title: string; project_id: string; status: string; created_at: string; reviewed_at?: string | null }, meta: string): WeekEntry | null => {
    const waiting = m.status === "pending" || m.status === "disputed";
    if (!waiting && !(m.status === "verified" && m.reviewed_at)) return null;
    return { key: m.id, at: waiting ? m.created_at : m.reviewed_at!, title: m.title, meta, href: `/projects/${m.project_id}#log`, waiting };
  };
  const teachEntries = teachMs.map((m) => msEntry(m, classNameOf.get(m.community_id) ?? "Your class")).filter((e): e is WeekEntry => !!e);
  // A student: their whole record week by week, where it was signed, their streak and pace.
  const myWeeks = weekly(myMs, now, 12);
  const myEntries = myMs.map((m) => msEntry(m, m.community_name || "On your own")).filter((e): e is WeekEntry => !!e);
  const mySignedAll = myMs.filter((m) => m.status === "verified").length;
  const myWaitingAll = myMs.filter((m) => m.status === "pending" || m.status === "disputed").length;
  const myStreak = signedStreak(myWeeks);
  const myWhere: BarRow[] = [...myMs.reduce((m, x) => {
    const k = x.community_name || "On your own";
    const r = m.get(k) ?? { signed: 0, waiting: 0, id: x.community_id };
    if (x.status === "verified") r.signed++; else if (x.status === "pending" || x.status === "disputed") r.waiting++;
    return m.set(k, r);
  }, new Map<string, { signed: number; waiting: number; id: string | null }>())]
    .sort((a, b) => b[1].signed - a[1].signed || b[1].waiting - a[1].waiting).slice(0, 6)
    .map(([k, r]) => ({ key: k, label: k, signed: r.signed, waiting: r.waiting, href: r.id ? `/c/${r.id}` : undefined }));

  // The impact sentence at the top (BRA-79), by what you are: the school's for its admins, a college or
  // department's for its people, a professor's own signing, a student's own record. Real counts only.
  const signedTeach = teachMs.filter((m) => m.status === "verified").length;
  const impact: React.ReactNode = runs && overview
    ? evidence.length
      ? <><N>{evidence.length.toLocaleString("en-US")}</N> signed {evidence.length === 1 ? "result" : "results"} from <N>{studentsWithSigned.toLocaleString("en-US")}</N> {studentsWithSigned === 1 ? "student" : "students"}, across <N>{classesWithSigned}</N> {classesWithSigned === 1 ? "class" : "classes"} and <N>{overview.clubs}</N> verified {overview.clubs === 1 ? "club" : "clubs"}. Each one signed by the professor or officer who saw it.</>
      : <>Nothing signed yet. As faculty and club officers sign what their students build, it adds up here, ready to show.</>
    : scoped
      ? <><N>{sum("verified").toLocaleString("en-US")}</N> signed {sum("verified") === 1 ? "result" : "results"} across <N>{sum("classes")}</N> {sum("classes") === 1 ? "class" : "classes"} and <N>{sum("clubs")}</N> {sum("clubs") === 1 ? "club" : "clubs"}, with <N>{sum("students").toLocaleString("en-US")}</N> {sum("students") === 1 ? "student" : "students"} in them.</>
      : teaching.length
        ? <>You&apos;ve signed <N>{signedTeach}</N> {signedTeach === 1 ? "result" : "results"} in <N>{teaching.length}</N> {teaching.length === 1 ? "class" : "classes"}{toSign ? <>, and <N>{toSign}</N> {toSign === 1 ? "is" : "are"} waiting for you</> : ""}.</>
        : myMs.length
          ? <><N>{mySignedAll}</N> signed {mySignedAll === 1 ? "result" : "results"} on your record{myWaitingAll ? <>, <N>{myWaitingAll}</N> waiting to be signed</> : ""}. They stay yours after you graduate.</>
          : undefined;
  // The latest signature at the school, for the people who run it (from the evidence export).
  const newest = runs ? evidence.filter((e) => e.verified_on && e.verified_by).sort((a, b) => (b.verified_on ?? "").localeCompare(a.verified_on ?? ""))[0] : undefined;
  const roleName = (r: string | null) => r === "faculty" ? "Faculty" : r === "officer" ? "Club officer" : r === "sponsor" ? "Sponsor" : r ?? undefined;
  const latest: LatestSigned | null = newest ? { title: newest.milestone, who: newest.student, where: newest.setting, signer: newest.verified_by!, role: roleName(newest.verifier_role), on: newest.verified_on, href: placeHref(newest.setting) } : null;

  return (
    <>
      <PlaceBar place="school" label="School" tabs={tabs} active={tab}
        actions={(runs || (official && schoolShowcase)) ? (
          <>
            {/* The public showcase (school-showcase.sql): what students made public and someone signed. */}
            {official && schoolShowcase && <Link href={`/showcase/${domain}`} target="_blank" className={btnCls}><Globe /> Public showcase</Link>}
            {runs && <a href="/school/evidence" className={btnCls}><Download /> Export evidence</a>}
          </>
        ) : undefined} />

      {/* The page head (school-hero.tsx, BRA-79): the school's name, what it has to show in one
          sentence of real numbers by what you are, what needs you as chips you can open (the next
          step below shows only the first), and for the people who run it, the latest signature. */}
      <SchoolHero
        eyebrow={<><span className="font-mono">{domain}</span>{role && <><span aria-hidden="true">·</span><span>{role}</span></>}</>}
        name={name}
        impact={impact}
        latest={tab === "overview" ? latest : null}
        chips={(official || toSign > 0 || actionable.length > 0) ? (
          <>
            {official && <RecordChip tone="signed">On Brazework</RecordChip>}
            {toSign > 0 && firstToSign && <RecordChip tone="waiting" n={toSign} href={`/c/${firstToSign.id}#to-sign`}>waiting for you</RecordChip>}
            {actionable.length > 0 && <RecordChip tone="waiting" n={actionable.length} href="/school?tab=clubs#club-requests">{actionable.length === 1 ? "club to verify" : "clubs to verify"}</RecordChip>}
          </>
        ) : undefined} />

      {tab === "overview" && (
        <div className="flex flex-col gap-8">
          {/* Not on Brazework yet: what the student's school would get. */}
          {!official && !runs && !isFaculty && (
            <NextStrip icon={<GraduationCap />} action={<Link href="/schools" className={nextButtonCls}>What schools get <ArrowRight className="size-3.5" aria-hidden="true" /></Link>}>
              {name} isn&apos;t on Brazework yet. Your record is already here with your school email; show a professor or your dean what they&apos;d get.
            </NextStrip>
          )}

          {/* The one next step, by what waits on you first. */}
          {(official || runs || isFaculty) && (
            toSign > 0 && firstToSign ? (
              <NextStrip icon={<ClipboardCheck />} action={<Link href={`/c/${firstToSign.id}#to-sign`} className={nextButtonCls}>Review and sign</Link>}>
                {toSign === 1 ? "One milestone is" : `${toSign} milestones are`} waiting for your signature{teaching.filter((c) => c.waiting).length > 1 ? " across your classes" : ` in ${courseOf(firstToSign)}`}.
              </NextStrip>
            ) : actionable.length > 0 ? (
              <NextStrip icon={<ShieldCheck />} action={<Link href="/school?tab=clubs#club-requests" className={nextButtonCls}>{toPlace ? "Place them" : "Review"}</Link>}>
                {toPlace
                  ? <>{toPlace === 1 ? "One club is" : `${toPlace} clubs are`} asking to be verified and {toPlace === 1 ? "needs" : "need"} a college. Place {toPlace === 1 ? "it" : "them"}, and that dean&apos;s office decides.</>
                  : <>{actionable.length === 1 ? "One club is" : `${actionable.length} clubs are`} waiting for your office to verify {actionable.length === 1 ? "it" : "them"} as {name} {actionable.length === 1 ? "club" : "clubs"}.</>}
              </NextStrip>
            ) : notStarted ? (
              <NextStrip icon={<FolderGit2 />} action={<Link href={`/c/${notStarted.id}#projects`} className={nextButtonCls}>Start it</Link>}>
                Start your group&apos;s project in {courseOf(notStarted)}, then log milestones with their proof for your professor to sign.
              </NextStrip>
            ) : myWaiting > 0 ? (
              <NextStrip icon={<PenLine />} action={<Link href="/projects" className={nextButtonCls}>Your projects</Link>}>
                {myWaiting === 1 ? "One milestone is" : `${myWaiting} milestones are`} waiting for your professor to sign. Keep building and log the next one.
              </NextStrip>
            ) : null
          )}

          {/* The school's numbers, for its admins. */}
          {runs && overview && (
            <section aria-labelledby="school-numbers">
              <SectionHead id="school-numbers" title="Your school on Brazework" note="Export evidence lists every signed milestone, who signed it and the proof; what a student keeps private stays private" />
              <Ledger label="Your school on Brazework" cells={[
                // school_overview counts everyone at the school with a confirmed email, faculty and admins too.
                { label: "On Brazework", value: overview.students.toLocaleString("en-US"), hint: `Including ${overview.faculty} faculty` },
                { label: "Class projects", value: overview.class_projects, href: "/school?tab=classes", hint: plural(overview.classes, "class", "classes") },
                { label: "Signed in classes", value: overview.verified_in_classes, tone: overview.verified_in_classes ? "ok" : undefined, hint: "By faculty" },
                { label: "Signed in clubs", value: overview.verified_in_clubs, tone: overview.verified_in_clubs ? "ok" : undefined, hint: "By club officers" },
                { label: "Verified clubs", value: overview.clubs, href: "/school?tab=clubs", hint: `${overview.active_clubs} active` },
              ]} />
            </section>
          )}

          {/* Class projects signed by the professor at the start (the plan) and the end (the result),
              class-signoffs.sql, BRA-9. The export marks each one in its "Class sign-off" column. */}
          {runs && overview && overview.plans_signed !== undefined && (
            <section id="class-signoffs" aria-labelledby="class-signoffs-h" className="scroll-mt-24">
              <SectionHead id="class-signoffs-h" title="Class projects, signed at the start and the end" note="The professor signs each team's plan and its result. Helps as evidence for ABET; the export lists every signature" />
              <Ledger label="Class projects, signed at the start and the end" cells={[
                { label: "Class projects", value: overview.class_projects, href: "/school?tab=classes" },
                { label: "Plans signed", value: overview.plans_signed, tone: overview.plans_signed ? "ok" : undefined, hint: "At the start" },
                { label: "Signed at the end", value: overview.results_signed ?? 0, tone: overview.results_signed ? "ok" : undefined, hint: "The result, by the professor" },
              ]} />
              {classSigned.length > 0 && (
                <Rows label="Signed lately at the start and the end" className="mt-3">
                  {classSigned.map((e, i) => (
                    <Row key={`${e.signoff}-${e.milestone_id ?? i}`} href={placeHref(e.setting)}
                      leading={<BadgeCheck className="size-4 text-ok" />}
                      title={e.signoff === "plan" ? `Plan: ${e.project || "a class project"}` : e.milestone}
                      meta={`${e.student} · ${e.setting}${e.verified_by ? ` · signed by ${e.verified_by}` : ""}`}
                      columns={<><span className="text-faint">{e.signoff === "plan" ? "Start" : "End"}</span>{e.verified_on && <span className="tabular-nums">{new Date(`${e.verified_on}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</span>}</>} />
                  ))}
                </Rows>
              )}
            </section>
          )}

          {/* A college or department's people: their part of the school, as the campus sees the whole. */}
          {scoped && (
            <section aria-labelledby="my-part-h">
              <SectionHead id="my-part-h" title={myUnits.length === 1 ? myUnits[0].name : "Your part of the school"} note={myUnits.length === 1 ? (myUnits[0].kind === "college" ? "Your college, with its departments" : "Your department") : undefined}
                action={<Link href="/school?tab=admin" className="text-[13px] text-muted hover:text-text">People and structure</Link>} />
              <Ledger label="Your part of the school" cells={[
                { label: "Classes", value: sum("classes"), href: "/school?tab=classes" },
                { label: "Students", value: sum("students"), hint: "In its classes and clubs" },
                { label: "Signed results", value: sum("verified"), tone: sum("verified") ? "ok" : undefined, hint: "By faculty and officers" },
                { label: "Verified clubs", value: sum("clubs"), href: "/school?tab=clubs" },
                { label: "Clubs waiting", value: queue.length, href: "/school?tab=clubs#club-requests", tone: queue.length ? "wait" : undefined, hint: actionable.length ? `${actionable.length} on you` : "None on you" },
              ]} />
              {myUnits.some((u) => u.children.length > 0) && (
                <div className="mt-4"><UnitRows units={myUnits.flatMap((u) => u.children)} label="Departments" /></div>
              )}
            </section>
          )}

          {/* Analytics for the school's admins: from the evidence export, never the work itself. */}
          {runs && overview && (
            <section id="analytics" aria-labelledby="analytics-h" className="@container scroll-mt-24">
              <SectionHead id="analytics-h" title="Signed work at your school" note="The last 12 weeks, classes and verified clubs" action={<Legend waiting={false} />} />
              <div className="grid grid-cols-1 gap-3 @3xl:grid-cols-[minmax(0,1fr)_17rem]">
                <ChartCard title="Signed each week" aside={weekHint(schoolWeeks)}>
                  <WeekChart weeks={schoolWeeks} label="Signed milestones per week" waiting={false} height={148} entries={schoolEntries} />
                </ChartCard>
                <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @3xl:grid-cols-1">
                  <ChartCard title="Classes with signed work">
                    <Ring part={classesWithSigned} whole={overview.by_class.length} label={classesWithSigned === overview.by_class.length && classesWithSigned ? "Every class" : "Have signed work"} size={72} />
                  </ChartCard>
                  <ChartCard title="Students with signed work">
                    <Figure value={studentsWithSigned} label="Have signed work on their record" hint="Across classes and verified clubs" tone={studentsWithSigned ? "ok" : undefined} />
                  </ChartCard>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 @2xl:grid-cols-2">
                <ChartCard title="Where work gets signed" aside={`${bySetting.length} ${bySetting.length === 1 ? "place" : "places"}`}>
                  <BarList rows={settingRows} label="Signed milestones by class and club" empty="Nothing signed yet. Classes and verified clubs show here as their work is signed." />
                </ChartCard>
                <ChartCard title="Who signs" aside="Faculty and club officers">
                  <BarList rows={signerRows} label="Signatures by signer" empty="No one has signed yet." />
                </ChartCard>
              </div>
            </section>
          )}

          {runs && <Suspense fallback={null}><SchoolSponsors domain={domain} /></Suspense>}

          {/* Analytics for faculty: their classes. */}
          {teaching.length > 0 && (
            <section id="teaching-analytics" aria-labelledby="teaching-analytics-h" className="@container scroll-mt-24">
              <SectionHead id="teaching-analytics-h" title="Your classes at a glance" note="The last 12 weeks" action={<Legend />} />
              <div className="grid grid-cols-1 gap-3 @3xl:grid-cols-[minmax(0,1fr)_17rem]">
                <ChartCard title="Signed and waiting, week by week" aside={weekHint(teachWeeks)}>
                  <WeekChart weeks={teachWeeks} label="Milestones in your classes per week" entries={teachEntries} />
                </ChartCard>
                <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @3xl:grid-cols-1">
                  <ChartCard title="Waiting for you">
                    <Figure value={toSign} label={toSign ? "Sign or decline them" : "All caught up"} tone={toSign ? "wait" : undefined} />
                  </ChartCard>
                  <ChartCard title="Time to sign">
                    <Figure value={fmtHours(medianHoursToSign(teachMs))} label="Median, asked to signed" />
                  </ChartCard>
                </div>
              </div>
              {teachRows.length > 1 && (
                <ChartCard title="By class" className="mt-3">
                  <BarList rows={teachRows} label="Signed and waiting by class" />
                </ChartCard>
              )}
            </section>
          )}

          {/* The campus's colleges at a glance, for its admins. */}
          {runs && colleges.length > 0 && (
            <section aria-labelledby="colleges-h">
              <SectionHead id="colleges-h" title="Colleges" count={colleges.length} note="Each sees only its own classes, clubs and students"
                action={<Link href="/school?tab=admin" className="text-[13px] text-muted hover:text-text">People and structure</Link>} />
              <UnitRows units={colleges} label="Colleges" />
            </section>
          )}

          {/* A student's own analytics: their record, wherever it was signed. */}
          {!runs && !isFaculty && myMs.length > 0 && (
            <section id="your-record" aria-labelledby="your-record-h" className="@container scroll-mt-24">
              <SectionHead id="your-record-h" title="Your record" note="Your own numbers, across classes and clubs" action={<Legend />} />
              <div className="grid grid-cols-1 gap-3 @3xl:grid-cols-[minmax(0,1fr)_17rem]">
                <ChartCard title="Your milestones, week by week" aside={myStreak > 1 ? `${myStreak}-week streak` : weekHint(myWeeks)}>
                  <WeekChart weeks={myWeeks} label="Your milestones per week" entries={myEntries} />
                </ChartCard>
                <div className="grid grid-cols-1 gap-3 @md:grid-cols-2 @3xl:grid-cols-1">
                  <ChartCard title="Signed work">
                    <Figure value={mySignedAll} label="On your record" tone={mySignedAll ? "ok" : undefined} hint={<Link href="/profile#proof" className="underline-offset-4 hover:underline">See your record</Link>} />
                  </ChartCard>
                  <ChartCard title="Waiting">
                    <Figure value={myWaitingAll} label={myWaitingAll ? "Asked, not signed yet" : "Nothing waiting"} tone={myWaitingAll ? "wait" : undefined} hint={`Median to sign: ${fmtHours(medianHoursToSign(myMs))}`} />
                  </ChartCard>
                </div>
              </div>
              {myWhere.length > 0 && (
                <ChartCard title="Where your work was signed" className="mt-3">
                  <BarList rows={myWhere} label="Your milestones by class and club" />
                </ChartCard>
              )}
            </section>
          )}

          {/* Your classes: what you teach, then what you take. */}
          {teaching.length > 0 && (
            <section aria-labelledby="teaching-h">
              <SectionHead id="teaching-h" title="Classes you teach" count={teaching.length} action={<Link href="/school?tab=classes" className="text-[13px] text-muted hover:text-text">All classes</Link>} />
              <ClassRows classes={teaching} teach />
            </section>
          )}
          {studying.length > 0 && (
            <section aria-labelledby="studying-h">
              <SectionHead id="studying-h" title={`Your classes · ${terms[0]}`} count={studying.filter((c) => c.term === terms[0]).length} />
              <ClassRows classes={studying.filter((c) => c.term === terms[0]).length ? studying.filter((c) => c.term === terms[0]) : studying} standing={standing} />
            </section>
          )}

          {/* The school's classes, for its admins: what each has built and had signed. */}
          {runs && overview && overview.by_class.length > 0 && (
            <section aria-labelledby="school-classes-h">
              <SectionHead id="school-classes-h" title="Classes at your school" count={overview.by_class.length} />
              <SchoolClassRows rows={overview.by_class} />
            </section>
          )}

          {/* The school's verified clubs, a few at a glance (all of them under Clubs). */}
          {!runs && clubs.length > 0 && (
            <section aria-labelledby="overview-clubs-h">
              <SectionHead id="overview-clubs-h" title="Verified clubs" count={clubs.length} action={<Link href="/school?tab=clubs" className="text-[13px] text-muted hover:text-text">All clubs</Link>} />
              <Rows label="Verified clubs">
                {clubs.slice(0, 5).map((c) => (
                  <Row key={c.id} href={`/c/${c.id}`} leading={<BadgeCheck className="size-4 text-ok" />} title={c.name} columns={<span>{plural(c.member_count, "member")}</span>} />
                ))}
              </Rows>
            </section>
          )}

          {!classes.length && !runs && (
            <EmptyState icon={<GraduationCap className="size-6" />} title={isFaculty ? "Start your first class" : "No classes yet"}
              body={isFaculty ? "Start one and paste its roster: your students are in it with their school email. They log their project milestones; you sign what you saw."
                : official || schoolPortal ? "When your professor adds your class with your school email, it shows up here and you're in it." : "When your school joins, your classes show up here, each with its projects and who signed them."}
              action={isFaculty ? <Link href="/school?tab=classes" className={nextButtonCls}>Start a class</Link> : undefined} />
          )}

          {/* What the portal is, for a student whose school hasn't joined. */}
          {!official && !runs && !isFaculty && classes.length === 0 && (
            <section aria-labelledby="school-soon">
              <SectionHead id="school-soon" title="When your school joins" />
              <Rows label="What your school gets">
                <Row leading={<Users className="size-4 text-text-2" />} title="Your classes and their projects" meta="Your group builds on one class project; your professor sees every group." />
                <Row leading={<BadgeCheck className="size-4 text-ok" />} title="Work your professor signs" meta="Each signed milestone goes on your record with the class and the term." />
                <Row leading={<Lock className="size-4 text-text-2" />} title="Yours after graduation" meta="Move to a personal email when you graduate and keep every project and signature." />
              </Rows>
            </section>
          )}
        </div>
      )}

      {tab === "classes" && (
        <div className="flex flex-col gap-8">
          {isFaculty && <CreateClassForm terms={terms} />}
          {(() => {
            const now = classes.filter((c) => c.term === terms[0]);
            const other = classes.filter((c) => c.term !== terms[0]);
            return (
              <>
                <section aria-labelledby="now-h">
                  <SectionHead id="now-h" title={`This semester · ${terms[0]}`} count={now.length} />
                  {now.length ? <ClassRows classes={now} standing={standing} /> : (
                    <p className="text-[13px] text-muted">{isFaculty ? "You're not teaching a class this semester yet. Start one above and paste its roster." : admin ? "You're not in a class yourself this semester. Your school's classes are below." : "No classes this semester yet. When your professor adds your class with your school email, you're in it."}</p>
                  )}
                </section>
                {other.length > 0 && (
                  <section aria-labelledby="other-h">
                    <SectionHead id="other-h" title="Other terms" count={other.length} />
                    <ClassRows classes={other} standing={standing} />
                  </section>
                )}
              </>
            );
          })()}
          {scoped && (
            <section aria-labelledby="unit-classes-h">
              <SectionHead id="unit-classes-h" title={myUnits.length === 1 ? `Classes in ${myUnits[0].name}` : "Classes in your part of the school"} count={sum("classes")} note="Totals only: class work stays with its students and faculty" />
              {placedClasses.length ? (
                <Rows label="Classes in your part of the school">
                  {placedClasses.map((c) => (
                    <Row key={c.id} href={`/c/${c.id}`}
                      leading={<span className="grid h-7 min-w-12 place-items-center rounded-md border border-line bg-surface-2/60 px-1.5 font-mono text-[11px] text-text-2">{courseOf(c)}</span>}
                      title={titleOf(c.name)} meta={[c.detail.split(" · ").slice(1).join(" · "), unitName(scope, c.unit_id)].filter(Boolean).join(" · ")} />
                  ))}
                </Rows>
              ) : <p className="text-[13px] text-muted">{sum("classes") ? "Classes here are placed in a department you can see but not change." : "No classes are placed here yet. Your campus admins place each class in its college or department."}</p>}
            </section>
          )}
          {runs && overview && overview.by_class.length > 0 && (
            <section aria-labelledby="all-classes-h">
              <SectionHead id="all-classes-h" title="Every class at your school" count={overview.by_class.length} note="Totals only: class work stays with its students and faculty" />
              <SchoolClassRows rows={overview.by_class} />
            </section>
          )}
        </div>
      )}

      {tab === "clubs" && (
        <div className="flex flex-col gap-8">
          {isStaff && campusAdminsB && (
            <section id="club-requests" aria-labelledby="club-requests-h" className="scroll-mt-24">
              <SectionHead id="club-requests-h" title="Asking to be verified" count={queue.length} note={campusAdmin ? "Place each in a college; its dean's office verifies it. Reminders go out after a week." : "Placed in your part of the school. Reminders go out after a week."} />
              <ClubRequests domain={domain} queue={queue} rows={scope} chairsVerify={chairsVerify} campusAdmin={campusAdmin} evidence={clubProof} now={requestTime()} />
            </section>
          )}
          <section aria-labelledby="school-clubs">
            <SectionHead id="school-clubs" title="Verified clubs" count={clubs.length} action={<Link href="/communities?tab=discover" className="text-[13px] text-muted hover:text-text">Find a club</Link>} />
            {clubs.length ? (
              <Rows label="Verified clubs">
                {clubs.map((c) => (
                  <Row key={c.id} href={`/c/${c.id}`} leading={<BadgeCheck className="size-4 text-ok" />} title={c.name} columns={<span>{plural(c.member_count, "member")}</span>} />
                ))}
              </Rows>
            ) : (
              <p className="text-[13px] text-muted">{admin ? <>No verified clubs yet. Officers ask from their club&apos;s Manage page; their requests show above for your office to decide.</> : <>No verified clubs at {name} yet. Run a club here? Ask to verify it from your club&apos;s Manage page, under School.</>}</p>
            )}
          </section>
        </div>
      )}

      {tab === "admin" && admin && (
        <div className="flex flex-col gap-8">
          {runs && (
            <section aria-labelledby="school-faculty">
              <SectionHead id="school-faculty" title="Faculty" count={faculty.length} note="Only people on this list can start a class and sign its projects" />
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <FacultyForm domain={domain} />
                {faculty.length ? (
                  <Rows label="Faculty" className="max-h-96 overflow-y-auto">
                    {faculty.map((f) => (
                      <Row key={f.email} title={f.name || f.email} meta={`${f.title ? `${f.title} · ` : ""}${f.email}`} trailing={<RemoveFaculty domain={domain} email={f.email} />} />
                    ))}
                  </Rows>
                ) : <p className="text-[13px] text-muted">No faculty yet. Paste or upload the list.</p>}
              </div>
            </section>
          )}
          {isStaff && scope.length > 0 && (
            <section aria-labelledby="school-structure">
              <SectionHead id="school-structure" title="Colleges, departments and admins" note="Each sees only its own clubs, classes and students" />
              <CampusAdmins domain={domain} rows={scope} staff={staff} items={placeable} me={user.id} />
            </section>
          )}
        </div>
      )}

      <p className="mt-10 inline-flex items-center gap-1.5 text-[12px] text-faint"><Lock className="size-3.5" aria-hidden="true" /> Class work stays with its students and faculty unless a student shares it. Your school sees totals and what was signed.</p>
    </>
  );
}

// Classes as dense rows: for faculty, students, projects and what waits on them; for a student, what's
// signed and what's waiting on their professor.
function ClassRows({ classes, teach = false, standing }: { classes: Klass[]; teach?: boolean; standing?: Map<string, { signed: number; waiting: number }> }) {
  return (
    <Rows label="Classes">
      {classes.map((c) => {
        const t = teach || TEACHES.includes(c.role);
        const st = standing?.get(c.id);
        return (
          <Row key={c.id} href={`/c/${c.id}${t && c.waiting ? "#to-sign" : ""}`}
            leading={<span className="grid h-7 min-w-12 place-items-center rounded-md border border-line bg-surface-2/60 px-1.5 font-mono text-[11px] text-text-2">{courseOf(c)}</span>}
            title={titleOf(c.name)}
            meta={t ? `${c.term} · ${plural(Math.max(0, c.member_count - 1), "student")} · ${plural(c.projects, "project")}` : `${c.term} · ${plural(c.projects, "group project")}`}
            columns={t
              ? <Waiting n={c.waiting} label="to sign" />
              : st && (st.signed || st.waiting)
                ? <><Signed n={st.signed} /><Waiting n={st.waiting} label="waiting" /></>
                : <span className="text-faint">Nothing logged yet</span>} />
        );
      })}
    </Rows>
  );
}

function SchoolClassRows({ rows }: { rows: Overview["by_class"] }) {
  return (
    <Rows label="Classes at your school">
      {rows.map((c) => (
        <Row key={c.id} href={`/c/${c.id}`}
          leading={<span className="grid h-7 min-w-12 place-items-center rounded-md border border-line bg-surface-2/60 px-1.5 font-mono text-[11px] text-text-2">{courseOf(c)}</span>}
          title={titleOf(c.name)} meta={`${c.term} · ${plural(Math.max(0, c.members - 1), "student")} · ${plural(c.projects, "project")}${c.plans_signed ? ` · ${plural(c.plans_signed, "plan")} signed` : ""}${c.results_signed ? ` · ${c.results_signed} signed at the end` : ""}`}
          columns={<Signed n={c.verified} />} />
      ))}
    </Rows>
  );
}

function Signed({ n }: { n: number }) {
  return <span className={n ? "inline-flex items-center gap-1 text-ok" : "inline-flex items-center gap-1 text-faint"}><BadgeCheck className="size-3.5" aria-hidden="true" />{n} signed</span>;
}

function Waiting({ n, label }: { n: number; label: string }) {
  return <span className={n ? "inline-flex items-center gap-1 font-medium text-text-2" : "inline-flex items-center gap-1 text-faint"}><span aria-hidden="true" className="block size-3 rounded-full border-2 border-dashed border-wait" />{n} {label}</span>;
}

// A college's or department's row: its name and what sits in it (counts include its departments).
function UnitRows({ units, label }: { units: ScopeUnit[]; label: string }) {
  return (
    <Rows label={label}>
      {units.map((u) => (
        <Row key={u.id} href="/school?tab=admin"
          leading={<span className="grid size-7 place-items-center rounded-md border border-line bg-surface-2/60 text-text-2">{u.kind === "college" ? <Building2 className="size-3.5" aria-hidden="true" /> : <Layers className="size-3.5" aria-hidden="true" />}</span>}
          title={u.name} meta={`${plural(u.classes, "class", "classes")} · ${plural(u.clubs, "club")} · ${plural(u.students, "student")}${u.children.length ? ` · ${plural(u.children.length, "department")}` : ""}`}
          columns={<Signed n={u.verified} />} />
      ))}
    </Rows>
  );
}

function unitName(rows: ScopeRow[], id: string | null) {
  return id ? rows.find((r) => r.id === id)?.name ?? "" : "Not placed yet";
}
