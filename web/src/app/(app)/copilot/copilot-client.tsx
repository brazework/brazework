"use client";
import type { Preset } from "@/lib/copilot-presets";
import { ArrowDown, ArrowRight, BadgeCheck, CalendarCheck, Check, CircleSlash, Compass, Copy, CornerDownRight, FileText, Hourglass, Loader2, Megaphone, PanelLeft, PanelRight, Pencil, Plus, RotateCcw, ScrollText, Search, ShieldCheck, ThumbsDown, ThumbsUp, TriangleAlert, Users, Waypoints, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCopilot } from "@/components/copilot/use-copilot";
import { useProofUpload } from "@/components/projects/use-proof-upload";
import { usedMedia, wireMedia } from "@/lib/proof-media";
import { cn } from "@/lib/forge";
import { Gem } from "@/components/app/gem";
import { TOOL_LABEL } from "@/lib/copilot-agent";
import { WorkTrail } from "@/components/copilot/work-trail";
import { TorchJobs } from "@/components/copilot/jobs";
import { jobCard, jobFor, jobTrail } from "@/lib/torch-jobs";
import { endsAsking, workCard, workTrail } from "@/lib/work-trail";
import { EmberReply, Thinking } from "@/components/copilot/reply";
import { useStickToBottom } from "@/components/copilot/stick-to-bottom";
import { Ember } from "@/components/ember/ember";
import { EmberComposer, type ComposerAction } from "@/components/copilot/composer";
import { LinkCards } from "@/components/copilot/link-cards";
import { forgeLinks, splitNext } from "@/lib/copilot-text";
import { emberActions, emberGreeting, type EmberAction } from "@/lib/ember-actions";
import type { NextStep } from "@/lib/ember-record";
import { CARD_LABEL, HISTORY_TURNS, MAX_TURN, type CardOutcome, type ThreadTurn } from "@/lib/ember-thread";
import { carryOnSteps, followsAfter, pickedFrom } from "@/lib/ember-bar";
import { ChoiceButtons } from "@/components/copilot/choices";
import { deleteAllChats, deleteChat, loadChat, rateAnswer, renameChat, saveChat, type ChatSummary, type SavedMsg } from "@/lib/copilot-chats";
import { GithubMark } from "@/components/brand-logos";
import { ChatRail } from "@/components/copilot/chat-rail";
import { Overview, Standing, type Workspace } from "@/components/copilot/overview";
import { canRedo, cardsFor, chatOverview, chatTitle, takeChat, type Done, type TorchMsg } from "@/lib/torch-chat";

export type { Workspace };

type Msg = TorchMsg;
// The chat so far as Torch gets it: the words of each turn, and what became of each answer's cards.
// The last HISTORY_TURNS messages (BRA-66: 20, was 10), so a longer chat keeps its thread.
const toHistory = (msgs: Msg[], done: Done): ThreadTurn[] => msgs.slice(-HISTORY_TURNS).map((m) => {
  const cards = m.role === "assistant" ? cardsFor(m, done) : [];
  return { role: m.role, content: m.content.slice(0, MAX_TURN), ...(cards.length ? { cards } : {}), ...(m.choice ? { choice: m.choice } : {}), ...(m.follow ? { follow: true } : {}) };
});
// Answers Torch offered that are still waiting: on the newest message, and none tapped yet.
const openChoice = (m: Msg | undefined) => (m?.role === "assistant" && m.choice && !m.choice.picked ? m.choice : null);

// What a card Torch prepared is called once the chat is saved (saved chats keep a label, never a
// live card that could be confirmed twice).
// (CARD_LABEL lives in lib/ember-thread.ts, shared with the note Torch reads.)
const toSaved = (done: Done) => (m: Msg): SavedMsg => ({ role: m.role, content: m.content, tools: m.tools, cards: [...(m.cards ?? []), ...(m.proposals ?? []).map((p) => CARD_LABEL[p.kind])], outcomes: cardsFor(m, done), ...(m.choice ? { choice: m.choice } : {}), ...(m.follow ? { follow: true } : {}), ...(m.next?.length ? { next: m.next } : {}) });

function TorchBand({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="px-6 pt-7 pb-9 sm:px-10 sm:pt-9 sm:pb-11">
      <div className="relative flex items-center gap-3"><Ember size={36} mood="sleepy" label="Torch, your agent" /><p className="text-[13px] font-medium text-muted">Torch</p></div>
      <h1 className="relative mt-5 max-w-3xl text-[2rem] leading-[1.06] font-semibold tracking-[-0.03em] text-balance text-text sm:mt-6 sm:text-[2.875rem]">{title}</h1>
      <p className="relative mt-3 max-w-xl text-[14.5px] leading-relaxed text-muted">{sub}</p>
    </div>
  );
}

// The pane Torch lives in: one rounded card.
// overflow-clip, not overflow-hidden, so the history, the context and the composer can still stick.
const PANE = "home-hero relative overflow-clip rounded-3xl border border-line bg-surface";

const CAPS = [
  { icon: Compass, title: "Find and join", body: "Finds the clubs, events and people that fit you, then joins, RSVPs, follows or messages for you once you tap OK." },
  { icon: GithubMark, title: "Build your record", body: "Imports your GitHub projects, writes them up from the README, and asks your club to verify milestones." },
  { icon: Megaphone, title: "Run your club", body: "Weekly reports, the verification queue, events and club updates, posted to your club on Brazework." },
];

// Shown until Copilot is switched on (an API key plus supabase/copilot.sql). Shortcuts still work.
// `drafts`: what your AI tools drafted, waiting for your OK (BRA-22), under the shortcuts.
export function CopilotSoon({ drafts = null }: { drafts?: React.ReactNode }) {
  return (
    <section aria-label="Torch" className={cn(PANE, "mx-auto max-w-5xl")}>
      <TorchBand title="Torch is almost here" sub="Your AI agent on Brazework. It looks things up, then gets things done with your OK." />
      <div className="px-6 pt-8 pb-10 sm:px-10">
        <div className="mx-auto max-w-2xl">
          <h2 id="torch-will-do" className="text-[13px] text-muted">What Torch will do</h2>
          <ul aria-labelledby="torch-will-do" className="mt-3 divide-y divide-line border-y border-line">
            {CAPS.map((c) => (
              <li key={c.title} className="flex gap-4 py-4">
                <Gem size="sm"><c.icon /></Gem>
                <span className="min-w-0"><span className="block text-[15px] font-medium">{c.title}</span><span className="mt-0.5 block text-[13.5px] leading-relaxed text-muted">{c.body}</span></span>
              </li>
            ))}
          </ul>
          <h2 className="mt-10 text-[13px] text-muted">Meanwhile</h2>
          <ul aria-label="Meanwhile" className="mt-3 divide-y divide-line border-y border-line">
            {[[BadgeCheck, "Your record", "What you've done, and who signed it", "/profile"], [FileText, "Log work on a project", "Then ask someone who saw it to sign it", "/projects"], [Users, "Find clubs", "Clubs at your school and in your field", "/communities?tab=discover"], [Search, "Search Brazework", "People, projects, clubs and events", "/search"]].map(([Icon, label, hint, href]) => {
              const I = Icon as typeof Search;
              return (
                <li key={label as string}>
                  <Link href={href as string} className="group flex items-center gap-4 py-3.5 transition">
                    <Gem size="sm"><I /></Gem>
                    <span className="min-w-0 flex-1"><span className="block text-[15px] font-medium group-hover:underline group-hover:underline-offset-4">{label as string}</span><span className="block text-[13px] text-muted">{hint as string}</span></span>
                    <ArrowRight className="size-4 text-faint transition group-hover:translate-x-0.5 group-hover:text-text" />
                  </Link>
                </li>
              );
            })}
          </ul>
          {drafts}
        </div>
      </div>
    </section>
  );
}

// Rich moved next to EmberReply (components/copilot/reply.tsx); kept here for its importers.
export { Rich } from "@/components/copilot/reply";

// Which lookups Copilot ran for an answer: a live chip while it works, then "Checked: …".
export function Lookups({ tools, live }: { tools?: string[]; live: boolean }) {
  if (!tools?.length) return null;
  const last = tools[tools.length - 1];
  const lookups = tools.filter((t) => !t.startsWith("propose_"));
  return (
    <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs whitespace-normal">
      {live ? (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-muted">
          <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          {TOOL_LABEL[last]?.doing ?? "Looking things up"}…
        </span>
      ) : (
        // Drafts show as cards, so "Checked" lists only what Copilot looked up.
        lookups.length > 0 && <span className="text-faint">Checked: {[...new Set(lookups.map((t) => TOOL_LABEL[t]?.done ?? t))].join(" · ")}</span>
      )}
    </div>
  );
}


// What a new chat opens with: up to three steps from the member's own record (lib/ember-record.ts).
// They come from the database, not the model. One tap asks Torch, or opens the page that does it.
function NextSteps({ steps, busy, onAsk }: { steps: NextStep[]; busy: boolean; onAsk: (s: Extract<NextStep, { text: string }>) => void }) {
  const row = "group flex w-full items-center gap-4 py-3.5 text-left transition disabled:opacity-50";
  return (
    <section aria-labelledby="ember-next" className="mt-10">
      <h2 id="ember-next" className="text-[13px] text-muted">Next on your record</h2>
      <ol className="mt-3 divide-y divide-line border-y border-line">
        {steps.map((s, i) => {
          const body = (
            <>
              <span aria-hidden="true" className="w-5 shrink-0 text-[1.375rem] leading-none font-[300] text-faint tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-medium text-pretty text-text group-hover:underline group-hover:underline-offset-4">{s.label}</span>
                <span className="mt-0.5 block text-[13px] text-pretty text-muted">{s.hint}</span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-text" aria-hidden="true" />
            </>
          );
          return <li key={s.id}>{"href" in s ? <Link href={s.href} className={row}>{body}</Link> : <button type="button" disabled={busy} onClick={() => onAsk(s)} className={row}>{body}</button>}</li>;
        })}
      </ol>
    </section>
  );
}

// The chat: a rail of your saved chats (when supabase/copilot-chats.sql has run), the conversation
// with real Brazework cards under each answer, tap-to-ask follow-ups, and the confirm cards.
const ACTION_ICON: Record<EmberAction["id"], ComposerAction["icon"]> = { log: BadgeCheck, post: FileText, github: GithubMark, sign: ShieldCheck, review: ScrollText, story: Waypoints, event: CalendarCheck, people: Users };

export function CopilotChat({ first, field, student = true, initial = "", initialPreset = null, chats = [], chat = null, saving = false, drafts = null, steps = [], workspace = null }: { workspace?: Workspace | null; steps?: NextStep[]; first: string; field: string; student?: boolean; initial?: string; initialPreset?: Preset | null; chats?: ChatSummary[]; chat?: { id: string; title: string; messages: SavedMsg[] } | null; saving?: boolean; drafts?: React.ReactNode }) {
  const { run, stop, busy, error, remaining } = useCopilot();
  // Photos and videos go with every message until a card that carries them is confirmed.
  const up = useProofUpload();
  const [msgs, setMsgs] = useState<Msg[]>(chat?.messages ?? []);
  const [chatId, setChatId] = useState<string | null>(chat?.id ?? null);
  const [list, setList] = useState<ChatSummary[]>(chats);
  const [opening, setOpening] = useState<string | null>(null);
  // Your chats: a column on a wide screen (which can be put away), a drawer on a smaller one.
  const [showHistory, setShowHistory] = useState(false);
  const [historyCollapsed, setHistoryCollapsed] = useState(false);
  const [overview, setOverview] = useState(false);
  // The last question, being reworded in place.
  const [editing, setEditing] = useState<string | null>(null);
  const [dropping, setDropping] = useState(false);
  const [input, setInput] = useState("");
  // What happened to each card (confirmed, dismissed, refused), so Torch knows on its next turn and a
  // saved chat remembers. Kept apart from `msgs`: a card can be confirmed while a new answer streams.
  const [done, setDone] = useState<Done>({});
  const doneNow = useRef(done);
  useEffect(() => { doneNow.current = done; }, [done]);
  // Torch carries on after a yes (the spec's part 3): a card confirmed with a next step sets a follow turn
  // going, which an effect below sends with this render's state. Free, up to 3 after each ask.
  // Each confirmed card with a next step, numbered so the effect carries on once per card.
  const [pendingFollow, setPendingFollow] = useState<{ id: string; n: number } | null>(null);
  const followed = useRef(0);
  // Free follow-ups left, as this page guesses it for its labels (the database decides).
  const [follows, setFollows] = useState(0);
  // No free follow-up was left: the card's next step, offered for a credit instead.
  const [carryPaid, setCarryPaid] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const onOutcome = (id: string, o: CardOutcome, settled: boolean) => {
    doneNow.current = { ...doneNow.current, [id]: o };
    setDone((d) => ({ ...d, [id]: o }));
    if (settled && usedMedia(o)) up.clear();
    if (settled && o.state === "confirmed" && o.then) setPendingFollow((p) => ({ id, n: (p?.n ?? 0) + 1 }));
  };
  // Follows the answer down as it grows, only while you're at the bottom: scroll up to read and it
  // stays put (redesign 2026-11; it used to start a smooth scroll on every streamed chunk).
  const thread = useRef<HTMLDivElement>(null);
  const follow = useStickToBottom(thread, msgs.length > 0);

  // An empty record gets starters that build one (BRA-65); without the workspace numbers, assume work.
  const hasWork = !workspace || workspace.projects.length > 0 || workspace.signed + workspace.waiting > 0;
  const actions: ComposerAction[] = emberActions({ field, student, hasWork }).filter((a) => !hasWork || (a.id !== "sign" && a.id !== "review")).map((a) => ({ ...a, icon: ACTION_ICON[a.id] }));

  // `tapped`: one of the answers Torch offered, so the message that offered them records which.
  // `carry`: a free follow turn: after a confirmed card (no words) or a tapped answer.
  // `base`: the conversation it goes under, when it replaces the last question (edit, or try again).
  const send = async (text: string, preset?: Preset, tapped?: string, carry = false, base: Msg[] = msgs) => {
    const q = text.trim();
    if ((!q && !carry) || busy || opening) return;
    const was = msgs;
    const before = base.map((m, i) => (i === base.length - 1 && m.choice ? { ...m, choice: pickedFrom(m.choice, tapped) } : m));
    const asked: Msg = { role: "user", content: q, ...(carry ? { follow: true } : {}) };
    let last: Msg = { role: "assistant", content: "" };
    setMsgs([...before, asked, last]);
    if (base === msgs) setInput("");
    setEditing(null);
    setCarryPaid([]);
    setNotice("");
    follow();
    let refused = false;
    const sentFiles = up.media.length;
    const out = await run({ task: "ask", input: q, preset, history: toHistory(before, doneNow.current), choices: true, ...wireMedia(up.media), ...(carry ? { follow: true } : {}) }, (full, tools, proposals, segments, choice, reads) => {
      const { text: body, next } = splitNext(full);
      last = { role: "assistant", content: body, tools, proposals, segments, reads, files: sentFiles, next, ...(choice ? { choice: { options: choice.options } } : {}) };
      setMsgs([...before, asked, last]);
    }, { onRefused: () => { refused = true; } });
    if (refused) {
      // No free follow-up left: back as it was, and the next step is offered for a credit.
      setMsgs(was);
      setFollows(0);
      const lastAnswer = was.at(-1);
      if (!q && lastAnswer) setCarryPaid(carryOnSteps(cardsFor(lastAnswer, doneNow.current)));
      else setNotice("Torch's free follow-ups for that question are used up, so answering now takes a credit.");
      return;
    }
    if (out === null && !last.content) { setMsgs(base === was ? before : was); return; }
    setFollows((f) => followsAfter(f, carry, false));
    if (!saving || !last.content) return;
    // Keep the chat (only you can see it). The URL follows, so a refresh brings it back.
    const r = await saveChat(chatId, [...before, asked, last].map(toSaved(doneNow.current))).catch(() => null);
    if (!r?.id) return;
    const id = r.id;
    if (id !== chatId) { setChatId(id); window.history.replaceState(null, "", `/copilot?chat=${id}`); }
    // Its first question was reworded: the chat takes the new one's name, unless you gave it your own.
    const renamed = !base.length && was.length > 0 && r.title === chatTitle(was[0].content) ? chatTitle(q) : r.title;
    if (renamed !== r.title) void renameChat(id, renamed).catch(() => null);
    setList((l) => [{ id, title: renamed, updated_at: new Date().toISOString() }, ...l.filter((c) => c.id !== id)]);
  };
  // A card was confirmed with a next step: carry on, if it's in the newest answer and nothing is running.
  // Otherwise its outcome simply rides along with the member's next question.
  useEffect(() => {
    if (!pendingFollow || pendingFollow.n === followed.current) return;
    const { id, n } = pendingFollow;
    const last = msgs.at(-1);
    if (busy || opening || last?.role !== "assistant" || !last.proposals?.some((p) => p.id === id)) return;
    // Marked when it's sent, not when it's scheduled (as with ?q= below): in development React runs an
    // effect, cleans it up and runs it again.
    const t = setTimeout(() => { followed.current = n; void send("", undefined, undefined, true); }, 0);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFollow]);
  // A card answered after the chat was saved: save again, so opening the chat later still knows.
  // (While an answer is streaming, the save at its end carries it.)
  useEffect(() => {
    if (!saving || !chatId || busy || !Object.keys(done).length) return;
    void saveChat(chatId, msgs.map(toSaved(done))).catch(() => null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);
  // Arrived from search with a question (/copilot?q=…): ask it once.
  const askedInitial = useRef(false);
  useEffect(() => {
    if (!initial || askedInitial.current) return;
    // Marked as asked when it is sent, not when it's scheduled: in development React runs an effect,
    // cleans it up and runs it again, and marking it early left the second run with nothing to send.
    const t = setTimeout(() => { askedInitial.current = true; void send(initial, initialPreset ?? undefined); }, 0);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  // Came from the box on another page ("Open in Torch"): the same conversation carries on here.
  useEffect(() => {
    const t = setTimeout(() => {
      const h = takeChat();
      if (!h) return;
      setMsgs(h.msgs);
      setDone(h.done);
      setChatId(h.chatId);
      if (h.chatId || !saving) return;
      void saveChat(null, h.msgs.map(toSaved(h.done))).then((r) => {
        if (!r.id) return;
        const id = r.id;
        setChatId(id);
        setList((l) => [{ id, title: r.title, updated_at: new Date().toISOString() }, ...l.filter((c) => c.id !== id)]);
        window.history.replaceState(null, "", `/copilot?chat=${id}`);
      }).catch(() => null);
    }, 0);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const newChat = () => { stop(); up.clear(); setEditing(null); setDone({}); setCarryPaid([]); setNotice(""); setMsgs([]); setInput(""); setChatId(null); setShowHistory(false); window.history.replaceState(null, "", "/copilot"); };
  const open = async (id: string) => {
    if (id === chatId) { setShowHistory(false); return; }
    stop();
    setOpening(id);
    const c = await loadChat(id).catch(() => null);
    setOpening(null);
    setShowHistory(false);
    if (!c) { setList((l) => l.filter((x) => x.id !== id)); return; }
    setEditing(null);
    setDone({});
    setCarryPaid([]);
    setNotice("");
    setMsgs(c.messages);
    setChatId(c.id);
    window.history.replaceState(null, "", `/copilot?chat=${c.id}`);
  };
  const remove = async (id: string) => {
    setList((l) => l.filter((c) => c.id !== id));
    if (id === chatId) newChat();
    await deleteChat(id);
  };
  const rename = async (id: string, name: string) => {
    const was = list;
    setList((l) => l.map((c) => (c.id === id ? { ...c, title: name } : c)));
    if (!(await renameChat(id, name).catch(() => ({ ok: false }))).ok) setList(was);
  };
  // ⌘⇧O (Ctrl+Shift+O): a new chat, as in the chat apps people already use.
  const fresh = useRef(newChat);
  useEffect(() => { fresh.current = newChat; });
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "o") { e.preventDefault(); fresh.current(); document.getElementById("copilot-input")?.focus(); }
      if (e.key === "Escape") { setShowHistory(false); if (innerWidth < 1280) setOverview(false); }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  const removeAll = async () => {
    if (!confirm("Delete all your Torch chats? This can't be undone.")) return;
    const r = await deleteAllChats();
    if (r.ok) { setList([]); newChat(); }
  };
  const empty = !msgs.length;
  const lastAnswer = msgs.at(-1);

  const redo = !busy && !opening && canRedo(msgs, done);
  const title = list.find((c) => c.id === chatId)?.title;
  const made = chatOverview(msgs, done).cards.length;

  // The box: the page's main thing on a new chat, docked at the foot of the page in a conversation.
  const composer = <EmberComposer value={input} onChange={setInput} onSend={(t) => void send(t)} onStop={stop} busy={busy} hero={empty} actions={empty ? actions : []} remaining={remaining} up={up} />;
  const rail = saving && (
    <ChatRail list={list} current={chatId} opening={opening} onOpen={(id) => void open(id)} onNew={newChat} onRename={(id, t) => void rename(id, t)} onDelete={(id) => void remove(id)} onDeleteAll={() => void removeAll()} />
  );
  const tool = "inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-2.5 text-[13.5px] text-text-2 transition hover:bg-hover hover:text-text [&_svg]:size-[17px]";
  // On the forge the same buttons are light.
  const lit = empty && "text-muted hover:bg-hover hover:text-text";
  const withRail = saving && !historyCollapsed;
  return (
    // Torch's room: no card around it. Your chats down the left, the conversation down the middle, and an
    // overview you can open on the right. A new chat opens on the forge, with the box sitting on its edge.
    <section aria-label="Torch" className={cn("torch-room relative xl:grid", withRail && overview ? "xl:grid-cols-[16rem_minmax(0,1fr)_18rem]" : withRail ? "xl:grid-cols-[16rem_minmax(0,1fr)]" : overview ? "xl:grid-cols-[minmax(0,1fr)_18rem]" : "")}
      onDragOver={(e) => { if (!e.dataTransfer.types.includes("Files")) return; e.preventDefault(); setDropping(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false); }}
      onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); setDropping(false); void up.add(e.dataTransfer.files); }}>
      {withRail && (
        <aside id="ember-desktop-history" aria-label="Your chats with Torch" className="hidden min-w-0 border-r border-line xl:block">
          <div className="sticky top-0 h-dvh px-3 pt-3 pb-4">{rail}</div>
        </aside>
      )}
      {saving && showHistory && (
        <div className="fixed inset-0 z-50 xl:hidden">
          <button type="button" aria-label="Close your chats" onClick={() => setShowHistory(false)} className="absolute inset-0 bg-black/40" />
          <aside id="ember-mobile-history" aria-label="Your chats with Torch" className="absolute inset-y-0 left-0 w-[min(20rem,85vw)] border-r border-line bg-surface px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)] shadow-[var(--shadow-float)]">{rail}</aside>
        </div>
      )}
      <div className="flex min-h-[calc(100dvh-var(--m-top)-var(--m-bottom))] min-w-0 flex-col md:min-h-dvh">
        {/* What you do with this chat. On a new one it's only the way to your older chats. */}
        <header className={cn("z-20 flex h-14 items-center gap-1 px-3", empty ? "relative" : "sticky top-[var(--m-top)] bg-bg/85 backdrop-blur md:top-0")}>
          {saving && <button type="button" onClick={() => setShowHistory(true)} aria-expanded={showHistory} aria-controls={showHistory ? "ember-mobile-history" : undefined} className={cn(tool, lit, "xl:hidden")}><PanelLeft aria-hidden="true" /> Chats</button>}
          {saving && <button type="button" aria-expanded={!historyCollapsed} aria-controls={withRail ? "ember-desktop-history" : undefined} aria-label={historyCollapsed ? "Show your chats" : "Hide your chats"} title={historyCollapsed ? "Show your chats" : "Hide your chats"} onClick={() => setHistoryCollapsed((c) => !c)} className={cn(tool, lit, "hidden xl:inline-flex")}><PanelLeft aria-hidden="true" /></button>}
          {!empty && <h1 className="min-w-0 truncate px-1 text-[14.5px] font-medium">{title ?? msgs[0]?.content ?? "New chat"}</h1>}
          <span className="flex-1" />
          {!empty && <button type="button" onClick={newChat} className={cn(tool, "xl:hidden")}><Plus aria-hidden="true" /><span className="max-sm:sr-only">New chat</span></button>}
          {!empty && <button type="button" onClick={() => setOverview((v) => !v)} aria-expanded={overview} aria-controls={overview ? "torch-overview" : undefined} className={cn(tool, overview && "bg-hover text-text")}><PanelRight aria-hidden="true" /> Overview{made > 0 && <span className="tabular-nums text-muted">{made}</span>}</button>}
        </header>
        {empty ? (
          <div className="flex-1 pb-12">
            <div className="-mt-14 px-5 pt-24 pb-32 text-center sm:pt-28 sm:pb-36">
              <Ember size={104} mood={busy ? "thinking" : "idle"} label="Torch, your agent" className="relative" />
              <h1 className="relative mx-auto mt-5 max-w-2xl text-[2rem] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-text sm:text-[2.75rem]">{emberGreeting(first)}</h1>
            </div>
            <div className="relative z-10 mx-auto -mt-20 w-full max-w-[44rem] px-4 sm:-mt-24 sm:px-6">
              {composer}
              {hasWork && <TorchJobs busy={busy} onJob={(j) => { if (j.finish) { setInput(j.ask); document.getElementById("copilot-input")?.focus(); } else void send(j.ask); }} />}
              {steps.length > 0 && <NextSteps steps={steps} busy={busy} onAsk={(s) => {
                // A step that starts a sentence waits in the box for the member to finish it.
                if (s.finish) { setInput(s.text); document.getElementById("copilot-input")?.focus(); } else void send(s.text);
              }} />}
              {workspace && hasWork && <section aria-label="Your record" className="mt-10"><Standing w={workspace} /></section>}
              {drafts}
            </div>
          </div>
        ) : (
        <div className="mx-auto flex w-full max-w-[46rem] min-w-0 flex-1 flex-col px-4 pt-4 sm:px-6">
            <div ref={thread} className="flex flex-1 flex-col gap-8">
              {msgs.map((m, i) => {
                const live = busy && i === msgs.length - 1;
                const question = msgs[i - 1]?.role === "user" ? msgs[i - 1].content : "";
                const card = workCard(m.proposals ?? []);
                const job = m.role === "assistant" ? jobFor(question) : null;
                const ends = job && jobCard(job, m.proposals ?? []);
                const trail = job ? jobTrail(job, { live, tools: m.tools ?? [], proposals: m.proposals ?? [], outcome: ends ? done[ends.id] : undefined, text: m.content }) : m.role === "assistant" && m.reads ? workTrail({ q: question, live, files: m.files, reads: m.reads, tools: m.tools ?? [], proposals: m.proposals ?? [], outcome: card && done[card.id], asked: m.choice ? !m.choice.picked : endsAsking(m.content) }) : null;
                return (
                  <div key={`${chatId ?? "new"}-${i}`} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                    {m.role === "user" && m.follow && !m.content ? (
                      <p className="w-full pl-9 text-[13px] text-muted">Confirmed. Carrying on…</p>
                    ) : m.role === "user" ? (
                      // Your turn: a quiet bubble on the right. The last one can be reworded.
                      editing !== null && i === msgs.length - 2 ? (
                        <EditAsk value={editing} onChange={setEditing} onCancel={() => setEditing(null)} onAsk={() => void send(editing, undefined, undefined, false, msgs.slice(0, -2))} />
                      ) : (
                        <div className="group relative flex max-w-[85%] flex-col items-end max-xl:mb-2">
                          <p className="rounded-2xl rounded-br-md bg-surface-2 px-4 py-2.5 text-[15px] leading-relaxed wrap-anywhere whitespace-pre-wrap text-text">{m.content}</p>
                          {redo && i === msgs.length - 2 && <button type="button" onClick={() => setEditing(m.content)} className={cn(QUIET, "absolute top-full right-0 mt-0.5 transition-opacity xl:opacity-0 xl:group-hover:opacity-100 xl:focus-visible:opacity-100")}><Pencil className="size-3.5" aria-hidden="true" /> Edit</button>}
                        </div>
                      )
                    ) : (
                      // Torch's turn: no box around the words, so it reads like a page; the cards it
                      // prepares are the raised things you act on.
                      <article aria-label="Torch's answer" className="w-full min-w-0">
                        <Ember size={24} mood={live ? "thinking" : "idle"} className="float-left mt-0.5" />
                        <div className="pl-[2.125rem] text-[15.5px] leading-[1.7] whitespace-pre-wrap text-text-2">
                          {trail ? <WorkTrail trail={trail} live={live} /> : <Lookups tools={m.tools} live={live} />}
                          {m.content || m.proposals?.length
                            ? <EmberReply text={m.content} proposals={m.proposals} segments={m.segments} live={live} cardProps={{ onOutcome }} />
                            : live && !m.tools?.length ? <Thinking /> : null}
                          {!live && m.content && <LinkCards paths={forgeLinks(m.content)} />}
                          {m.cards?.length ? <SavedCards outcomes={m.outcomes} labels={m.cards} /> : null}
                        </div>
                        {m.content && !live && (
                          <div className="relative mt-2 ml-[1.625rem] flex items-center gap-0.5">
                            <CopyButton text={m.content} />
                            {redo && i === msgs.length - 1 && <button type="button" onClick={() => void send(question, undefined, undefined, false, msgs.slice(0, -2))} title="Asks the same thing again. Uses 1 of today's asks." className={QUIET}><RotateCcw className="size-3.5" aria-hidden="true" /> Try again</button>}
                            {saving && <Rate question={question} answer={m.content} tools={m.tools ?? []} />}
                          </div>
                        )}
                      </article>
                    )}
                  </div>
                );
              })}
              {/* Torch is waiting on an answer: the ones it offered, as buttons. */}
              {!busy && openChoice(lastAnswer) ? (
                <div className="-mt-4 pl-[2.125rem]"><ChoiceButtons options={openChoice(lastAnswer)!.options} onPick={(o) => void send(o, undefined, o, follows > 0)} typeHint="type your own answer below" /></div>
              ) : null}
              {/* No free follow-up was left after a confirmed card: carry on for a credit. */}
              {!busy && carryPaid.length > 0 ? (
                <div className="-mt-4 pl-[2.125rem]">
                  <button type="button" onClick={() => void send(`Carry on: ${carryPaid.join("; then ")}`)} className="min-h-10 rounded-full border border-line-strong bg-surface px-4 py-2 text-left text-sm font-medium text-text transition hover:bg-hover active:scale-[0.98]">
                    Carry on: {carryPaid.join("; then ")}
                  </button>
                </div>
              ) : null}
              {notice && <p className="-mt-4 pl-[2.125rem] text-[13px] text-muted">{notice}</p>}
              {/* Next steps Torch suggests, one tap to ask; not while it's waiting on an answer. */}
              {!busy && !openChoice(lastAnswer) && lastAnswer?.role === "assistant" && lastAnswer.next?.length ? (
                <section aria-label="Suggested next" className="-mt-3 pl-[2.125rem]">
                  <h2 className="text-[12px] font-medium text-muted">Suggested next</h2>
                  <ul className="mt-1">
                    {lastAnswer.next.map((n) => (
                      <li key={n}>
                        <button type="button" onClick={() => void send(n)} className="group flex w-full items-center gap-3 py-2.5 text-left text-[14px] text-text-2 transition hover:text-text">
                          <CornerDownRight className="size-4 shrink-0 text-faint" aria-hidden="true" />
                          <span className="min-w-0 flex-1">{n}</span>
                          <ArrowRight className="size-3.5 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-text" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
            {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
          <div className="sticky bottom-[var(--m-bottom)] z-10 mt-8 bg-[linear-gradient(to_top,var(--bg)_82%,transparent)] pt-4 pb-3 md:bottom-0">
            <JumpToLatest />
            {composer}
          </div>
        </div>
        )}
        {empty && error && <p role="alert" className="mx-auto max-w-[44rem] px-6 pb-6 text-sm text-danger">{error}</p>}
      </div>
      {overview && !empty && <button type="button" aria-label="Close overview" tabIndex={-1} onClick={() => setOverview(false)} className="fixed inset-0 z-50 bg-black/40 xl:hidden" />}
      {overview && !empty && (
        <aside id="torch-overview" aria-label="Overview" className="fixed inset-y-0 right-0 z-50 w-[min(20rem,88vw)] overflow-y-auto border-l border-line bg-surface px-5 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)] shadow-[var(--shadow-float)] xl:static xl:py-4 xl:z-auto xl:w-auto xl:overflow-visible xl:bg-transparent xl:shadow-none">
          <div className="xl:sticky xl:top-4">
            <div className="mb-4 flex items-center justify-between"><p className="text-[15px] font-medium">Overview</p><button type="button" onClick={() => setOverview(false)} aria-label="Close overview" className="grid size-8 place-items-center rounded-lg text-muted transition hover:bg-hover hover:text-text"><X className="size-4" /></button></div>
            <Overview w={workspace} msgs={msgs} done={done} />
          </div>
        </aside>
      )}
      {dropping && <div aria-hidden="true" className="pointer-events-none fixed inset-3 z-50 grid place-items-center rounded-3xl border-2 border-dashed border-brand bg-surface/95 text-[17px] font-medium">Drop a photo or video of the work</div>}
    </section>
  );
}

// Scrolled up to re-read: one tap back to the newest words.
function JumpToLatest() {
  const [away, setAway] = useState(false);
  useEffect(() => {
    const on = () => setAway(document.documentElement.scrollHeight - innerHeight - scrollY > 320);
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  if (!away) return null;
  return <button type="button" aria-label="Jump to the latest" title="Jump to the latest" onClick={() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" })} className="absolute -top-7 left-1/2 grid size-9 -translate-x-1/2 place-items-center rounded-full border border-line bg-surface text-text-2 shadow-[var(--shadow-float)] transition hover:text-text"><ArrowDown className="size-4" /></button>;
}

// The last question, reworded where it stands. Asking again replaces the answer under it.
function EditAsk({ value, onChange, onCancel, onAsk }: { value: string; onChange: (v: string) => void; onCancel: () => void; onAsk: () => void }) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); onAsk(); }} className="panel-raised w-full rounded-2xl p-3">
      <textarea autoFocus aria-label="Your question" value={value} maxLength={4000} rows={Math.min(8, 2 + Math.floor(value.length / 70))} onChange={(e) => onChange(e.target.value)} style={{ outline: "none" }}
        onKeyDown={(e) => { if (e.key === "Escape") onCancel(); if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); onAsk(); } }} className="block w-full resize-none bg-transparent px-1.5 py-1 text-[15px] leading-relaxed" />
      <div className="mt-2 flex items-center justify-end gap-2 text-[13.5px]">
        <span className="mr-auto px-1.5 text-[12.5px] text-muted">Replaces the answer below. Uses 1 of today&apos;s asks.</span>
        <button type="button" onClick={onCancel} className="h-9 rounded-lg px-3 text-text-2 hover:bg-hover">Cancel</button>
        <button type="submit" disabled={!value.trim()} className="btn-ink h-9 rounded-lg px-3.5 font-medium">Ask again</button>
      </div>
    </form>
  );
}

// A saved chat's cards, as they ended: each on a lit tile with what happened to it (BRA-65). Saved
// chats never bring back a live card that could be confirmed twice, so these are a record, not buttons.
const STATE_ICON: Record<CardOutcome["state"], typeof Check> = { confirmed: Check, dismissed: CircleSlash, failed: TriangleAlert, open: Hourglass };
const STATE_SAID: Record<CardOutcome["state"], string> = { confirmed: "Done", dismissed: "Dismissed", failed: "Didn't go through", open: "Not answered" };
function SavedCards({ outcomes, labels }: { outcomes?: CardOutcome[]; labels: string[] }) {
  const cap = (t: string) => t.replace(/^(a|an) /, "").replace(/^./, (c) => c.toUpperCase());
  const rows = outcomes?.length ? outcomes.map((o) => ({ label: o.label?.trim() || cap(CARD_LABEL[o.kind]), state: o.state })) : labels.map((label) => ({ label: cap(label), state: null }));
  return (
    <ul aria-label="Drafted in this chat" className="mt-3 flex flex-col gap-1.5 whitespace-normal">
      {rows.map((r, i) => {
        const Icon = r.state ? STATE_ICON[r.state] : FileText;
        return (
          <li key={`${r.label}-${i}`} className="flex items-center gap-2 text-[13px] text-text-2">
            <Gem size="xs"><Icon /></Gem>
            <span className="min-w-0 truncate">{r.label}</span>
            {r.state && <span className="ml-auto shrink-0 text-[12px] text-muted">{STATE_SAID[r.state]}</span>}
          </li>
        );
      })}
    </ul>
  );
}

// The quiet buttons under a turn.
const QUIET = "inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs text-muted transition hover:bg-hover hover:text-text";

const REASONS = ["Wrong or made up", "Not helpful", "Unsafe or inappropriate", "Didn't do what I asked"];

// Thumbs up or down on one answer. A rating sends only this question and answer to the Brazework team.
function Rate({ question, answer, tools }: { question: string; answer: string; tools: string[] }) {
  const [state, setState] = useState<"idle" | "down" | "sent">("idle");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const send = async (rating: "up" | "down") => {
    setPending(true);
    const r = await rateAnswer(rating, question, answer, tools, [reason, note.trim()].filter(Boolean).join(": ")).catch(() => ({ ok: false }));
    setPending(false);
    if (r.ok) setState("sent");
  };
  if (state === "sent") return <span className="inline-flex items-center gap-1 px-2 py-1 text-xs text-faint"><Check className="size-3.5" /> Thanks, that helps Torch improve</span>;
  return (
    <>
      <button type="button" disabled={pending} onClick={() => void send("up")} aria-label="Good answer" className="grid size-7 place-items-center rounded-full text-faint transition hover:bg-hover hover:text-text"><ThumbsUp className="size-3.5" /></button>
      <button type="button" disabled={pending} onClick={() => setState((s) => (s === "down" ? "idle" : "down"))} aria-label="Bad answer" aria-expanded={state === "down"} className={cn("grid size-7 place-items-center rounded-full transition hover:bg-hover hover:text-text", state === "down" ? "text-text" : "text-faint")}><ThumbsDown className="size-3.5" /></button>
      {state === "down" && (
        <div role="dialog" aria-label="What went wrong?" className="absolute top-full left-0 z-30 mt-1 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-line bg-surface p-3 shadow-[var(--shadow-float)]">
          <div className="flex items-center justify-between"><span className="text-sm font-medium">What went wrong?</span><button type="button" onClick={() => setState("idle")} aria-label="Close" className="grid size-7 place-items-center rounded-full text-faint hover:bg-hover hover:text-text"><X className="size-3.5" /></button></div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {REASONS.map((r) => <button key={r} type="button" onClick={() => setReason(r === reason ? "" : r)} aria-pressed={r === reason} className={cn("rounded-full border px-2.5 py-1 text-xs transition", r === reason ? "border-text bg-text text-surface" : "border-line text-muted hover:border-line-strong hover:text-text")}>{r}</button>)}
          </div>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} rows={2} placeholder="Anything else? (optional)" className="field-well mt-2 w-full resize-none rounded-xl px-3 py-2 text-sm outline-none" />
          <p className="mt-1 text-[12px] leading-snug text-faint">Sends this question and answer to the Brazework team, nothing else from the chat.</p>
          <button type="button" disabled={pending || (!reason && !note.trim())} onClick={() => void send("down")} className="btn-ink mt-2 inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium">{pending && <Loader2 className="size-3.5 animate-spin" />} Send</button>
        </div>
      )}
    </>
  );
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" onClick={() => { void navigator.clipboard?.writeText(text.replace(/\*\*/g, "")).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }); }} className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-faint transition hover:bg-hover hover:text-text">
      {done ? <><Check className="size-3.5" /> Copied</> : <><Copy className="size-3.5" /> Copy</>}
    </button>
  );
}

