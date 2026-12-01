import Link from "next/link";
import { dbFeatures } from "@/lib/db-features";
import { requestTime, cn } from "@/lib/forge";
import { loadGoal } from "@/lib/goal-load";
import { goalTitle } from "@/lib/goals";
import { getViewer } from "@/lib/supabase/server";
import { loadLoop } from "@/lib/week-load";
import { pageTitleCls } from "@/components/app/page-ui";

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
    // Home redesign (2026-12-01): a real page head. Where you are as a quiet line, a bigger greeting,
    // and your record as chips you can open, in proof's colours (signed green, waiting dashed, the
    // streak copper) instead of a run of grey text.
    <section aria-label="Where you stand" className="pt-1">
      <p className="flex items-center gap-1.5 text-[12px] font-medium tracking-[0.01em] text-muted">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-[var(--brand)]" />
        {schoolName || (professional ? "Your record" : "Your work")}
      </p>
      <h1 className={cn(pageTitleCls, "mt-2 text-[1.75rem] tracking-[-0.03em] sm:text-[2rem]")}>Welcome back, {first}</h1>
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <Chip href="/profile#projects"><span aria-hidden="true" className="size-2 rounded-full bg-[var(--ok)]" /><span><b className="font-semibold text-text tabular-nums">{verified}</b> signed</span></Chip>
        <Chip href="/profile#projects"><span aria-hidden="true" className="size-2 rounded-full border border-dashed border-text-2" /><span><b className="font-semibold text-text tabular-nums">{nWaiting}</b> waiting</span></Chip>
        {streak.weeks > 0 && <Chip className="xl:hidden"><span aria-hidden="true" className="size-2 rounded-full bg-[var(--brand)]" /><span><b className="font-semibold text-[var(--brand)] tabular-nums">{streak.weeks}</b>-week streak</span></Chip>}
        {working && <span className="ml-1 text-[13px] text-muted">Working toward {working.charAt(0).toLowerCase() + working.slice(1)}</span>}
      </div>
    </section>
  );
}

function Chip({ href, className, children }: { href?: string; className?: string; children: React.ReactNode }) {
  const cls = cn("inline-flex h-7 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[13px] text-text-2 shadow-[0_1px_2px_rgb(0_0_0/0.04)]", href && "transition hover:border-line-strong hover:text-text", className);
  return href ? <Link href={href} className={cls}>{children}</Link> : <span className={cls}>{children}</span>;
}
