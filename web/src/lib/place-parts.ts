import { cache } from "react";
import { dbFeatures } from "@/lib/db-features";
import { requestTime } from "@/lib/forge";
import type { Parts } from "@/lib/places";
import { getViewer } from "@/lib/supabase/server";

// Which parts of the app this member's clubs use (lib/places.ts PlacePart). Chats and Events stay out of
// sight until there is one: a new club shouldn't open on empty rooms. A chat counts once it's been started,
// with a person or in a club; an event once one of your clubs has it coming up, or you said you're going.
// Cards show wherever Torch interviews are on. Remembered for one render, so every bar on a page asks the
// database once between them; row-level security limits each count to what you can see.
export const loadParts = cache(async (): Promise<Parts> => {
  const { supabase, user } = await getViewer();
  if (!user) return { cards: false, chats: false, events: false };
  const f = await dbFeatures();
  const now = new Date(requestTime()).toISOString();
  const { data: rows } = await supabase.from("community_members").select("community_id").eq("uid", user.id).limit(200);
  const clubs = ((rows ?? []) as { community_id: string }[]).map((r) => r.community_id);
  const [direct, group, club, going] = await Promise.all([
    supabase.from("conversations").select("id").limit(1),
    f.groupChats ? supabase.from("chats").select("id").limit(1) : null,
    f.clubEvents && clubs.length ? supabase.from("events").select("id").in("community_id", clubs).eq("status", "published").gt("ends_at", now).limit(1) : null,
    supabase.from("event_rsvps").select("event_id, events!inner(ends_at)").eq("user_id", user.id).gt("events.ends_at", now).limit(1),
  ]);
  return {
    cards: f.torchInterviews && f.torchFlow,
    chats: !!direct.data?.length || !!group?.data?.length,
    events: !!club?.data?.length || !!going.data?.length,
  };
});
