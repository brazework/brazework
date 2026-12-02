import { ArrowRight, BadgeCheck, Building2, CalendarClock, CalendarDays, Clock, Eye, Flame, Hammer, Hourglass, MessagesSquare, PenLine, ShieldCheck, Sparkles, Target, Users, type LucideIcon } from "lucide-react";
import { Gem, type GemTone } from "@/components/app/gem";
import type { WeekItem } from "@/lib/week";
import Link from "next/link";
import { cn, requestTime } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import { loadLoop, type Loop } from "@/lib/week-load";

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
// Premium pass (2026-12-01, Josh: "no flat icons"): a raised panel; the flame on a lit copper tile and
// the streak as a figure; the eight weeks as blocks (copper when you showed work, a recessed well when
// you didn't, this week dashed until it's filled); each line led by its own tile, coloured only when
// it's proof (signed green, waiting amber) or your next build step (copper).
export function ThisWeekView({ l }: { l: Pick<Loop, "streak" | "recent" | "week" | "viewers"> }) {
  const companies = l.viewers?.companies ?? [];
  const weeks = l.streak.weeks;
  const shown = l.recent.filter(Boolean).length;
  return (
    <section aria-label="Your week" className="panel-raised rounded-3xl p-4">
      <div className="flex items-center gap-3">
        <Gem tone="brand" size="lg"><Flame /></Gem>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold tracking-tight">This week</h2>
          <p className="truncate text-[13px] text-muted">
            {weeks ? (l.streak.thisWeek ? "Done for this week" : "Show work to keep it") : "No streak yet: show one thing you built"}
          </p>
        </div>
        {weeks > 0 && (
          <span className="streak-badge shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums">{weeks}-week streak</span>
        )}
      </div>

      {/* The last eight weeks. */}
      <div className="mt-4" role="img" aria-label={`Showed work in ${shown} of the last ${l.recent.length} weeks`}>
        <div className="grid grid-flow-col gap-1.5">
          {l.recent.map((on, i) => {
            const now = i === l.recent.length - 1;
            return <span key={i} className={cn("h-6 rounded-md", on ? "week-on" : now ? "border border-dashed border-[color-mix(in_oklab,var(--brand)_70%,transparent)] bg-[var(--brand-soft)]/40" : "week-off")} />;
          })}
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-faint"><span>8 weeks ago</span><span>This week</span></div>
      </div>

      {companies.length > 0 && (
        <Link href="/dashboard" className="mt-3 flex items-center gap-3 rounded-2xl border border-line bg-surface-2/60 px-3 py-2.5 text-sm transition hover:border-line-strong">
          <Gem size="sm"><Building2 /></Gem>
          <span className="min-w-0 leading-snug"><span className="font-medium">{companies.slice(0, 2).join(", ")}{companies.length > 2 ? ` and ${companies.length - 2} more` : ""}</span> <span className="text-muted">looked at your record</span></span>
        </Link>
      )}

      {l.week.length > 0 ? (
        <ul className="mt-4 flex flex-col gap-0.5 border-t border-line pt-2">
          {l.week.map((w) => {
            const { icon: Icon, tone } = lineIcon(w);
            return (
              <li key={w.id}>
                <Link href={w.href} className="group -mx-1.5 flex items-center gap-3 rounded-xl px-1.5 py-2 text-sm transition hover:bg-hover">
                  <Gem tone={tone} size="sm"><Icon /></Gem>
                  <span className="min-w-0 flex-1 leading-snug text-text-2 group-hover:text-text">{w.text}</span>
                  {w.action && <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium text-text shadow-[inset_0_1px_0_var(--raised-top)] transition group-hover:border-line-strong">{w.action}<ArrowRight className="size-3" aria-hidden="true" /></span>}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <p className="mt-4 border-t border-line pt-3 text-sm text-muted">Quiet so far. Log one thing you finished and it shows up here.</p>}
    </section>
  );
}

// Each line's tile: what it is, in proof's colour only when it's proof.
function lineIcon(w: Pick<WeekItem, "id" | "tone">): { icon: LucideIcon; tone: GemTone } {
  if (w.id.startsWith("verified-")) return { icon: BadgeCheck, tone: "ok" };
  switch (w.id) {
    case "verify": return { icon: ShieldCheck, tone: "wait" };
    case "pending": return { icon: Hourglass, tone: "wait" };
    case "viewers": return { icon: Eye, tone: "neutral" };
    case "posts": return { icon: MessagesSquare, tone: "neutral" };
    case "event": return { icon: CalendarDays, tone: "neutral" };
    case "join": return { icon: Users, tone: "neutral" };
    case "project": return { icon: Hammer, tone: "brand" };
    case "ask": return { icon: PenLine, tone: "neutral" };
    case "quiet": return { icon: Clock, tone: "neutral" };
    case "goal": return { icon: Target, tone: "brand" };
    default: return { icon: w.tone === "todo" ? CalendarClock : w.tone === "nudge" ? Sparkles : BadgeCheck, tone: "neutral" };
  }
}
