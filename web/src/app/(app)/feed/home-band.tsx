import Link from "next/link";
import { dbFeatures } from "@/lib/db-features";
import { requestTime, cn } from "@/lib/forge";
import { loadGoal } from "@/lib/goal-load";
import { goalTitle } from "@/lib/goals";
import { getViewer } from "@/lib/supabase/server";
import { loadLoop } from "@/lib/week-load";
import { pageTitleCls } from "@/components/app/page-ui";
import { Gem } from "@/components/app/gem";
import { BadgeCheck, Flame, Hourglass } from "lucide-react";

// The top of Home, as a desk (redesign 2026-11-30, Linear/Mercury restraint): no card, just who you
// are and where your record stands, in one sentence. The log box sits right under it, so there's no
// button here to repeat it. Your goal, once set, is part of the sentence (it was its own card).
// The streak also lives in the rail's This week card on wide screens, so the sentence carries it
// only where the rail doesn't show.
export async function HomeBand({ first }: { first: string; quiet?: boolean }) {
  const { supabase, user, profile } = await getViewer();
  if (!user) return null;
  const now = requestTime();
  const f = await dbFeatures();
  const professional = profile?.account_type === "professional";
  const [loop, waiting, school, goal] = await Promise.all([
    loadLoop(supabase, user.id, now, professional),
    f.milestones ? supabase.from("milestones").select("id", { count: "exact", head: true }).eq("owner_id", user.id).eq("status", "pending") : Promise.resolve({ count: 0 }),
    supabase.rpc("my_school"),
    f.goals ? loadGoal(supabase, user.id) : Promise.resolve(null),
  ]);
  const s = school.data as { domain?: string; school?: string } | null;
  const schoolName = s?.domain ? s.school || s.domain : "";
  const nWaiting = waiting.count ?? 0;
  const { streak, verified } = loop;
  const working = goal && goal.status === "active" ? goalTitle(goal) : "";

  return (
    // Home redesign (2026-12-01): a real page head. Premium pass (same day, Josh): a larger greeting
    // under a quiet line, and your record as one raised strip of stats (signed, waiting, the streak),
    // each with its icon on a lit tile in proof's colour, instead of flat dots in pills.
    <section aria-label="Where you stand" className="pt-1">
      <p className="text-[13px] font-medium text-muted">{schoolName || (professional ? "Your record" : "Your work")}</p>
      <h1 className={cn(pageTitleCls, "mt-1.5 text-[1.875rem] leading-[1.1] tracking-[-0.035em] sm:text-[2.375rem]")}>Welcome back, {first}</h1>
      {working && <p className="mt-2 text-sm text-muted">Working toward <span className="text-text-2">{working.charAt(0).toLowerCase() + working.slice(1)}</span></p>}
      <div className="panel-raised mt-5 grid w-full grid-cols-2 divide-x divide-line overflow-hidden rounded-2xl sm:inline-grid sm:w-auto sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none">
        <Stat href="/profile#projects" gem={<Gem tone="ok" size="sm"><BadgeCheck /></Gem>} n={verified} label="signed" />
        <Stat href="/profile#projects" className="max-sm:!border-r-0" gem={<Gem tone="wait" size="sm"><Hourglass /></Gem>} n={nWaiting} label="waiting" />
        {streak.weeks > 0 && <Stat className="col-span-2 border-t border-line sm:col-span-1 sm:border-t-0 xl:hidden" gem={<Gem tone="brand" size="sm"><Flame /></Gem>} n={streak.weeks} label="week streak" tone="brand" />}
      </div>
    </section>
  );
}

function Stat({ href, gem, n, label, tone, className }: { href?: string; gem: React.ReactNode; n: number; label: string; tone?: "brand"; className?: string }) {
  const body = (
    <>
      {gem}
      <span className="flex items-baseline gap-1.5">
        <b className={cn("text-[1.25rem] leading-none font-semibold tracking-[-0.02em] tabular-nums", tone === "brand" ? "text-[var(--brand)]" : "text-text")}>{n}</b>
        <span className="text-[13px] text-muted">{label}</span>
      </span>
    </>
  );
  const cls = cn("flex items-center gap-3 px-4 py-3 sm:min-w-[9.5rem] sm:pr-6", href && "transition-colors hover:bg-hover focus-visible:bg-hover focus-visible:outline-none", className);
  return href ? <Link href={href} className={cls}>{body}</Link> : <span className={cls}>{body}</span>;
}
