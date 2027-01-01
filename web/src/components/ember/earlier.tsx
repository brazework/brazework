"use client";
import { MessageCircle } from "lucide-react";
import type { ChatSummary } from "@/lib/copilot-chats";
import { openTorch } from "@/lib/ember-bar";
import { timeAgo } from "@/lib/forge";

// Conversations with Torch about a piece of work, on its page. One tap opens it over the page, and you carry on.
export function Earlier({ chats, title }: { chats: ChatSummary[]; title: string }) {
  if (!chats.length) return null;
  return (
    <section aria-labelledby="earlier-h" id="earlier" className="earlier scroll-mt-24">
      <h2 id="earlier-h" className="mb-2.5 text-[0.9375rem] font-semibold">{title}</h2>
      <ul>{chats.map((c) => (
        <li key={c.id}><button type="button" onClick={() => openTorch(c.id)}><MessageCircle aria-hidden="true" /><b>{c.title || "A conversation"}</b><time dateTime={c.updated_at} suppressHydrationWarning>{timeAgo(c.updated_at)}</time></button></li>))}</ul>
    </section>
  );
}
