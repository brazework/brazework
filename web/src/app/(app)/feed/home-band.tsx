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
    <section aria-label="Where you stand">
      {/* Brazework's mark: a small copper bead, the brand's one warm note on Home. */}
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-[var(--brand)]" />
        {schoolName || (professional ? "Your record" : "Your work")}
      </p>
      <h1 className={cn(pageTitleCls, "mt-1")}>Welcome back, {first}</h1>
      <p className="mt-1.5 text-[13px] text-muted">
        <span className="text-text-2"><b className="font-medium text-text tabular-nums">{verified}</b> signed</span>
        <Dot /><span className="text-text-2"><b className="font-medium text-text tabular-nums">{nWaiting}</b> waiting</span>
        {streak.weeks > 0 && <span className="xl:hidden"><Dot /><span className="text-text-2"><b className="font-medium text-[var(--brand)] tabular-nums">{streak.weeks}</b>-week streak</span></span>}
        {working && <><Dot /><span>Working toward {working.charAt(0).toLowerCase() + working.slice(1)}</span></>}
      </p>
    </section>
  );
}

const Dot = () => <span aria-hidden="true" className="mx-1.5 text-faint">·</span>;
