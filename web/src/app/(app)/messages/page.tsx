import { avatarSrc } from "@/lib/media";
import type { Metadata } from "next";
import { MessageSquare, Send, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/ui";
import { dbFeatures } from "@/lib/db-features";
import { getViewer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Messages" };

// Desktop: the right pane before a conversation is picked. (Phones show the list instead.)
// Not an empty screen: your club chats and the people in your clubs, one click from a conversation.
export default function MessagesHome() {
  return (
    <div className="h-full overflow-y-auto p-6 sm:p-10">
      {/* Centred in the pane both ways while it fits; it scrolls from the top once it doesn't. */}
      <div className="flex min-h-full flex-col justify-center">
        <Suspense fallback={<Intro />}>
          <Starts />
        </Suspense>
      </div>
    </div>
  );
}

function Intro() {
  return (
    <div className="flex flex-col items-center text-center">
      <div className="grid size-10 place-items-center rounded-lg border border-line text-muted"><MessageSquare className="size-4" /></div>
      <p className="mt-3 text-[0.9375rem] font-medium">Pick a conversation, or start one</p>
      <p className="mt-1 max-w-xs text-[max(12px,0.8125rem)] text-muted">People you&apos;re not connected with arrive as requests, so your inbox stays yours.</p>
    </div>
  );
}

async function Starts() {
  const { supabase, user } = await getViewer();
  if (!user) return <Intro />;
  const { groupChats } = await dbFeatures();
  const [{ data: mine }, chats] = await Promise.all([
    supabase.from("community_members").select("community_id").eq("uid", user.id).limit(50),
    groupChats ? supabase.rpc("my_chats") : Promise.resolve({ data: [] }),
  ]);
  const clubIds = ((mine ?? []) as { community_id: string }[]).map((r) => r.community_id);
  const { data: mates } = clubIds.length
    ? await supabase.from("community_members").select("uid, first_name, last_name, headline").in("community_id", clubIds).neq("uid", user.id).order("joined_at", { ascending: false }).limit(40)
    : { data: [] };
  const seen = new Set<string>();
  const people = ((mates ?? []) as { uid: string; first_name: string; last_name: string; headline: string }[]).filter((m) => !seen.has(m.uid) && seen.add(m.uid)).slice(0, 6);
  const { data: pics } = people.length ? await supabase.from("profiles").select("id, avatar_path").in("id", people.map((p) => p.uid)) : { data: [] };
  const pic = new Map(((pics ?? []) as { id: string; avatar_path?: string | null }[]).map((p) => [p.id, avatarSrc(p)]));
  const rooms = ((chats.data ?? []) as { id: string; kind: string; title: string; subtitle: string }[]).filter((c) => c.kind !== "event").slice(0, 4);
  // People first: the ones who were there. Then the rooms you share with them.
  return (
    <div className="ch-start">
      <h2>{people.length ? "Say hello to someone who was there." : "Pick a conversation, or start one"}</h2>
      <p>People you&apos;re not connected with arrive as requests, so your inbox stays yours.</p>
      {!rooms.length && !people.length && (
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/network?tab=suggested" className="inline-flex h-11 items-center gap-1.5 rounded-full bg-accent px-5 text-[0.9375rem] font-medium text-on-accent"><Users className="size-4" /> Find people</Link>
          <Link href="/communities?tab=discover" className="inline-flex h-11 items-center gap-1.5 rounded-full border border-line px-5 text-[0.9375rem] font-medium transition hover:bg-hover">Join a club</Link>
        </div>
      )}
      {people.length > 0 && (
        <ul className="ch-people" aria-label="People in your clubs">
          {people.map((m) => {
            const name = `${m.first_name} ${m.last_name}`.trim();
            return (
              <li key={m.uid}>
                <Link href={`/u/${m.uid}`}><span aria-hidden="true"><Avatar first={m.first_name} last={m.last_name} size={72} src={pic.get(m.uid)} /></span><b>{name}</b></Link>{m.headline && <span>{m.headline}</span>}
                <Link href={`/messages/new?to=${m.uid}`} className="ch-say"><Send aria-hidden="true" /> Message<span className="sr-only"> {name}</span></Link>
              </li>
            );
          })}
        </ul>
      )}
      {rooms.length > 0 && (
        <section aria-labelledby="rooms-h">
          <h3 id="rooms-h">Your club chats</h3>
          <ul className="ch-rooms">{rooms.map((c) => <li key={c.id}><Link href={`/messages/g/${c.id}`}><Users aria-hidden="true" /><b>{c.title}</b><span>{c.subtitle}</span></Link></li>)}</ul>
        </section>
      )}
    </div>
  );
}
