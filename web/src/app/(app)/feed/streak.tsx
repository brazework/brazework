import { ArrowRight, BadgeCheck, Building2, CalendarClock, Eye, Flame, Sparkles } from "lucide-react";
import Link from "next/link";
import { cn, requestTime } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import { loadLoop, type Loop } from "@/lib/week-load";
import { RailIcon } from "@/components/app/rail-card";

// Your week (Linear FIX-67, FIX-92): one card for where you stand. Your build streak (weeks, not days)
// with its 8-week strip, club-verified milestones, profile views, then what's worth doing this week.
// It tops the rail on wide screens; phones get the same news in Home's stream (stream.tsx) and on
// Record. One card, not a streak card plus a week card saying the same things.

export async function YourWeekCard() {
  const { supabase, user, profile } = await getViewer();
  if (!user) return null;
  const l = await loadLoop(supabase, user.id, requestTime(), profile?.account_type === "professional");
  return (
    <section aria-label="Your week" className="glass-card rounded-2xl p-4">
      <Header l={l} />
      <Body l={l} />
    </section>
  );
}

function StreakIcon({ weeks, small }: { weeks: number; small?: boolean }) {
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-lg", small ? "size-8" : "size-9", weeks ? "bg-surface-2 text-text" : "bg-surface-2 text-faint")}>
      <Flame className="size-[18px]" />
    </span>
  );
}

function Header({ l }: { l: Loop }) {
  return (
    <div className="flex items-center gap-3">
      <StreakIcon weeks={l.streak.weeks} />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold tracking-tight">{l.streak.weeks ? `${l.streak.weeks}-week streak` : "No streak yet"}</p>
        <p className="text-xs text-muted">{l.streak.thisWeek ? "You've posted this week" : l.streak.weeks ? "Post this week to keep it" : "Post this week to start one"}</p>
      </div>
    </div>
  );
}

function Body({ l }: { l: Loop }) {
  const next = l.steps.find((s) => s.state === "now")?.cta ?? null;
  return (
    <>
      <div className="mt-3 flex gap-[3px]" aria-hidden="true">
        {l.recent.map((on, i) => <span key={i} className={cn("h-1.5 flex-1 rounded-full", on ? "bg-ok" : "bg-line")} />)}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <Link href="/profile#projects" className="inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-2 transition hover:bg-hover"><BadgeCheck className="size-3.5 text-ok" /><b className="tabular-nums">{l.verified}</b> verified</Link>
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-2 transition hover:bg-hover"><Eye className="size-3.5 text-muted" /><b className="tabular-nums">{l.viewers?.total ?? 0}</b> profile views</Link>
      </div>
      {l.week.length > 0 && (
        <ul className="mt-3 flex flex-col border-t border-line pt-2">
          {l.week.map((w) => (
            <li key={w.id}>
              <Link href={w.href} className="group flex items-center gap-2.5 rounded-lg px-1.5 py-2 text-sm transition hover:bg-hover">
                <span className={cn("size-1.5 shrink-0 rounded-full", w.tone === "todo" ? "bg-accent" : w.tone === "nudge" ? "bg-ok" : "bg-line-strong")} aria-hidden="true" />
                <span className="min-w-0 flex-1 text-text-2 group-hover:text-text">{w.text}</span>
                {w.action && <span className="shrink-0 text-xs font-medium text-text">{w.action} →</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {next && <Link href={next.href} className="mt-2 inline-flex items-center gap-1 px-1.5 text-sm font-medium hover:underline">{next.label} <ArrowRight className="size-3.5" /></Link>}
    </>
  );
}

// This week (redesign 2026-11-26), at the top of Home's right rail. Home's band already says your
// totals (verified, waiting, streak, who looked), so this card says what they don't: the last eight
// weeks at a glance, which companies looked, and what happened this week, each as a line you can
// act on, marked by what it is (to do, good news, a nudge).
// Sleek pass (2026-11-30): a header that always says something (your streak, or how to start one),
// the eight-week strip with this week marked, and each line's action as a small button.
export async function ThisWeekCard() {
  const { supabase, user, profile } = await getViewer();
  if (!user) return null;
  const l = await loadLoop(supabase, user.id, requestTime(), profile?.account_type === "professional");
  return <ThisWeekView l={l} />;
}

// The card's markup, apart from its query, so it can be previewed with sample data.
export function ThisWeekView({ l }: { l: Pick<Loop, "streak" | "recent" | "week" | "viewers"> }) {
  const companies = l.viewers?.companies ?? [];
  const weeks = l.streak.weeks;
  const shown = l.recent.filter(Boolean).length;
  const icon = (tone: string) => tone === "todo" ? <CalendarClock className="size-3.5 text-[var(--brand)]" /> : tone === "nudge" ? <Sparkles className="size-3.5 text-ok" /> : <BadgeCheck className="size-3.5 text-text-2" />;
  return (
    <section aria-label="Your week" className="glass-card rounded-3xl p-4">
      <div className="flex items-center gap-3">
        <RailIcon tone="brand"><Flame /></RailIcon>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold tracking-tight">This week</h2>
          <p className="truncate text-xs text-muted">
            {weeks ? (l.streak.thisWeek ? "You showed work this week" : "Show work this week to keep it") : "Show one thing you built to start a streak"}
          </p>
        </div>
        {weeks > 0 && (
          <span className="shrink-0 rounded-full bg-[var(--brand-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--brand)] tabular-nums">{weeks} {weeks === 1 ? "week" : "weeks"}</span>
        )}
      </div>

      {/* The last eight weeks: a copper bar for each week you showed work; this week is outlined until it's filled. */}
      <div className="mt-4" role="img" aria-label={`Showed work in ${shown} of the last ${l.recent.length} weeks`}>
        <div className="flex items-end gap-1">
          {l.recent.map((on, i) => {
            const now = i === l.recent.length - 1;
            return <span key={i} className={cn("h-2 flex-1 rounded-full transition-colors", on ? "bg-[var(--brand)]" : now ? "border border-dashed border-[var(--brand)] bg-transparent" : "bg-surface-2")} />;
          })}
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-faint"><span>8 weeks ago</span><span>This week</span></div>
      </div>

      {companies.length > 0 && (
        <Link href="/dashboard" className="mt-3 flex items-center gap-2.5 rounded-2xl bg-surface-2/70 px-3 py-2.5 text-sm transition hover:bg-hover">
          <Building2 className="size-4 shrink-0 text-text-2" aria-hidden="true" />
          <span className="min-w-0 leading-snug"><span className="font-medium">{companies.slice(0, 2).join(", ")}{companies.length > 2 ? ` and ${companies.length - 2} more` : ""}</span> <span className="text-muted">looked at your record</span></span>
        </Link>
      )}

      {l.week.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-0.5 border-t border-line pt-2">
          {l.week.map((w) => (
            <li key={w.id}>
              <Link href={w.href} className="group flex items-center gap-2.5 rounded-xl px-1.5 py-2 text-sm transition hover:bg-hover">
                <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-surface-2" aria-hidden="true">{icon(w.tone)}</span>
                <span className="min-w-0 flex-1 leading-snug text-text-2 group-hover:text-text">{w.text}</span>
                {w.action && <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium text-text transition group-hover:border-line-strong">{w.action}<ArrowRight className="size-3" aria-hidden="true" /></span>}
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 border-t border-line pt-3 text-sm text-muted">Quiet so far. Log one thing you finished and it shows up here.</p>}
    </section>
  );
}
