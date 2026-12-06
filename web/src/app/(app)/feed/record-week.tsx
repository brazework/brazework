import Link from "next/link";
import { dbFeatures } from "@/lib/db-features";
import { requestTime, cn } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import { SectionHead } from "./section-head";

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
      <SectionHead id="record-week" title="Your record this week"
        action={<Link href="/profile" className="shrink-0 text-xs text-muted underline-offset-4 transition hover:text-text hover:underline">Your record</Link>} />
      <ul className="feed-card divide-y divide-line overflow-hidden rounded-2xl feed-sheet">
        {rows.map((m) => {
          const signed = m.status === "verified";
          const waiting = m.status === "pending";
          const who = m.reviewer_name || m.community_name;
          const state = signed ? (who ? `Signed by ${who}` : "Signed") : waiting ? (m.community_name ? `Waiting on ${m.community_name}` : "Waiting for a signature") : m.status === "declined" ? "Not signed"
            // A draft nobody was asked about yet (the first-session card, onboarding), or a result GitHub backs: neither is disputed.
            : m.status === "draft" ? "Draft, not asked yet" : m.status === "logged" ? "Backed by GitHub" : "Disputed";
          return (
            <li key={m.id}>
              {/* Not preloaded: rows below the fold would each cost a server render and an auth check as the
                  feed scrolls past (e2e/k-feed-budget.cjs). A tap still opens the project at once. */}
              <Link href={`/projects/${m.project_id}`} prefetch={false} className="flex items-center gap-3 px-4 py-3 text-sm transition hover:bg-hover max-sm:px-5">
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
