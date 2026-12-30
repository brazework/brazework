import Link from "next/link";
import { dbFeatures } from "@/lib/db-features";
import { cn } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import { SectionHead } from "./section-head";

// Your results, on Home under the box: the work you logged, newest first, each line with where its proof
// stands. This is what Brazework gives you back, in one glance, so it uses the app's proof colours: a green
// dot for signed, a dashed amber ring while it waits (docs/design/app.md). Your own rows only (row-level
// security). Hidden when there's nothing yet: the box above already says what to do.
const SHOWN = 6;

type Row = { id: string; title: string; status: string; community_name: string; reviewer_name: string; project_id: string; created_at: string; reviewed_at: string | null };

export async function YourResults() {
  const { supabase, user } = await getViewer();
  if (!user || !(await dbFeatures()).milestones) return null;
  const { data } = await supabase.from("milestones").select("id, title, status, community_name, reviewer_name, project_id, created_at, reviewed_at")
    .eq("owner_id", user.id).order("created_at", { ascending: false }).limit(SHOWN + 1);
  const all = (data ?? []) as Row[];
  const rows = all.slice(0, SHOWN);
  if (!rows.length) return null;
  return (
    <section aria-labelledby="your-results">
      <SectionHead id="your-results" title="Your results"
        action={<Link href="/profile#proof" className="shrink-0 text-xs text-muted underline-offset-4 transition hover:text-text hover:underline">{all.length > SHOWN ? "See all" : "Your record"}</Link>} />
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
