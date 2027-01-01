"use client";
import { ArrowUp, Loader2, Trash2 } from "lucide-react";
import { bubbleCls, dayPillCls, threadColCls } from "@/components/chat/bubble";
import { JumpToLatest, useAutosize, useThreadScroll } from "@/components/chat/thread-scroll";
import { copiesOf, stillSending } from "@/lib/chat-pending";
import { useEffect, useRef, useState, useTransition } from "react";
import { cn } from "@/lib/forge";
import { useTimeZone } from "../../events/local-time";
import { getBrowserClient } from "@/lib/supabase/client";
import { MessageBody } from "@/components/share/message-body";
import { acceptConversation, blockAndReport, declineConversation, deleteConversation, markConversationRead, sendMessage } from "@/lib/messages";
import { useRouter } from "next/navigation";
import { MessageTools, REPLY, ReactionChips, ReplyBar, ReplyQuote, UNSEND_MS, startReply, useReactions, type Reaction, type ReplyTarget } from "@/components/chat/message-tools";

export type Msg = { id: string; sender_id: string; body: string; created_at: string; reply_to?: string | null };

export function MarkRead({ cid }: { cid: string }) {
  useEffect(() => { void markConversationRead(cid); }, [cid]);
  return null;
}

// In the viewer's time zone, which the server doesn't know: the server and the hydration render both
// use UTC (useTimeZone), so their HTML matches, then React re-renders in local time.
const day = (ts: string, tz?: string) => new Date(ts).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: tz });
const time = (ts: string, tz?: string) => new Date(ts).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz });

// Messages you just sent show at once (pending) until the real row arrives; the composer and the
// thread talk through window events so the thread owns the one realtime channel per conversation.
const SENT = "forge-msg-sent";
const TYPING = "forge-typing";
const FAILED = "forge-msg-failed";
const GROUP_MS = 5 * 60_000;

export function ThreadScroll({ msgs, me, cid, otherName = "", reactions = [], extras = false, myName = "You" }: { msgs: Msg[]; me: string; cid: string; otherName?: string; reactions?: Reaction[]; extras?: boolean; myName?: string }) {
  const tz = useTimeZone();
  const rx = useReactions("dm", me, reactions);
  const [active, setActive] = useState<string | null>(null);
  // A clock for the 15-minute unsend window (ticks, so the button goes away on time).
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const [pending, setPending] = useState<(Msg & { base: number })[]>([]);
  const [typing, setTyping] = useState(false);
  // A message you sent shows at once, "Sending…", until the server's copy of it is in the list.
  const waiting = stillSending(pending, msgs, me);
  // Forget the ones that arrived, so unsending one later can't bring back its "Sending…" copy.
  if (waiting.length !== pending.length) setPending(waiting);
  const all = [...msgs, ...waiting].filter((m) => !rx.removed.has(m.id));
  // The latest messages, for counting copies when you send (read in the event handler, not in render).
  const latest = useRef({ msgs, pending });
  useEffect(() => { latest.current = { msgs, pending }; }, [msgs, pending]);
  const byId = new Map(all.map((m) => [m.id, m]));
  const nameOf = (m: Msg) => (m.sender_id === me ? myName : otherName || "Them");

  useEffect(() => {
    const onSent = (e: Event) => {
      const d = (e as CustomEvent<{ cid: string; body: string }>).detail;
      if (d.cid !== cid) return;
      const base = copiesOf(d.body, latest.current.msgs, stillSending(latest.current.pending, latest.current.msgs, me), me);
      setPending((p) => [...p, { id: `pending-${Date.now()}-${p.length}`, sender_id: me, body: d.body, created_at: new Date().toISOString(), base }]);
    };
    // A failed send takes back only that one message (its text goes back in the box).
    const onFailed = (e: Event) => { const d = (e as CustomEvent<{ cid: string; body: string }>).detail; if (d.cid === cid) setPending((p) => { const i = p.findLastIndex((m) => m.body === d.body); return i < 0 ? p : [...p.slice(0, i), ...p.slice(i + 1)]; }); };
    window.addEventListener(SENT, onSent);
    window.addEventListener(FAILED, onFailed);
    // "Typing…": a broadcast on this conversation's channel (nothing stored), cleared after 3.5s of quiet.
    const sb = getBrowserClient();
    const ch = sb.channel(`typing:${cid}`);
    let clear: ReturnType<typeof setTimeout> | undefined;
    ch.on("broadcast", { event: "typing" }, ({ payload }: { payload?: { uid?: string } }) => {
      if (payload?.uid === me) return;
      setTyping(true);
      clearTimeout(clear);
      clear = setTimeout(() => setTyping(false), 3500);
    });
    ch.subscribe();
    let last = 0;
    const onTyping = (e: Event) => {
      if ((e as CustomEvent<{ cid: string }>).detail.cid !== cid || Date.now() - last < 2000) return;
      last = Date.now();
      void ch.send({ type: "broadcast", event: "typing", payload: { uid: me } });
    };
    window.addEventListener(TYPING, onTyping);
    return () => { window.removeEventListener(SENT, onSent); window.removeEventListener(FAILED, onFailed); window.removeEventListener(TYPING, onTyping); clearTimeout(clear); sb.removeChannel(ch); };
  }, [cid, me]);
  // A new message from them ends their "typing…".
  const lastOther = msgs.findLast((m) => m.sender_id !== me)?.id;
  const [seenOther, setSeenOther] = useState(lastOther);
  if (lastOther !== seenOther) { setSeenOther(lastOther); setTyping(false); }

  const last = all[all.length - 1];
  const { box: scrollBox, onScroll, unseen, away, jump } = useThreadScroll(all.length, `${all.length}:${typing}`, last?.id ?? "", last?.sender_id === me);
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
    <div ref={scrollBox} onScroll={onScroll} data-thread-scroll className="min-h-0 flex-1 overflow-y-auto px-4 py-5" aria-live="polite">
    <div className={threadColCls}>
      {!all.length && (
        <div className="flex flex-col items-center py-12 text-center">
          <span className="nav-tile grid size-12 place-items-center rounded-2xl text-xl">👋</span>
          <p className="mt-3 text-sm text-muted">No messages yet. Say hello{otherName ? ` to ${otherName}` : ""}.</p>
        </div>
      )}
      <ol className="flex flex-col">
        {all.map((m, i) => {
          const mine = m.sender_id === me;
          const prev = all[i - 1];
          const next = all[i + 1];
          const d = day(m.created_at, tz);
          const showDay = !prev || d !== day(prev.created_at, tz);
          // Consecutive messages from the same person within a few minutes hug together.
          const joinsPrev = !showDay && prev && prev.sender_id === m.sender_id && Date.parse(m.created_at) - Date.parse(prev.created_at) < GROUP_MS;
          const joinsNext = next && next.sender_id === m.sender_id && day(next.created_at, tz) === d && Date.parse(next.created_at) - Date.parse(m.created_at) < GROUP_MS;
          const isPending = m.id.startsWith("pending-");
          const mineRx = rx.reactions.filter((x) => x.message_id === m.id);
          const quoted = m.reply_to ? byId.get(m.reply_to) : undefined;
          return (
            <li key={m.id} className={cn("flex flex-col", joinsPrev ? "mt-0.5" : "mt-3", mineRx.length && "mb-1")}>
              {showDay && <span className={cn("mb-3 self-center", dayPillCls)}>{d}</span>}
              {/* Room beside the bubble for its toolbar on a laptop (message-tools.tsx). */}
              <div className={cn("group/msg relative max-w-[78%] sm:max-w-[min(78%,calc(100%-15rem))]", mine ? "self-end" : "self-start")}>
              {extras && !isPending && (
                <MessageTools
                  mine={mine}
                  open={active === m.id}
                  canUnsend={mine && now - Date.parse(m.created_at) < UNSEND_MS}
                  onReact={(e) => { setActive(null); void rx.toggle(m.id, e); }}
                  onReply={() => { setActive(null); startReply(cid, { id: m.id, name: nameOf(m), body: m.body.slice(0, 140) }); }}
                  onUnsend={() => { setActive(null); void rx.unsend(m.id); }}
                />
              )}
              <div onClick={(e) => { if (extras && !(e.target as Element).closest("a,button")) setActive((a) => (a === m.id ? null : m.id)); }} className={bubbleCls({ mine, joinsPrev: !!joinsPrev, joinsNext: !!joinsNext, pending: isPending })}>
                {m.reply_to && <ReplyQuote target={quoted ? { id: quoted.id, name: nameOf(quoted), body: quoted.body } : null} mine={mine} />}
                <MessageBody body={m.body} mine={mine} />
              </div>
              <ReactionChips list={mineRx} me={me} mine={mine} onToggle={(e) => void rx.toggle(m.id, e)} />
              </div>
              {!joinsNext && <span className={cn("mt-1 px-2 text-[10px] text-faint", mine ? "self-end" : "self-start")}>{isPending ? "Sending…" : time(m.created_at, tz)}</span>}
            </li>
          );
        })}
      </ol>
      {rx.error && <p role="alert" className="mt-2 text-center text-xs text-danger" onClick={rx.clearError}>{rx.error}</p>}
      {typing && (
        <div className="mt-3 flex items-center gap-2 text-xs text-muted">
          <span className="inline-flex gap-1 rounded-lg border border-line bg-surface px-3 py-2.5" aria-hidden="true">{[0, 1, 2].map((k) => <span key={k} className="size-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${k * 120}ms` }} />)}</span>
          {otherName || "They"} is typing…
        </div>
      )}
    </div>
    </div>
    <JumpToLatest unseen={unseen} away={away} onJump={jump} />
    </div>
  );
}

export function Composer({ cid, placeholder }: { cid: string; placeholder: string }) {
  const [body, setBody] = useState("");
  const [reply, setReply] = useState<ReplyTarget | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent<{ scope: string; target: ReplyTarget }>).detail; if (d.scope === cid) { setReply(d.target); requestAnimationFrame(() => input.current?.focus()); } };
    window.addEventListener(REPLY, on);
    return () => window.removeEventListener(REPLY, on);
  }, [cid]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  useAutosize(input, body);
  const send = () => {
    const text = body.trim();
    if (!text) return;
    window.dispatchEvent(new CustomEvent(SENT, { detail: { cid, body: text } }));
    setBody("");
    const replyTo = reply?.id ?? null;
    setReply(null);
    start(async () => {
      setError("");
      // A dropped connection throws rather than returning; either way the draft comes back.
      const fail = (message: string) => { setError(message); setBody(text); window.dispatchEvent(new CustomEvent(FAILED, { detail: { cid, body: text } })); };
      try {
        const r = await sendMessage(cid, text, replyTo);
        if (!r.ok) fail(r.message);
      } catch {
        fail("Couldn't send. Check your connection and try again.");
      }
    });
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); send(); }} className="border-t border-line px-4 py-3">
      <div className={threadColCls}>
      {error && <p role="alert" className="mb-2 px-1 text-xs text-danger">{error}</p>}
      {reply && <ReplyBar target={reply} onCancel={() => setReply(null)} />}
      <div className="flex items-end gap-2 rounded-2xl border border-line bg-surface p-1.5 focus-within:border-line-strong">
        <label htmlFor="msg" className="sr-only">Message</label>
        <textarea
          ref={input}
          id="msg"
          value={body}
          onChange={(e) => { setBody(e.target.value); window.dispatchEvent(new CustomEvent(TYPING, { detail: { cid } })); }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
          rows={1}
          maxLength={2000}
          placeholder={placeholder}
          style={{ outline: "none" }}
          className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-3 py-2 text-[0.9375rem] text-text placeholder:text-faint"
        />
        <button type="submit" disabled={!body.trim()} aria-label="Send" className="bg-accent-grad text-on-accent grid size-10 shrink-0 place-items-center rounded-full transition active:scale-90 disabled:opacity-40">
          {pending ? <Loader2 className="size-4 animate-spin" /> : <ArrowUp className="size-4" />}
        </button>
      </div>
      </div>
    </form>
  );
}

export function RequestBar({ cid, firstName }: { cid: string; firstName: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const btn = "inline-flex h-9 items-center rounded-lg px-4 text-sm font-medium transition disabled:opacity-50";
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface-2 px-4 py-3">
      <p className="mr-auto text-sm text-text-2">{firstName || "This member"} isn&apos;t connected with you yet.</p>
      <button className={cn(btn, "bg-accent text-on-accent hover:opacity-90")} disabled={pending} onClick={() => start(async () => { const r = await acceptConversation(cid); if (!r.ok) setError(r.message); })}>Accept</button>
      <button className={cn(btn, "border border-line hover:bg-hover")} disabled={pending} onClick={() => start(async () => { await declineConversation(cid); })}>Decline</button>
      <button className={cn(btn, "text-danger hover:bg-hover")} disabled={pending} onClick={() => confirm("Block and report? They won't be able to message you, and we get a copy of these messages.") && start(async () => { const r = await blockAndReport(cid); if (r && !r.ok) setError(r.message); })}>Block &amp; report</button>
      {error && <p role="alert" className="w-full text-xs text-danger">{error}</p>}
    </div>
  );
}

// Delete this chat for yourself (supabase/chat-delete.sql). The other person keeps their copy.
export function DeleteChat({ cid, name }: { cid: string; name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} aria-label="Delete chat" title="Delete chat"
      onClick={() => { if (!confirm(`Delete your chat with ${name}? It's removed from your Chats. ${name} keeps their copy.`)) return; start(async () => { const r = await deleteConversation(cid); if (r.ok) router.push("/messages"); else alert(r.message); }); }}
      className="ml-auto grid size-8 shrink-0 place-items-center rounded-md text-faint transition hover:bg-hover hover:text-danger disabled:opacity-50 sm:ml-0">
      {pending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
    </button>
  );
}
