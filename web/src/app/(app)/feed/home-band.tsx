import { dbFeatures } from "@/lib/db-features";
import { requestTime } from "@/lib/forge";
import { loadGoal } from "@/lib/goal-load";
import { goalTitle } from "@/lib/goals";
import { getViewer } from "@/lib/supabase/server";
import { loadLoop } from "@/lib/week-load";
import { HeadEyebrow, RecordChip, headTitleCls } from "@/components/app/record-chips";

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
    // streak copper) instead of a run of grey text. The chips are shared with School and the class page
    // (components/app/record-chips.tsx).
    <section aria-label="Where you stand" className="pt-1">
      <HeadEyebrow>{schoolName || (professional ? "Your record" : "Your work")}</HeadEyebrow>
      <h1 className={headTitleCls}>Welcome back, {first}</h1>
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <RecordChip tone="signed" n={verified} href="/profile#projects">signed</RecordChip>
        <RecordChip tone="waiting" n={nWaiting} href="/profile#projects">waiting</RecordChip>
        {streak.weeks > 0 && <RecordChip tone="streak" n={streak.weeks} className="xl:hidden">-week streak</RecordChip>}
        {working && <span className="ml-1 text-[13px] text-muted">Working toward {working.charAt(0).toLowerCase() + working.slice(1)}</span>}
      </div>
    </section>
  );
}

