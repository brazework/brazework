// Client-only helpers (hooks and a button), imported from the chat thread components, which are client components.
import { ArrowDown } from "lucide-react";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";

// How a chat thread scrolls (direct and group chats alike):
// - it opens at the newest message straight away, without scrolling down from the top first;
// - a new message, or someone typing, brings the thread down only if you were already at the bottom
//   (or you just sent it), so reading back through a conversation isn't yanked away;
// - while you're scrolled up, new messages are counted on a "New messages" button that takes you down.
const NEAR_END = 120;

export function useThreadScroll(count: number, signal: string, lastId: string, lastMine: boolean): {
  box: RefObject<HTMLDivElement | null>; onScroll: () => void; unseen: number; away: boolean; jump: () => void;
} {
  const box = useRef<HTMLDivElement>(null);
  const opened = useRef(false);
  const seenLast = useRef(lastId);
  // Kept twice: the state draws the button, the ref is what the scroll effect reads.
  const [atEnd, setAtEnd] = useState(true);
  const atEndRef = useRef(true);
  const [readCount, setReadCount] = useState(count);
  // Messages that arrive while you're at the bottom count as read, and so does everything once you send.
  if ((atEnd || lastMine) && readCount !== count) setReadCount(count);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const sent = lastMine && lastId !== seenLast.current; // a new message, and it's yours
    seenLast.current = lastId;
    if (!opened.current) { opened.current = true; el.scrollTop = el.scrollHeight; return; }
    if (atEndRef.current || sent) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [signal, lastId, lastMine]);

  // Hold the bottom while you're there and the thread changes size: on a phone the thread is still
  // hidden when it first opens (it has no height to scroll yet), the box you type in grows, a photo
  // loads. Scrolled up, nothing moves.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => { if (atEndRef.current) el.scrollTop = el.scrollHeight; });
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, []);

  const setEnd = (v: boolean) => { atEndRef.current = v; setAtEnd(v); };
  const onScroll = () => {
    const el = box.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_END;
    if (near !== atEndRef.current) setEnd(near);
  };
  const jump = () => {
    box.current?.scrollTo({ top: box.current.scrollHeight, behavior: "smooth" });
    setEnd(true);
  };
  return { box, onScroll, unseen: atEnd ? 0 : Math.max(0, count - readCount), away: !atEnd, jump };
}

/** The button at the foot of a scrolled-up thread: "2 new messages" or "Latest", and down you go. */
export function JumpToLatest({ unseen, away, onJump }: { unseen: number; away: boolean; onJump: () => void }) {
  if (!away) return null;
  return (
    <button type="button" onClick={onJump} data-jump-latest
      className="absolute bottom-3 left-1/2 z-20 inline-flex h-9 -translate-x-1/2 items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 text-xs font-medium text-text shadow-sm transition hover:bg-hover active:scale-95">
      <ArrowDown className="size-3.5" /> {unseen > 0 ? `${unseen} new message${unseen === 1 ? "" : "s"}` : "Latest"}
    </button>
  );
}

/** A message box that grows with what you type (up to its max height), and shrinks back once sent. */
export function useAutosize(ref: RefObject<HTMLTextAreaElement | null>, value: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [ref, value]);
}
