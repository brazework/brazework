"use server";
import { chatsAbout } from "@/lib/copilot-chats";
import { pageAbout } from "@/lib/copilot-page";
import { PAGE_ID, type PageRef } from "@/lib/ember-bar";
import { getViewer } from "@/lib/supabase/server";

/** What Torch's box is looking at on this page, and what's worth asking there. No call to Claude. */
export async function torchHere(page: PageRef): Promise<{ title: string; asks: string[]; last: { id: string; title: string } | null } | null> {
  if (!page || !PAGE_ID.test(page.id)) return null;
  const { supabase, user } = await getViewer();
  if (!user) return null;
  const [a, chats] = await Promise.all([pageAbout(supabase, user.id, page), chatsAbout(page.kind, page.id)]);
  const c = chats[0];
  return a && { title: a.title.slice(0, 80), asks: a.asks, last: c ? { id: c.id, title: (c.title || "your conversation").slice(0, 60) } : null };
}
