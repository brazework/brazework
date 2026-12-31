import type { Metadata } from "next";
import { ArrowRight, BadgeCheck, GraduationCap, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ChartCard, Figure, WeekChart } from "@/components/app/charts";
import { Logo } from "@/components/ui";
import { requestTime } from "@/lib/forge";
import { weeklySigned } from "@/lib/school-analytics";
import { loadShowcase, signerRole, type ShowcaseItem, type ShowcasePlan } from "@/lib/school-showcase";

// A school's public showcase (supabase/school-showcase.sql, lib/school-showcase.ts): what its students
// built in its classes and verified clubs, made public by them and signed by the faculty member or club
// officer who saw it. For admissions, families and donors (/schools: "a public showcase"), signed in or
// not. Each piece opens its verify page (/v/<id>) with the proof. Not indexed by search engines yet.

export async function generateMetadata({ params }: PageProps<"/showcase/[domain]">): Promise<Metadata> {
  const s = await loadShowcase((await params).domain);
  if (!s) return { title: "Showcase not found", robots: { index: false, follow: false } };
  return {
    title: `Built at ${s.school}`,
    description: `${s.signed} pieces of signed work by ${s.students} students at ${s.school}, each signed by the professor or club officer who saw it.`,
    robots: { index: false, follow: false },
  };
}

export default function ShowcasePage({ params }: PageProps<"/showcase/[domain]">) {
  return (
    <main className="min-h-dvh bg-bg text-text">
      <div className="mx-auto flex min-h-dvh max-w-4xl flex-col px-4 py-8 sm:px-6 sm:py-12">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" prefetch={false} aria-label="Brazework home"><Logo /></Link>
          <span className="text-xs font-medium text-faint">School showcase</span>
        </div>
        <Suspense fallback={<div className="mt-10 h-[36rem] shimmer rounded-3xl" aria-busy="true" />}>
          <Showcase params={params} />
        </Suspense>
      </div>
    </main>
  );
}

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "");

async function Showcase({ params }: { params: PageProps<"/showcase/[domain]">["params"] }) {
  const s = await loadShowcase((await params).domain);
  if (!s) {
    return (
      <section className="mt-16 flex flex-1 flex-col items-start">
        <h1 className="text-3xl font-semibold tracking-tight">No showcase here yet</h1>
        <p className="mt-3 max-w-md text-muted">A school&apos;s showcase opens once the school runs Brazework. It only ever shows work its students made public, signed by the person who saw it.</p>
        <Link href="/schools" prefetch={false} className="mt-8 inline-flex h-11 items-center gap-1.5 rounded-lg bg-accent px-5 text-[15px] font-medium text-on-accent hover:opacity-90">Brazework for schools <ArrowRight className="size-4" aria-hidden="true" /></Link>
      </section>
    );
  }
  const weeks = weeklySigned(s.items.map((i) => i.signed_at), requestTime(), 12);
  const classes = s.settings.filter((x) => x.kind === "class");
  const clubs = s.settings.filter((x) => x.kind === "club");
  return (
    <>
      <header className="mt-10">
        <p className="inline-flex items-center gap-2 font-mono text-[12px] text-faint">{s.domain}</p>
        <h1 className="mt-2 text-[clamp(2rem,6vw,3.25rem)] leading-[1.02] font-semibold tracking-[-0.035em] text-balance">Built at {s.school}</h1>
        <p className="mt-4 max-w-[40rem] text-[17px] leading-relaxed text-muted">What students here built in their classes and clubs, each piece signed by the professor or club officer who saw it. Students choose what goes here; open any piece for its proof.</p>
      </header>

      {s.items.length ? (
        <>
          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
            <ChartCard title="Signed work, week by week" aside="Last 12 weeks">
              <WeekChart weeks={weeks} label="Signed work at this school, by week" waiting={false} height={120}
                entries={s.items.filter((i) => i.signed_at).map((i) => ({ key: i.id, at: i.signed_at!, title: i.title, meta: `${i.student} · ${i.setting}`, href: `/v/${i.id}` }))} />
            </ChartCard>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-1">
              <div className="rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow)]"><Figure value={s.signed} label="Signed pieces of work" tone="ok" /></div>
              <div className="rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow)]"><Figure value={s.students} label={s.students === 1 ? "Student" : "Students"} /></div>
              <div className="rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow)]"><Figure value={s.projects} label={s.projects === 1 ? "Project" : "Projects"} /></div>
            </div>
          </div>

          {(classes.length > 0 || clubs.length > 0) && (
            <section aria-labelledby="where-h" className="mt-8">
              <h2 id="where-h" className="text-[13px] font-medium text-text-2">Where it was built</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {[...classes, ...clubs].map((x) => (
                  <li key={`${x.kind}-${x.name}-${x.term}`} className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[13px]">
                    {x.kind === "class" ? <GraduationCap className="size-3.5 text-text-2" aria-hidden="true" /> : <Users className="size-3.5 text-text-2" aria-hidden="true" />}
                    <span className="font-medium">{x.name}</span>
                    {x.term && <span className="text-faint">{x.term}</span>}
                    <span className="text-ok tabular-nums">{x.signed} signed</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="work-h" className="mt-10">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="work-h" className="text-lg font-semibold tracking-tight">Recent signed work</h2>
              {s.signed > s.items.length && <span className="text-[12px] text-faint">The latest {s.items.length} of {s.signed}</span>}
            </div>
            <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
              {s.items.map((i) => <Piece key={i.id} i={i} />)}
            </ul>
          </section>
        </>
      ) : (
        <p className="mt-10 rounded-2xl border border-dashed border-line bg-surface p-6 text-[15px] text-muted">Nothing public yet. Work shows up here when a student makes a signed milestone public.</p>
      )}

      {/* Class projects whose plan the professor signed at the start (class-signoffs.sql, BRA-9): public
          projects only, and never the plan itself. */}
      {(s.plans ?? []).length > 0 && (
        <section aria-labelledby="plans-h" className="mt-10">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="plans-h" className="text-lg font-semibold tracking-tight">Class projects, signed at the start</h2>
            {(s.plans_signed ?? 0) > (s.plans ?? []).length && <span className="text-[12px] text-faint">The latest {(s.plans ?? []).length} of {s.plans_signed}</span>}
          </div>
          <p className="mt-1 text-[14px] text-muted">The professor signed the team&apos;s plan before they built it; results signed at the end say so above.</p>
          <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {(s.plans ?? []).map((p, i) => <PlanPiece key={`${p.project}-${i}`} p={p} />)}
          </ul>
        </section>
      )}

      <section className="mt-auto flex flex-col gap-3 border-t border-line pt-8 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-md text-sm leading-relaxed text-muted">Every piece here was signed by someone who saw it happen. Brazework keeps that record with the student after they graduate.</p>
        <div className="flex gap-2">
          <Link href="/signup" prefetch={false} className="inline-flex h-10 items-center rounded-lg border border-line px-4 text-[14px] font-medium hover:bg-hover">Start your own record</Link>
          <Link href="/schools" prefetch={false} className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-accent px-4 text-[14px] font-medium text-on-accent hover:opacity-90">For schools <ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>
      </section>
    </>
  );
}

function Piece({ i }: { i: ShowcaseItem }) {
  const role = signerRole(i.signer_role, i.kind === "class");
  return (
    <li>
      <Link href={`/v/${i.id}`} prefetch={false} className="group flex h-full flex-col rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow)] transition hover:border-line-strong">
        <span className="flex items-start justify-between gap-3">
          <span className="text-[15px] leading-snug font-semibold text-text group-hover:underline group-hover:underline-offset-4">{i.title}</span>
          <BadgeCheck className="mt-0.5 size-4 shrink-0 text-ok" aria-label="Signed" />
        </span>
        <span className="mt-1.5 text-[13px] text-text-2">{i.project} · {i.student}</span>
        <span className="mt-0.5 text-[12.5px] text-muted">{i.setting}{i.term ? ` · ${i.term}` : ""}</span>
        <span className="mt-auto pt-3 text-[12px] text-faint">{i.signoff === "result" ? "Signed at the end by" : "Signed by"} <span className="text-text-2">{i.signer}</span>{role ? `, ${role}` : ""}{i.signed_at ? ` · ${day(i.signed_at)}` : ""}</span>
      </Link>
    </li>
  );
}

function PlanPiece({ p }: { p: ShowcasePlan }) {
  return (
    <li className="flex h-full flex-col rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow)]">
      <span className="flex items-start justify-between gap-3">
        <span className="text-[15px] leading-snug font-semibold text-text">{p.project}</span>
        <GraduationCap className="mt-0.5 size-4 shrink-0 text-ok" aria-label="Plan signed" />
      </span>
      <span className="mt-1.5 text-[13px] text-text-2">{p.student}</span>
      <span className="mt-0.5 text-[12.5px] text-muted">{p.setting}{p.term ? ` · ${p.term}` : ""}</span>
      <span className="mt-auto pt-3 text-[12px] text-faint">Plan signed by <span className="text-text-2">{p.signer}</span>, Faculty{p.signed_at ? ` · ${day(p.signed_at)}` : ""}</span>
    </li>
  );
}
