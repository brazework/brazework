"use client";
import { Check, Loader2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { ChatSummary } from "@/lib/copilot-chats";
import { cn } from "@/lib/forge";
import { findChats } from "@/lib/torch-chat";

// Your chats with Torch, down the side of its page: start one, find one, open, rename or delete it.
// Deleting is for good, so it asks once, in the row itself.
const WHEN = (iso: string) => { const d = (Date.now() - new Date(iso).getTime()) / 86400000; return d < 1 ? "Today" : d < 7 ? "This week" : "Earlier"; };
const icon = "grid size-7 place-items-center rounded-md text-faint transition hover:bg-surface-2 hover:text-text";

export function ChatRail({ list, current, opening, onOpen, onNew, onRename, onDelete, onDeleteAll }: {
  list: ChatSummary[]; current: string | null; opening: string | null;
  onOpen: (id: string) => void; onNew: () => void; onRename: (id: string, title: string) => void; onDelete: (id: string) => void; onDeleteAll: () => void;
}) {
  const [find, setFind] = useState("");
  const [edit, setEdit] = useState<{ id: string; title: string } | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const found = findChats(list, find);
  const groups = found.reduce<{ when: string; chats: ChatSummary[] }[]>((g, c) => {
    const when = WHEN(c.updated_at);
    if (g.at(-1)?.when === when) g.at(-1)!.chats.push(c); else g.push({ when, chats: [c] });
    return g;
  }, []);
  const save = () => { if (edit?.title.trim()) onRename(edit.id, edit.title.trim()); setEdit(null); };
  return (
    <div className="flex h-full flex-col">
      <button type="button" onClick={onNew} title="New chat (⌘⇧O)" className="flex h-10 w-full shrink-0 items-center gap-2.5 rounded-lg px-2.5 text-[max(13px,0.875rem)] font-medium text-text transition hover:bg-hover">
        <span className="bg-accent-grad grid size-6 place-items-center rounded-full text-on-accent"><Plus className="size-3.5" aria-hidden="true" /></span>New chat
      </button>
      {list.length > 0 && (
        <label className="mt-1 flex h-9 shrink-0 items-center gap-2.5 rounded-lg px-3.5 text-faint focus-within:bg-hover">
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <span className="sr-only">Find a chat</span>
          <input value={find} onChange={(e) => setFind(e.target.value)} type="search" placeholder="Find a chat" style={{ outline: "none" }} className="min-w-0 flex-1 bg-transparent text-[max(13px,0.875rem)] text-text placeholder:text-faint [&::-webkit-search-cancel-button]:hidden" />
          {find && <button type="button" onClick={() => setFind("")} aria-label="Clear" className="hover:text-text"><X className="size-3.5" /></button>}
        </label>
      )}
      <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
        {groups.map((g) => (
          <div key={g.when} className="mt-4 first:mt-0">
            <h2 className="px-2.5 pb-1 text-[max(12px,0.75rem)] text-muted">{g.when}</h2>
            <ul className="space-y-px">
              {g.chats.map((c) => {
                const name = c.title || "New chat";
                if (edit?.id === c.id) return (
                  <li key={c.id}>
                    <form onSubmit={(e) => { e.preventDefault(); save(); }} className="flex h-9 items-center gap-1 rounded-lg bg-surface pr-1 pl-2.5 ring-1 ring-line-strong">
                      <input autoFocus aria-label="Chat name" value={edit.title} maxLength={120} onFocus={(e) => e.target.select()} onChange={(e) => setEdit({ id: c.id, title: e.target.value })} onKeyDown={(e) => { if (e.key === "Escape") setEdit(null); }} style={{ outline: "none" }} className="min-w-0 flex-1 bg-transparent text-[max(12px,0.8438rem)]" />
                      <button type="submit" aria-label="Save name" className={icon}><Check className="size-3.5" /></button>
                    </form>
                  </li>
                );
                if (asking === c.id) return (
                  <li key={c.id} role="group" aria-label={`Delete ${name}?`} className="flex h-9 items-center gap-1 rounded-lg bg-surface pr-1 pl-2.5 text-[max(12px,0.8438rem)] ring-1 ring-line-strong">
                    <span className="flex-1 truncate">Delete for good?</span>
                    <button type="button" onClick={() => { setAsking(null); onDelete(c.id); }} className="rounded-md px-2 py-1 text-[max(12px,0.8125rem)] font-medium text-danger hover:bg-hover">Delete</button>
                    <button type="button" autoFocus onClick={() => setAsking(null)} className="rounded-md px-2 py-1 text-[max(12px,0.8125rem)] text-text-2 hover:bg-hover">Keep</button>
                  </li>
                );
                const here = c.id === current;
                return (
                  <li key={c.id} className="group relative">
                    <button type="button" onClick={() => onOpen(c.id)} aria-current={here ? "true" : undefined} title={name}
                      className={cn("flex h-9 w-full items-center gap-2 rounded-lg pr-16 pl-2.5 text-left text-[max(12px,0.8438rem)] transition xl:pr-2.5 xl:group-focus-within:pr-16 xl:group-hover:pr-16", here ? "nav-pill font-medium text-text" : "text-text-2 hover:bg-hover hover:text-text")}>
                      <span className="truncate">{name}</span>
                      {opening === c.id && <Loader2 className="ml-auto size-3.5 shrink-0 animate-spin text-muted" aria-hidden="true" />}
                    </button>
                    <span className="absolute top-1 right-1 flex transition xl:opacity-0 xl:group-focus-within:opacity-100 xl:group-hover:opacity-100">
                      <button type="button" onClick={() => setEdit({ id: c.id, title: name })} aria-label={`Rename chat: ${name}`} className={icon}><Pencil className="size-3.5" /></button>
                      <button type="button" onClick={() => setAsking(c.id)} aria-label={`Delete chat: ${name}`} className={icon}><Trash2 className="size-3.5" /></button>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
        {!list.length && <p className="px-2.5 text-[max(12px,0.8125rem)] leading-relaxed text-muted">Your chats show up here. Only you can see them.</p>}
        {list.length > 0 && !found.length && <p role="status" className="px-2.5 text-[max(12px,0.8125rem)] text-muted">No chat is named that.</p>}
      </div>
      <p className="mt-3 px-2.5 text-[max(12px,0.75rem)] leading-relaxed text-muted">
        Only you see these. Kept 180 days after you last use them.
        {list.length > 0 && <button type="button" onClick={onDeleteAll} className="mt-1 block underline underline-offset-2 hover:text-text">Delete all chats</button>}
      </p>
    </div>
  );
}
