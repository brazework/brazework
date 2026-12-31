import Link from "next/link";
import { Suspense } from "react";
import { dbFeatures, eventWithHost } from "@/lib/db-features";
import { DROP_AFTER_MS, dateParts, withHost, type HostedEvent } from "@/lib/events";
import { requestTime } from "@/lib/forge";
import { loadGoal } from "@/lib/goal-load";
import { goalTitle } from "@/lib/goals";
import { getViewer } from "@/lib/supabase/server";
import { Changed } from "./day";
import { RailMessages, RailPeople } from "./rail-people";

// Beside the feed, once there's room: what changed for you, people worth following, and what's coming up. Plain lists, no
// boxes, so the work stays the loudest thing on the page. A part with nothing in it doesn't show.
export function FeedRail() {
  return <><Suspense fallback={null}><Changed /></Suspense><Suspense fallback={null}><Aim /></Suspense><Suspense fallback={null}><RailMessages /></Suspense><Suspense fallback={null}><RailPeople /></Suspense><Suspense fallback={null}><ComingUp /></Suspense></>;
}

/** What they said they're after. Only they see it here. */
async function Aim() {
  const { supabase, user } = await getViewer();
  if (!user || !(await dbFeatures()).goals) return null;
  const goal = await loadGoal(supabase, user.id);
  if (goal?.status !== "active" || !goal.target) return null;
  return (
    <section aria-labelledby="rail-aim" className="rl">
      <div className="rl-head"><h2 id="rail-aim">Working toward</h2><Link href="/opportunities">See who&apos;s asking</Link></div>
      <p className="rl-aim">{goalTitle(goal)}</p>
    </section>
  );
}

async function ComingUp() {
  const { supabase, user } = await getViewer();
  if (!user) return null;
  const { data } = await supabase.from("events").select(await eventWithHost()).eq("status", "published").gt("ends_at", new Date(requestTime() - DROP_AFTER_MS).toISOString()).order("starts_at", { ascending: true }).limit(3);
  const events = ((data ?? []) as unknown as Parameters<typeof withHost>[0][]).map(withHost) as HostedEvent[];
  if (!events.length) return null;
  return (
    <section aria-labelledby="rail-events" className="rl">
      <div className="rl-head"><h2 id="rail-events">Coming up</h2><Link href="/events">All events</Link></div>
      <ul>{events.map((e) => { const d = dateParts(e.starts_at, "UTC"); return <li key={e.id}><Link href={`/events/${e.id}`} className="rl-event"><span aria-hidden="true"><b>{d.day}</b>{d.mon}</span><span><b>{e.title}</b><span>{e.host}</span></span></Link></li>; })}</ul>
    </section>
  );
}
