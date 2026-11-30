import { dbFeatures, eventWithHost } from "@/lib/db-features";
import { CalendarDays } from "lucide-react";
import Link from "next/link";
import { DROP_AFTER_MS, dateParts, withHost, type HostedEvent } from "@/lib/events";
import { requestTime } from "@/lib/forge";
import { getViewer } from "@/lib/supabase/server";
import { RailCard } from "@/components/app/rail-card";
import { MessageDock } from "@/components/messages/dock";
import { ThisWeekCard } from "./streak";
import { ConnectAgentCard } from "./connect-agent";
import { Suspense } from "react";

// Home's right rail (wide screens): this week (what the band above doesn't say), what's coming up and
// your messages. Trending tags and news went with the social feed (BRA-13): Home is what needs you.
export async function FeedRail() {
  const { supabase, user, profile } = await getViewer();
  if (!user || !profile) return null;
  const now = requestTime();
  const cutoff = new Date(now - DROP_AFTER_MS).toISOString();
  const f = await dbFeatures();
  const [ev, going, tokens] = await Promise.all([
    supabase.from("events").select(await eventWithHost()).eq("status", "published").gt("ends_at", cutoff).order("starts_at", { ascending: true }).limit(3),
    supabase.from("event_rsvps").select("event_id").eq("user_id", user.id).limit(500),
    // Has this member connected an AI tool yet (supabase/mcp.sql)? If not, Home suggests it.
    f.mcp ? supabase.from("api_tokens").select("id", { count: "exact", head: true }).is("revoked_at", null) : Promise.resolve({ count: 1 }),
  ]);
  const events = ((ev.data ?? []) as unknown as Parameters<typeof withHost>[0][]).map(withHost) as HostedEvent[];
  const goingSet = new Set((going.data ?? []).map((g) => g.event_id as string));
  return <RailView top={<><Suspense fallback={<div className="h-40 shimmer rounded-xl" aria-hidden="true" />}><ThisWeekCard /></Suspense>{(tokens.count ?? 1) === 0 && <ConnectAgentCard />}</>} events={events} going={goingSet} />;
}


// The rail's markup, separate from its queries so it can be previewed with sample data.
export function RailView({ events, going: goingSet, top }: { events: HostedEvent[]; going: Set<string>; top?: React.ReactNode }) {
  return (
    <div className="no-scrollbar sticky top-6 flex max-h-[calc(100dvh-3rem)] flex-col gap-3 [&>*]:shrink-0 overflow-y-auto overscroll-contain pb-2">
      {top}
      <ComingUp events={events} going={goingSet} />

      <MessageDock variant="rail" />
    </div>
  );
}

function ComingUp({ events, going }: { events: HostedEvent[]; going: Set<string> }) {
  return (
    <RailCard id="events" title="Coming up" icon={<CalendarDays />} href="/events" summary={events[0] ? `Next: ${events[0].title}` : "Nothing scheduled yet"}>
      <ul className="mt-3 flex flex-col gap-2">
        {events.map((e) => {
          const d = dateParts(e.starts_at, "UTC");
          return (
            <li key={e.id}>
              <Link href={`/events/${e.id}`} className="group flex gap-3 rounded-xl p-1.5 transition hover:bg-hover">
                <span className="flex w-11 shrink-0 flex-col items-center overflow-hidden rounded-xl border border-line bg-surface">
                  <span className="bg-accent-grad w-full py-0.5 text-center text-[9px] font-semibold text-on-accent uppercase">{d.mon}</span>
                  <span className="py-1 text-base leading-none font-semibold">{d.day}</span>
                </span>
                <span className="min-w-0 self-center">
                  <span className="block truncate text-sm font-medium">{e.title}</span>
                  <span className="block truncate text-xs text-faint">{going.has(e.id) ? "✓ You're going · " : ""}{e.host}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {!events.length && (
        <p className="mt-2 text-sm text-muted">
          Nothing scheduled yet. <Link href="/events" className="font-medium text-text hover:underline">Find events →</Link>
        </p>
      )}
    </RailCard>
  );
}
