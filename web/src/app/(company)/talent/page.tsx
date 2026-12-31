import { picturesOfResults } from "@/lib/pictures";
import { WorkPhoto } from "@/components/work/work-photo";
import type { Metadata } from "next";
import { SeatsLine } from "./seats-line";
import { BadgeCheck, Building2, ChevronDown, GitMerge, Search, Send, SlidersHorizontal, Trophy, UsersRound } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EmptyState, PageHeader, Panel, Skeleton, chipCls } from "@/components/app/page-ui";
import { Avatar, Button } from "@/components/ui";
import { approvedLine } from "@/lib/backing";
import { dbFeatures } from "@/lib/db-features";
import { OPEN_TO, classOf, openToLabel } from "@/lib/profile-meta";
import { requestTime } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import { freshMatches, savedFrom, toTalentFilters, searchHref, searchName, type SavedSearch } from "@/lib/talent-alert";
import { Rows, Row, SectionHead } from "@/components/app/workspace";
import { SaveSearch, SavedControls } from "./saved-searches";
import { SignedResult } from "@/components/app/signed-result";
import { evidenceHref } from "@/lib/signed-result";
import { buildBuilders, classYears, rankBuilders, type Person, type VerifiedRow } from "@/lib/talent";
import { GOAL_KINDS, goalTitle, isGoalKind, type GoalKind } from "@/lib/goals";
import { photosOf } from "@/lib/photos";
import "./builders.css";

export const metadata: Metadata = { title: "Find builders" };

export default function TalentPage({ searchParams }: PageProps<"/talent">) {
  return (
    <div className="fb">
      <Suspense fallback={<><PageHeader title="Find builders" /><Skeleton className="mt-6 h-96" /></>}>
        <Talent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const MINS = [1, 3, 5] as const;
// The "open to" filters a recruiter reaches for first, always in view; the rest are under More filters.
const QUICK_OPEN = ["internships", "full_time"] as const;

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5 sm:flex-row sm:items-baseline sm:gap-3">
      <span className="w-28 shrink-0 text-[max(12px,0.75rem)] font-medium text-muted">{label}</span>
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pr-6 [mask-image:linear-gradient(90deg,#000_85%,transparent)] sm:flex-wrap sm:overflow-visible sm:pr-0 sm:[mask-image:none]">{children}</div>
    </div>
  );
}

async function Talent({ searchParams }: { searchParams: PageProps<"/talent">["searchParams"] }) {
  const sp = await searchParams;
  const { supabase, user } = await getViewer();
  if (!user) redirect("/login");
  const f = await dbFeatures();

  // Search is for verified companies; everyone else is shown how to get there.
  const { data: admin } = await supabase.from("organization_admins").select("organizations(name, verification_status)").eq("uid", user.id).limit(1);
  const org = (admin?.[0] as unknown as { organizations: { name: string; verification_status: string } | null } | undefined)?.organizations;
  if (!org || org.verification_status !== "verified") {
    return (
      <>
        <PageHeader title="Find builders" subtitle="Search people by work their clubs verified, not by keywords they wrote about themselves." />
        <Panel className="mt-6 flex flex-col items-start gap-4 p-6">
          <span className="bg-text grid size-12 place-items-center rounded-2xl text-surface"><Building2 className="size-5" /></span>
          <div>
            <h2 className="text-lg font-semibold">For verified companies</h2>
            <p className="mt-1 max-w-xl text-sm text-muted">Register your organization with a work email on its domain. Then search members by verified projects, the clubs that verified them and what they&apos;re open to. Messages you send land in their Requests, so they choose whether to reply.</p>
          </div>
          <Button href="/org">Register your organization</Button>
        </Panel>
      </>
    );
  }

  const q = typeof sp.q === "string" ? sp.q.slice(0, 120) : "";
  const club = typeof sp.club === "string" ? sp.club : "";
  const openTo = typeof sp.open === "string" && OPEN_TO.some((o) => o.id === sp.open) ? sp.open : "";
  const min = MINS.find((m) => String(m) === sp.min) ?? 1;
  const year = f.gradYear && typeof sp.year === "string" && /^\d{4}$/.test(sp.year) ? Number(sp.year) : 0;
  // "Signed or backed" (FIX-121): also logged work GitHub backs, labelled as such. Signed only by default.
  const backedOn = f.backed && sp.level === "backed";
  // approved-by.sql: who approved a backed pull request on GitHub.
  const approvedOn = f.approvedBy;

  // Only verified work the member made public (the database enforces this for everyone).
  let mq = supabase.from("milestones")
    .select(`id, owner_id, community_id, community_name, title, detail, reviewer_name, reviewed_at${f.verification ? ", reviewer_role" : ""}${f.vouches ? ", vouched_by" : ""}, projects(title, tags, tools)`)
    .eq("status", "verified").order("reviewed_at", { ascending: false }).limit(1000);
  if (f.verification) mq = mq.eq("private", false);
  const { data: rowsData } = await mq;
  let rows = ((rowsData ?? []) as unknown as (VerifiedRow & { vouched_by?: string })[]).map((r) => (r.vouched_by ? { ...r, reviewer_name: r.vouched_by, reviewer_role: null } : r)) as VerifiedRow[];
  if (backedOn) {
    // Readable only while the member shows it and the project can be seen (supabase/backed.sql).
    const { data: backedData } = await supabase.from("milestones")
      .select(`id, owner_id, community_id, community_name, title, detail, reviewer_name, reviewed_at, projects(title, tags, tools), milestone_backings!inner(kind, repo_full_name, ref${approvedOn ? ", approvals, approvers" : ""})`)
      .eq("status", "logged").eq("private", false).limit(1000);
    const one = <T,>(v: T | T[] | null | undefined) => (Array.isArray(v) ? v[0] ?? null : v ?? null);
    rows = [...rows, ...((backedData ?? []) as unknown as (VerifiedRow & { milestone_backings: VerifiedRow["backing"] | VerifiedRow["backing"][] })[]).map((r) => ({ ...r, backed: true, backing: one(r.milestone_backings) }))];
  }
  const ids = [...new Set(rows.map((r) => r.owner_id))];
  const { data: peopleData } = ids.length
    ? await supabase.from("profiles").select(`id, first_name, last_name, headline, field${f.profileExtras ? ", open_to" : ""}${f.gradYear ? ", grad_year" : ""}`).in("id", ids)
    : { data: [] };
  // Which of these were signed in a class, so a professor's signature reads as faculty (lib/signed-result.ts).
  const placeIds = [...new Set(rows.map((r) => r.community_id).filter((c): c is string => !!c))];
  const { data: classData } = placeIds.length ? await supabase.from("communities").select("id").eq("type", "class").in("id", placeIds) : { data: [] };
  const classIds = new Set(((classData ?? []) as { id: string }[]).map((c) => c.id));
  const all = buildBuilders(rows, (peopleData ?? []) as unknown as Person[]);
  // Goals (supabase/goals.sql): what each person is working toward, when they've made it visible, and
  // a filter by it ("Working toward grad school").
  const goalKind = isGoalKind(sp.goal) ? sp.goal : "";
  const { data: goalRows } = f.goals && ids.length ? await supabase.from("member_goals").select("uid, kind, target").in("uid", ids).eq("status", "active") : { data: [] };
  const goals = new Map(((goalRows ?? []) as { uid: string; kind: GoalKind; target: string }[]).filter((g) => isGoalKind(g.kind)).map((g) => [g.uid, g]));
  const list = rankBuilders(all, { q, club, openTo, min, year, backed: backedOn }).filter((b) => !goalKind || goals.get(b.person.id)?.kind === goalKind);
  // Class-year chips: the years present among everyone else's filters, so a chip never leads nowhere.
  const years = classYears(rankBuilders(all, { q, club, openTo, min, backed: backedOn }));
  // Challenge wins (public once announced) next to the verified work.
  const shownIds = list.slice(0, 60).map((b) => b.person.id);
  const pics = await photosOf(supabase, shownIds);
  const shots = await picturesOfResults(supabase, list.slice(0, 60).flatMap((b) => b.latest.map((r) => r.id)));
  const { data: winRows } = f.challenges && shownIds.length
    ? await supabase.from("challenge_entries").select("uid, placement, challenges(status, organizations(name))").in("uid", shownIds).not("placement", "is", null).limit(300)
    : { data: [] };
  const wins = new Map<string, string[]>();
  for (const w of (winRows ?? []) as unknown as { uid: string; placement: number; challenges: { status: string; organizations: { name: string } | null } | null }[]) {
    if (w.challenges?.status !== "closed") continue;
    wins.set(w.uid, [...(wins.get(w.uid) ?? []), `${["1st", "2nd", "3rd"][w.placement - 1]} · ${w.challenges.organizations?.name ?? "Sponsor"}`]);
  }
  const clubs = [...new Map(all.flatMap((b) => b.clubs).map((c) => [c.id, c])).values()].sort((a, b) => a.name.localeCompare(b.name));
  const href = (o: Record<string, string>) => {
    const p = new URLSearchParams({ ...(q && { q }), ...(club && { club }), ...(openTo && { open: openTo }), ...(min > 1 && { min: String(min) }), ...(year && { year: String(year) }), ...(goalKind && { goal: goalKind }), ...(backedOn && { level: "backed" }), ...o });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    return `/talent${p.size ? `?${p}` : ""}`;
  };
  // The two pieces of work on each card: what matches the search first, then the rest (signed before
  // backed). Without this, a match further down someone's record would be found but not shown.
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (r: VerifiedRow) => words.length > 0 && words.some((w) => `${r.title} ${r.projects?.title ?? ""}`.toLowerCase().includes(w));
  const cardWork = (b: (typeof list)[number]) => [...b.latest.filter((r) => backedOn || !r.backed)].sort((x, y) => Number(hit(y)) - Number(hit(x)));
  const chip = (on: boolean) => `shrink-0 rounded-full border px-3 py-1 text-xs whitespace-nowrap transition ${on ? "border-text text-text" : "border-line text-muted hover:text-text"}`;
  // Saved searches (talent-alerts.sql): what's on screen can be saved, and each saved search shows who
  // matches it now and who had work signed in the last 7 days, as Friday's email will.
  const current = f.talentAlerts ? savedFrom(sp) : null;
  const clubName = current?.club ? clubs.find((c) => c.id === current.club)?.name : undefined;
  const { data: savedData } = f.talentAlerts ? await supabase.from("talent_searches").select("id, name, filters, alert").eq("uid", user.id).order("created_at") : { data: [] };
  const saved = (savedData ?? []) as SavedSearch[];
  const weekAgo = requestTime() - 7 * 86_400_000;
  // Filters under More filters that are on: it opens by itself when any is, and says how many.
  const secondary = [openTo && !QUICK_OPEN.includes(openTo as (typeof QUICK_OPEN)[number]), goalKind, min > 1, club, year].filter(Boolean).length;
  const isSaved = !!current && saved.some((s) => searchHref(s.filters) === searchHref(current));

  return (
    <>
      <header className="fb-top">
        <h1>Find builders</h1>
        <p>By the work itself. Every result here was signed by someone who saw it, with their role and the date.</p>
        <p className="fb-as">Searching as {org.name}. Members choose what shows here.</p>
      </header>
      <form action="/talent" className="fb-search">
        <Search className="size-4 shrink-0 text-faint" />
        <input name="q" defaultValue={q} placeholder="Skills or work: STM32, CAD, thermal model, PCB…" aria-label="Search verified work" className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" />
        {club && <input type="hidden" name="club" value={club} />}
        {openTo && <input type="hidden" name="open" value={openTo} />}
        {min > 1 && <input type="hidden" name="min" value={min} />}
        {!!year && <input type="hidden" name="year" value={year} />}
        {backedOn && <input type="hidden" name="level" value="backed" />}
        <button>Search</button>
      </form>
      {f.money && <SeatsLine paid={sp.seats === "1"} />}
      {/* BRA-100: the search and the filters recruiters use most stay in view (what proof counts, and
          who's open to a job); the rest fold under More filters, so signed results come right after.
          On a phone the row scrolls sideways and fades at the edge; wider screens wrap. */}
      <div className="mt-3 no-scrollbar flex items-center gap-1.5 overflow-x-auto pr-6 [mask-image:linear-gradient(90deg,#000_85%,transparent)] sm:flex-wrap sm:overflow-visible sm:pr-0 sm:[mask-image:none]" role="group" aria-label="Main filters">
        {f.backed && <>
          <Link href={href({ level: "" })} aria-current={!backedOn ? "true" : undefined} className={chip(!backedOn)}>Signed only</Link>
          <Link href={href({ level: "backed" })} aria-current={backedOn ? "true" : undefined} className={chip(backedOn)}>Signed or backed by GitHub</Link>
          <span className="mx-1 h-5 w-px shrink-0 bg-line" aria-hidden="true" />
        </>}
        {QUICK_OPEN.map((id) => <Link key={id} href={href({ open: openTo === id ? "" : id })} aria-current={openTo === id ? "true" : undefined} className={chip(openTo === id)}>Open to {openToLabel(id).toLowerCase()}</Link>)}
        {openTo && !QUICK_OPEN.includes(openTo as (typeof QUICK_OPEN)[number]) && <Link href={href({ open: "" })} aria-current="true" className={chip(true)}>Open to {openToLabel(openTo).toLowerCase()} ×</Link>}
      </div>
      <details className="group mt-2" open={secondary > 0 || undefined}>
        <summary className="inline-flex h-8 cursor-pointer list-none items-center gap-1.5 rounded-full border border-line px-3 text-xs font-medium text-text-2 transition hover:border-line-strong hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text [&::-webkit-details-marker]:hidden">
          <SlidersHorizontal className="size-3.5" aria-hidden="true" /> More filters{secondary > 0 && <span className="rounded-full bg-text px-1.5 text-[10.5px] text-surface tabular-nums">{secondary}<span className="sr-only"> on</span></span>}
          <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="mt-2 flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3">
          <FilterRow label="Open to">
            <Link href={href({ open: "" })} className={chip(!openTo)}>Anyone</Link>
            {OPEN_TO.map((o) => <Link key={o.id} href={href({ open: o.id })} className={chip(openTo === o.id)}>{o.label}</Link>)}
          </FilterRow>
          {f.goals && (
            <FilterRow label="Working toward">
              <Link href={href({ goal: "" })} className={chip(!goalKind)}>Any goal</Link>
              {(Object.keys(GOAL_KINDS) as GoalKind[]).map((k) => <Link key={k} href={href({ goal: k })} className={chip(goalKind === k)}>{GOAL_KINDS[k].label}</Link>)}
            </FilterRow>
          )}
          <FilterRow label="Signed work">
            {MINS.map((m) => <Link key={m} href={href({ min: m > 1 ? String(m) : "" })} className={chip(min === m)}>{m}+ signed</Link>)}
          </FilterRow>
          {clubs.length > 1 && (
            <FilterRow label="Signed in">
              {clubs.map((c) => <Link key={c.id} href={href({ club: club === c.id ? "" : c.id })} className={chip(club === c.id)}>{c.name}</Link>)}
            </FilterRow>
          )}
          {(years.length > 0 || !!year) && (
            <FilterRow label="Class year">
              <Link href={href({ year: "" })} className={chip(!year)}>Any year</Link>
              {years.map((y) => <Link key={y} href={href({ year: year === y ? "" : String(y) })} className={chip(year === y)}>{classOf(y)}</Link>)}
            </FilterRow>
          )}
        </div>
      </details>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-faint" role="status">{list.length} {list.length === 1 ? "person" : "people"} with {backedOn ? "signed or backed" : "signed"} work{q ? ` matching "${q}"` : ""}</p>
        {current && <SaveSearch key={searchHref(current)} saved={isSaved} params={Object.fromEntries(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string"))} name={searchName(current, clubName)} />}
      </div>
      <div className="fb-list">
        {list.slice(0, 60).map((b) => {
          const name = `${b.person.first_name} ${b.person.last_name}`.trim() || "Brazework member";
          const seen = cardWork(b).find((r) => shots[r.id]);
          return (
            <article key={b.person.id} aria-label={name} className="fb-one" data-pic={seen ? "" : undefined}>
              {seen && <WorkPhoto pic={shots[seen.id][0]}><b>{seen.title}</b><span>Signed by {seen.reviewer_name?.split(",")[0] || "an officer"}</span></WorkPhoto>}
              <div className="fb-who">
                <Avatar first={b.person.first_name} last={b.person.last_name} src={pics[b.person.id]} size={76} />
                <div className="min-w-0">
                  <h2><Link href={`/u/${b.person.id}`} className="hover:underline">{name}</Link></h2>
                  <p>{b.person.headline || b.person.field || "Builder"}{b.person.grad_year ? ` · ${classOf(b.person.grad_year)}` : ""}</p>
                  {goals.get(b.person.id) ? <p className="fb-aim">Working toward {goalTitle(goals.get(b.person.id)!)}</p>
                    : !!b.person.open_to?.length && <p className="fb-aim">Open to {b.person.open_to.map(openToLabel).join(", ").toLowerCase()}</p>}
                </div>
                <span className="fb-count">
                  {b.verified > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-ok/12 px-2.5 py-1 text-xs font-medium text-ok"><BadgeCheck className="size-3.5" aria-hidden="true" /> {b.verified}<span className="sr-only sm:not-sr-only"> signed</span></span>}
                  {backedOn && b.backed > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-info/12 px-2.5 py-1 text-xs font-medium text-info"><GitMerge className="size-3.5" aria-hidden="true" /> {b.backed}<span className="sr-only sm:not-sr-only"> backed</span></span>}
                </span>
              </div>
              {/* The signed results themselves (BRA-100), drawn as the Record draws them. View
                  evidence opens that exact result's verify page, which shows only what the member made
                  public; GitHub-backed work is drawn apart and says it isn't signed. */}
              <div className="fb-work">
                {cardWork(b).slice(0, 2).map((r) => r.backed
                  ? <SignedResult key={r.id} kind="backed" title={r.title} outcome={r.detail} where={r.projects?.title}
                      backing={r.backing ? `${r.backing.kind === "commit" ? `commit ${r.backing.ref.slice(0, 7)}` : r.backing.kind === "pull_request" ? `PR #${r.backing.ref}` : `release ${r.backing.ref}`} in ${r.backing.repo_full_name}${approvedLine(r.backing) ? ` · ${approvedLine(r.backing)}` : ""}` : null} />
                  : <SignedResult key={r.id} title={r.title} outcome={r.detail} where={r.community_name} signer={r.reviewer_name} role={r.reviewer_role} inClass={!!r.community_id && classIds.has(r.community_id)} on={r.reviewed_at} evidenceHref={evidenceHref(r.id)} />)}
              </div>
              {wins.has(b.person.id) && <div className="flex flex-wrap gap-1">{wins.get(b.person.id)!.slice(0, 2).map((w) => <span key={w} className="inline-flex items-center gap-1 rounded-full border border-line-strong px-2.5 py-0.5 text-xs font-medium"><Trophy className="size-3" aria-hidden="true" /> {w} challenge</span>)}</div>}
              {b.skills.length > 0 && <div className="flex flex-wrap gap-1">{b.skills.slice(0, 6).map((s) => <span key={s} className={chipCls}>{s}</span>)}</div>}
              <div className="fb-foot">
                <span className="inline-flex min-w-0 flex-1 items-center gap-1 truncate"><UsersRound className="size-3.5 shrink-0" aria-hidden="true" /> <span className="truncate">{b.clubs.map((c) => c.name).join(", ")}</span></span>
                <Link href={`/messages/new?to=${b.person.id}`} className="btn-ink inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium"><Send className="size-3.5" aria-hidden="true" /> Message<span className="sr-only"> {name}</span></Link>
              </div>
            </article>
          );
        })}
      </div>
      {!list.length && (
        <EmptyState
          icon={<Search className="size-5" />}
          title={all.length ? "No one matches that yet" : "No public signed work yet"}
          body={all.length ? "Try fewer words, or clear a filter." : "As people sign work and members show it on their Record, it shows up here."}
          action={all.length ? <Button href="/talent" variant="outline">Clear search</Button> : undefined}
        />
      )}

      {saved.length > 0 && (
        <section className="mt-10" aria-labelledby="saved">
          <SectionHead id="saved" title="Saved searches" count={saved.length} note="New signed work for each comes by email on Fridays" />
          <Rows label="Saved searches">
            {saved.map((s) => {
              const now = rankBuilders(all, toTalentFilters(s.filters)).length;
              const fresh = freshMatches(all, s.filters, weekAgo).length;
              return (
                <Row key={s.id} href={searchHref(s.filters)} title={s.name}
                  meta={<>{now} {now === 1 ? "person matches" : "people match"}{fresh ? <span className="text-ok"> · {fresh} with work signed this week</span> : " · no new signed work this week"}{s.alert ? "" : " · Friday email off"}</>}
                  trailing={<SavedControls id={s.id} name={s.name} alert={s.alert} />} />
              );
            })}
          </Rows>
        </section>
      )}
    </>
  );
}
