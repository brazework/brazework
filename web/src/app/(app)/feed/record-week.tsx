import Link from "next/link";
import { dbFeatures } from "@/lib/db-features";
import { requestTime, cn } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";

// Your record this week, on Home (desk redesign 2026-11-30): the work you logged lately, each line
// with where its proof stands. This is the point of Brazework in one glance, so it uses the app's
// proof colours: a green dot for signed, a dashed amber ring while it waits (docs/design/app.md).
// Your own rows only (row-level security). Hidden when there's nothing yet: the log box above
// already says what to do.
const SHOWN = 5;
const SINCE_MS = 14 * 864e5;

type Row = { id: string; title: string; status: string; community_name: string; reviewer_name: string; project_id: string; created_at: string; reviewed_at: string | null };

export async function RecordWeek() {
  const { supabase, user } = await getViewer();
  if (!user || !(await dbFeatures()).milestones) return null;
  const since = new Date(requestTime() - SINCE_MS).toISOString();
  const { data } = await supabase.from("milestones").select("id, title, status, community_name, reviewer_name, project_id, created_at, reviewed_at")
    .eq("owner_id", user.id).or(`created_at.gt.${since},reviewed_at.gt.${since}`).order("created_at", { ascending: false }).limit(SHOWN);
  const rows = (data ?? []) as Row[];
  if (!rows.length) return null;
  return (
    <section aria-labelledby="record-week">
      <div className="mb-2 flex items-center justify-between gap-3 px-1">
        <h2 id="record-week" className="text-sm font-semibold">Your record this week</h2>
        <Link href="/profile" className="shrink-0 text-xs text-muted underline-offset-4 transition hover:text-text hover:underline">Your record</Link>
      </div>
      <ul className="glass-card divide-y divide-line overflow-hidden rounded-2xl">
        {rows.map((m) => {
          const signed = m.status === "verified";
          const waiting = m.status === "pending";
          const who = m.reviewer_name || m.community_name;
          const state = signed ? (who ? `Signed by ${who}` : "Signed") : waiting ? (m.community_name ? `Waiting on ${m.community_name}` : "Waiting for a signature") : m.status === "declined" ? "Not signed" : "Disputed";
          return (
            <li key={m.id}>
              <Link href={`/projects/${m.project_id}`} className="flex items-center gap-3 px-4 py-2.5 text-[13px] transition hover:bg-hover">
                <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-full", signed ? "bg-ok" : waiting ? "border-[1.5px] border-dashed border-wait" : "bg-line-strong")} />
                <span className="min-w-0 flex-1 truncate">{m.title}</span>
                <span className={cn("shrink-0 truncate text-xs", signed ? "text-ok" : waiting ? "text-text-2" : "text-muted")}>{state}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
