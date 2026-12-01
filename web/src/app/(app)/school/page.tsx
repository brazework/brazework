import type { Metadata } from "next";
import { ArrowRight, BadgeCheck, Building2, ClipboardCheck, Download, FolderGit2, GraduationCap, Layers, Lock, PenLine, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LiveRefresh } from "@/components/app/live-refresh";
import { NextStrip, nextButtonCls } from "@/components/app/next-strip";
import { EmptyState, Skeleton } from "@/components/app/page-ui";
import { Ledger, PlaceBar, Row, Rows, SectionHead, btnCls } from "@/components/app/workspace";
import { dbFeatures } from "@/lib/db-features";
import { requestTime } from "@/lib/forge";
import { termsAround } from "@/lib/school-roster";
import { getViewer } from "@/lib/supabase/server";
import { CreateClassForm, FacultyForm, RemoveFaculty } from "./portal-forms";
import { CampusAdmins, type Placeable } from "./campus-admins";
import { ClubRequests, type QueueRow } from "./club-requests";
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
type Overview = { students: number; faculty: number; classes: number; class_projects: number; verified_in_classes: number; verified_in_clubs: number; clubs: number; active_clubs: number; by_class: { id: string; name: string; term: string; members: number; projects: number; verified: number }[] };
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
  const { schoolLinks, schoolPortal, campusAdmins, campusAdminsB } = await dbFeatures();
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

  // A student's own standing in each class: what's signed, and what waits on the professor.
  const { data: myMs } = studying.length ? await supabase.from("milestones").select("community_id, status").eq("owner_id", user.id).in("community_id", studying.map((c) => c.id)).limit(500) : { data: [] };
  const standing = new Map<string, { signed: number; waiting: number }>();
  for (const m of (myMs ?? []) as { community_id: string; status: string }[]) {
    const s = standing.get(m.community_id) ?? { signed: 0, waiting: 0 };
    if (m.status === "verified") s.signed++; else if (m.status === "pending" || m.status === "disputed") s.waiting++;
    standing.set(m.community_id, s);
  }

  const [overviewRes, facultyList] = runs
    ? await Promise.all([supabase.rpc("school_overview", { p_domain: domain }), supabase.from("school_faculty").select("email, name, title").eq("domain", domain).order("name").limit(500)])
    : [{ data: null }, { data: [] }];
  const overview = overviewRes.data as Overview | null;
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
  const evidence = Object.fromEntries(((proofRows ?? []) as { community_id: string; evidence_url: string | null }[]).filter((r) => /^https?:\/\//i.test(r.evidence_url ?? "")).map((r) => [r.community_id, r.evidence_url as string]));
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

  return (
    <>
      <PlaceBar place="school" label="School" tabs={tabs} active={tab}
        actions={runs ? <a href="/school/evidence" className={btnCls}><Download /> Export evidence</a> : undefined} />

      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h1 className="text-[1.5rem] leading-tight font-semibold tracking-[-0.025em]">{name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
            <span className="font-mono text-[12px]">{domain}</span>
            {official && <><span aria-hidden="true">·</span><span className="inline-flex items-center gap-1 text-ok"><BadgeCheck className="size-3.5" aria-hidden="true" /> On Brazework</span></>}
            {role && <><span aria-hidden="true">·</span><span className="rounded-md border border-line px-1.5 text-[12px] leading-5 text-text-2">{role}</span></>}
          </p>
        </div>
      </header>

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
              <SectionHead id="school-numbers" title="Your school on Brazework" note="Export evidence lists every signed milestone, who signed it and the proof" />
              <Ledger label="Your school on Brazework" cells={[
                { label: "Students", value: overview.students.toLocaleString("en-US"), hint: `${overview.faculty} faculty` },
                { label: "Class projects", value: overview.class_projects, href: "/school?tab=classes", hint: plural(overview.classes, "class", "classes") },
                { label: "Signed in classes", value: overview.verified_in_classes, tone: overview.verified_in_classes ? "ok" : undefined, hint: "By faculty" },
                { label: "Signed in clubs", value: overview.verified_in_clubs, tone: overview.verified_in_clubs ? "ok" : undefined, hint: "By club officers" },
                { label: "Verified clubs", value: overview.clubs, href: "/school?tab=clubs", hint: `${overview.active_clubs} active` },
              ]} />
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

          {/* The campus's colleges at a glance, for its admins. */}
          {runs && colleges.length > 0 && (
            <section aria-labelledby="colleges-h">
              <SectionHead id="colleges-h" title="Colleges" count={colleges.length} note="Each sees only its own classes, clubs and students"
                action={<Link href="/school?tab=admin" className="text-[13px] text-muted hover:text-text">People and structure</Link>} />
              <UnitRows units={colleges} label="Colleges" />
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
              <ClubRequests domain={domain} queue={queue} rows={scope} chairsVerify={chairsVerify} campusAdmin={campusAdmin} evidence={evidence} now={requestTime()} />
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
          title={titleOf(c.name)} meta={`${c.term} · ${plural(Math.max(0, c.members - 1), "student")} · ${plural(c.projects, "project")}`}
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
