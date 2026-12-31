import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Send, UserRound } from "lucide-react";
import { ForgeBrain } from "@/components/app/forge-brain";
import { RecordCurve } from "@/components/app/record-curve";
import { Stage, stageTitle } from "@/components/app/stage";
import { dbFeatures } from "@/lib/db-features";
import { requestTime } from "@/lib/forge";
import { loadGoal } from "@/lib/goal-load";
import { goalTitle } from "@/lib/goals";
import { weekly, weekOf, type Mark } from "@/lib/weekly";
import { getViewer } from "@/lib/supabase/server";
import { loadLoop } from "@/lib/week-load";

// The top of Home (2026-12-29): your record, glowing. It's the homepage's brain with one bright place for each
// result someone signed (components/app/forge-brain.tsx), turning as you scroll, and in front of it the total in
// large light type with the last 12 weeks as a line you can scrub (components/app/record-curve.tsx). Your goal,
// once set, is a line under the greeting.

export async function HomeBand({ first }: { first: string; quiet?: boolean }) {
  const { supabase, user, profile } = await getViewer();
  if (!user) return null;
  const now = requestTime();
  const f = await dbFeatures();
  const professional = profile?.account_type === "professional";
  const [loop, marks, newest, goal] = await Promise.all([
    loadLoop(supabase, user.id, now, professional),
    f.milestones ? loadRecordMarks(supabase, user.id, now) : [],
    f.milestones
      ? supabase.from("milestones").select("project_id").eq("owner_id", user.id).neq("status", "draft").order("created_at", { ascending: false }).order("id").limit(1).maybeSingle()
      : { data: null },
    f.goals ? loadGoal(supabase, user.id) : Promise.resolve(null),
  ]);
  const { streak, verified, pending: nWaiting } = loop;
  const working = goal && goal.status === "active" ? goalTitle(goal) : "";
  const fresh = verified === 0 && !newest.data;

  return (
    <Stage as="section" aria-label="Where you stand" className="min-h-[24rem]">
      <ForgeBrain lit={verified} className="[mask-image:linear-gradient(to_bottom,#000_76%,transparent)] absolute top-1 right-[-30%] -z-10 h-[14.5rem] w-[82%] sm:top-2 sm:right-[2%] sm:h-[18.5rem] sm:w-[50%]" />
      <div className="px-5 pt-7 sm:px-8 sm:pt-9">
      <h1 className={stageTitle}>{fresh ? "Welcome," : "Welcome back,"}<br />{first}</h1>
      {(working || streak.weeks > 1) && (
        <p className="mt-4 text-[15px] leading-relaxed text-pretty text-muted max-sm:max-w-[10.5rem] sm:max-w-[44%]">{working && <>Working toward <span className="text-text">{working.charAt(0).toLowerCase() + working.slice(1)}</span></>}{working && streak.weeks > 1 && ", "}{streak.weeks > 1 && `${streak.weeks} weeks in a row`}</p>
      )}
      </div>
      <div className="h-14 sm:h-24" />
      <RecordCurve flush compact ghost weeks={weekly(marks, now, 12)} total={verified} waiting={nWaiting}
        label={fresh ? "Your record starts here" : "Signed results on your record"}
        note={fresh
          ? "Log what you build, then ask someone who saw it to sign. Each signature adds one here."
          : nWaiting ? `${nWaiting} waiting to be signed` : "Nothing waiting to be signed"}
        actions={
          <>
            {newest.data && <Link href="/ask" className={pillCls}><Send className="size-4" aria-hidden="true" /> <span className="sm:hidden">Ask to sign</span><span className="max-sm:hidden">Ask for a signature</span></Link>}
            <Link href="/profile#proof" className={pillCls}><UserRound className="size-4" aria-hidden="true" /> Your record</Link>
          </>
        } />
    </Stage>
  );
}

// Book signatures by review week and waiting requests by the week they were created.
async function loadRecordMarks(supabase: SupabaseClient, owner: string, now: number): Promise<Mark[]> {
  const since = new Date(weekOf(now) - 11 * 7 * 864e5).toISOString();
  const pageSize = 500;
  const marks: Mark[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data } = await supabase.from("milestones")
      .select("status, created_at, reviewed_at")
      .eq("owner_id", owner)
      .or(`and(status.eq.verified,reviewed_at.gte.${since}),and(status.in.(pending,disputed),created_at.gte.${since})`)
      .order("id")
      .range(offset, offset + pageSize - 1);
    if (!data?.length) return marks;
    marks.push(...data);
    if (data.length < pageSize) return marks;
  }
}

const pillCls = "inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[13.5px] font-medium sm:h-10 sm:px-4 sm:text-sm text-text transition hover:border-line-strong hover:bg-hover/60";
