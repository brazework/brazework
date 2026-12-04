import Link from "next/link";
import { Flame, PenLine, Send, UserRound } from "lucide-react";
import { RecordCurve } from "@/components/app/record-curve";
import { dbFeatures } from "@/lib/db-features";
import { requestTime } from "@/lib/forge";
import { loadGoal } from "@/lib/goal-load";
import { goalTitle } from "@/lib/goals";
import { weekly, type Mark } from "@/lib/school-analytics";
import { getViewer } from "@/lib/supabase/server";
import { loadLoop } from "@/lib/week-load";

// The top of Home, as a bank's home (BRA-81): one filled card. Its top is the forge, where the greeting
// sits: dark in both themes, lit from below by the fire, sparks rising and a bright weld seam along its
// foot (globals.css .forge-band). Under the seam is your record as a balance, the signed total in large
// light type with the last 12 weeks as a line you can scrub (components/app/record-curve.tsx, as on a
// student's school portal), and the few things you do from Home as buttons. Your goal, once set, is a
// line under the greeting, and your streak a chip in the fire. Sparks and the fire's flicker are still
// with reduced motion.

export async function HomeBand({ first }: { first: string; quiet?: boolean }) {
  const { supabase, user, profile } = await getViewer();
  if (!user) return null;
  const now = requestTime();
  const f = await dbFeatures();
  const professional = profile?.account_type === "professional";
  // Your milestones, newest first: when each was asked and signed draws the line, and the newest
  // one's project is where "Ask for a signature" goes.
  const [loop, mine, school, goal] = await Promise.all([
    loadLoop(supabase, user.id, now, professional),
    f.milestones
      ? supabase.from("milestones").select("status, created_at, reviewed_at, project_id").eq("owner_id", user.id).neq("status", "draft").order("created_at", { ascending: false }).limit(500)
      : Promise.resolve({ data: [] }),
    supabase.rpc("my_school"),
    f.goals ? loadGoal(supabase, user.id) : Promise.resolve(null),
  ]);
  const ms = (mine.data ?? []) as (Mark & { project_id: string })[];
  const s = school.data as { domain?: string; school?: string } | null;
  const schoolName = s?.domain ? s.school || s.domain : "";
  const nWaiting = ms.filter((m) => m.status === "pending").length;
  const { streak, verified } = loop;
  const working = goal && goal.status === "active" ? goalTitle(goal) : "";
  const fresh = verified === 0 && ms.length === 0;
  // Each spark's place, drift, speed and start, fixed so the server and the browser agree.
  const sparks = [[8, 14, 5.2, 0], [19, -10, 6.4, 1.8], [31, 18, 4.8, 3.1], [46, -14, 5.8, 0.9], [58, 12, 6.8, 2.6], [69, -8, 5.0, 4.0], [81, 16, 6.0, 1.2], [92, -12, 5.4, 3.5]];

  return (
    <section aria-label="Where you stand" className="home-hero overflow-hidden rounded-3xl border border-line bg-surface">
      <div className="forge-band relative isolate overflow-hidden px-6 pt-6 pb-8 sm:px-8 sm:pt-7 sm:pb-9">
        <div aria-hidden="true" className="forge-heat" />
        {sparks.map(([x, dx, d, delay], i) => (
          <span key={i} aria-hidden="true" className="forge-spark" style={{ left: `${x}%`, "--dx": `${dx}px`, animationDuration: `${d}s`, animationDelay: `${delay}s` } as React.CSSProperties} />
        ))}
        <div className="relative flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-[#f3c9a8]">{schoolName || (professional ? "Your record" : "Your work")}</p>
            <h1 className="mt-1.5 text-[1.875rem] leading-[1.08] font-[380] tracking-[-0.035em] text-balance text-[#fff8f1] sm:text-[2.5rem]">Welcome back, {first}</h1>
            {working && <p className="mt-2 text-sm text-[#e8c3a6]">Working toward <span className="text-[#fff1e4]">{working.charAt(0).toLowerCase() + working.slice(1)}</span></p>}
          </div>
          {streak.weeks > 0 && (
            <span className="forge-chip inline-flex h-8 xl:hidden items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-[#fff3e6]">
              <Flame className="size-3.5 text-[#ffb36b]" aria-hidden="true" /> {streak.weeks}-week streak
            </span>
          )}
        </div>
      </div>
      <RecordCurve flush compact weeks={weekly(ms, now, 12)} total={verified} waiting={nWaiting}
        label={fresh ? "Your record starts here" : "Signed results on your record"}
        note={fresh
          ? "Log what you build, then ask someone who saw it to sign. Each signature adds one here."
          : nWaiting ? `${nWaiting} waiting to be signed` : "Nothing waiting to be signed"}
        actions={
          <>
            <Link href="/feed#composer" className="btn-ink inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-medium sm:h-10 sm:px-4 sm:text-sm"><PenLine className="size-4" aria-hidden="true" /> Log work</Link>
            {ms[0] && <Link href={`/projects/${ms[0].project_id}#log`} className={pillCls}><Send className="size-4" aria-hidden="true" /> <span className="sm:hidden">Ask to sign</span><span className="max-sm:hidden">Ask for a signature</span></Link>}
            <Link href="/profile#proof" className={pillCls}><UserRound className="size-4" aria-hidden="true" /> Your record</Link>
          </>
        } />
    </section>
  );
}

const pillCls = "inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[13.5px] font-medium sm:h-10 sm:px-4 sm:text-sm text-text transition hover:border-line-strong hover:bg-hover/60";
