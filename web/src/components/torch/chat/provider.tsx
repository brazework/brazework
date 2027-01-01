"use client";
import { usePathname } from "next/navigation";
import { createContext, Suspense, use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SavedMsg } from "@/lib/copilot-chats";
import { TORCH_ASK, TORCH_OPEN, hereOf } from "@/lib/ember-bar";
import { focusLogBox } from "@/lib/log-box";
import { useChat } from "./use-chat";
import { useFlows } from "./use-flows";

// The one conversation with Torch, above every page: its own page (room.tsx) and the box at the foot of the others
// (components/ember/ask-bar.tsx) are two views of it. Leave a page mid-answer and it's still being written on the next.

/** Tells the conversation which page you're on. Apart, so the rest of the page can be served before the address is known. */
function Here({ onPath }: { onPath: (path: string) => void }) {
  const path = usePathname();
  useEffect(() => onPath(path), [path, onPath]);
  return null;
}

function useTorchState() {
  const [path, setPath] = useState("");
  const chat = useChat(), flows = useFlows(chat);
  const [shown, setShown] = useState(false); // the conversation, open over a page that isn't Torch's
  // It doesn't follow you to the next page: that one opens clear, with the conversation one tap away.
  const [from, setFrom] = useState(path);
  if (from !== path) { setFrom(path); if (shown && !chat.busy) setShown(false); }
  const working = chat.busy || !!flows.talk?.busy || !!flows.saving || !!flows.sign?.busy;

  const { reset } = flows, { fresh, adopt, open } = chat;
  const startOver = useCallback(() => { reset(); fresh(); }, [reset, fresh]);
  const show = useCallback((c: { id: string; messages: SavedMsg[] }) => { reset(); adopt(c); }, [reset, adopt]);
  const openChat = async (id: string) => { if (id !== chat.chatId) reset(); return open(id); };

  // A company's brief is about someone else's work: what's said over it stays with it.
  const brief = hereOf(path)?.kind === "brief" ? path : "", last = useRef(brief);
  useEffect(() => { if (last.current && last.current !== brief) startOver(); last.current = brief; }, [brief, startOver]);

  // A card on the page asked Torch something, or the Torch button on a phone: it opens right here.
  const now = useRef({ ask: chat.ask, openChat, path });
  useEffect(() => { now.current = { ask: chat.ask, openChat, path }; });
  useEffect(() => {
    const onAsk = (e: Event) => { const q = (e as CustomEvent<string>).detail; if (typeof q !== "string" || !q.trim()) return; setShown(true); void now.current.ask(q, { page: hereOf(now.current.path), talk: now.current.path === "/copilot" }); };
    const onOpen = (e: Event) => { const id = (e as CustomEvent<string>).detail; setShown(true); requestAnimationFrame(() => focusLogBox()); if (id) void now.current.openChat(id); };
    window.addEventListener(TORCH_ASK, onAsk); window.addEventListener(TORCH_OPEN, onOpen);
    return () => { window.removeEventListener(TORCH_ASK, onAsk); window.removeEventListener(TORCH_OPEN, onOpen); };
  }, []);

  return { setPath, chat, flows, working, shown, setShown, startOver, openChat, show };
}

type Torch = ReturnType<typeof useTorchState>;
const Ctx = createContext<Torch | null>(null);
export function TorchProvider({ children }: { children: React.ReactNode }) {
  const t = useTorchState();
  const kids = useMemo(() => children, [children]);
  return <Ctx value={t}><Suspense fallback={null}><Here onPath={t.setPath} /></Suspense>{kids}</Ctx>;
}
export function useTorch(): Torch {
  const t = use(Ctx);
  if (!t) throw new Error("Torch's conversation is only inside the app");
  return t;
}
