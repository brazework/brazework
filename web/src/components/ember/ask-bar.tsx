"use client";
import { SquarePen, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AttachButton, AttachedList } from "@/components/copilot/attach";
import { TorchMeter } from "@/components/copilot/torch-meter";
import { GlobalSearch } from "@/components/search/global-search";
import { useTorch } from "@/components/torch/chat/provider";
import { Thread } from "@/components/torch/chat/thread";
import { hereOf, openTorch } from "@/lib/ember-bar";
import { LOG_HASH, focusLogBox } from "@/lib/log-box";
import { torchHere } from "@/lib/torch-here";
import { endsAsking } from "@/lib/work-trail";

// Torch's box, at the foot of every page but its own: it says what it's looking at, offers a few things worth asking
// there, and its conversation opens over the page in the same bubbles as on Torch's page. It is that conversation
// (components/torch/chat): go to Torch's tab and it carries on there. On a phone the Torch button in the tab bar opens
// it. Type to search people and clubs, press Enter to ask. Nothing is saved until the member presses a card's button.
export function AskBar() {
  const path = usePathname(), still = useReducedMotion();
  const { chat, flows, shown, setShown, startOver } = useTorch();
  const { busy, up, msgs } = chat, { taker } = flows;
  // Open while you're in it, with what this page is about, asked for the first time it opens.
  const [at, setAt] = useState(false);
  const [here, setHere] = useState<{ path: string; title: string; asks: string[]; last?: { id: string; title: string } | null } | null>(null);
  const look = () => {
    setAt(true);
    const page = hereOf(path);
    if (here?.path === path || !page) return;
    void torchHere(page).then((h) => setHere({ path, title: h?.title ?? "", asks: h?.asks ?? [], last: h?.last ?? null })).catch(() => null);
  };
  const open = shown && msgs.length > 0;
  // Escape puts the conversation away, wherever the cursor is. It's there when you open the box again.
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("[role=dialog]")) { setAt(false); setShown(false); } };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open, setShown]);
  const [was, setWas] = useState(path);
  if (was !== path) { setWas(path); setAt(false); }
  // Arriving to log work (lib/log-box.ts LOG_HREF): the box is ready to type in.
  useEffect(() => { if (window.location.hash === LOG_HASH) focusLogBox(); }, [path]);

  // Reading down a page, it folds to a small button so it never sits on what you're reading; it opens on a click, and by itself at the foot of the page, where nothing is under it.
  const [small, setSmall] = useState(false);
  useEffect(() => {
    const on = () => setSmall(document.documentElement.scrollHeight - window.innerHeight - window.scrollY > 90);
    on();
    // Pages arrive in pieces, so what's under the box changes without a scroll.
    const grow = new ResizeObserver(on); grow.observe(document.body);
    window.addEventListener("scroll", on, { passive: true });
    return () => { grow.disconnect(); window.removeEventListener("scroll", on); };
  }, [path]);

  // Torch's own page has its box, and a chat with a person has one too.
  if (/^\/(copilot|messages)\b/.test(path)) return null;
  const last = msgs.at(-1), answering = !busy && open && (!!taker || (last?.role === "assistant" && !last.proposals?.length && endsAsking(last.content)));
  const company = /^\/(employers|talent|org|company)\b/.test(path);
  const now = here?.path === path ? here : null, folded = small && !at && !open, hint = folded ? "Ask Torch" : taker ? taker.hint : now?.title ? `Ask about ${now.title}` : company ? "Ask Torch about your interviews…" : "";
  const say = (q: string) => { setShown(true); if (taker && open) taker.take(q, []); else void chat.ask(q, { page: hereOf(path) }); };
  return (
    <div className="dock" data-at={at || open || undefined} data-open={open || undefined} data-small={folded || undefined} role="region" aria-label="Torch"
      onFocus={look} onKeyDown={(e) => { if (e.key === "Escape") { setAt(false); (document.activeElement as HTMLElement | null)?.blur(); } }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setAt(false); }}>
      <AnimatePresence initial={false}>
        {open && (
          <motion.section key="chat" aria-label="Torch's answer" className="dock-chat" initial={still ? { opacity: 0 } : { opacity: 0, y: 28, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: still ? 0 : 20, scale: still ? 1 : 0.98 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
            <header><b>{chat.title || "Torch"}</b>
              {chat.remaining !== null && <TorchMeter remaining={chat.remaining} />}
              <button type="button" onClick={() => { startOver(); focusLogBox(); }} aria-label="New chat" title="New chat"><SquarePen aria-hidden="true" /></button>
              <button type="button" onClick={() => { setShown(false); setAt(false); }} aria-label="Close Torch's answer" title="Close"><X aria-hidden="true" /></button></header>
            <Thread compact />
          </motion.section>
        )}
      </AnimatePresence>
      {at && !open && (now?.title || !!now?.asks.length || msgs.length > 0) && (
        <div className="dock-here">
          {now?.title && <p>Looking at <b>{now.title}</b></p>}
          {msgs.length > 0 ? <button type="button" className="dock-last" onClick={() => setShown(true)}>Back to: {chat.title || "your chat"}</button>
            : now?.last && <button type="button" className="dock-last" onClick={() => openTorch(now.last!.id)}>Continue: {now.last.title}</button>}
          {now?.asks.map((a) => <button key={a} type="button" onClick={() => say(a)}>{a}</button>)}
        </div>
      )}
      <AttachedList up={up} sent={msgs.length > 0} className="mb-2 rounded-2xl border border-line bg-surface px-3 py-2" />
      <GlobalSearch dock hint={hint} onAsk={say} asking={busy} uploading={up.sending !== null} answering={answering} attach={company ? null : <AttachButton up={up} className="-mr-1" />} />
    </div>
  );
}
