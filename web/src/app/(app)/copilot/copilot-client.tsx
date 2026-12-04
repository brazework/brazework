"use client";
import { emberCreditCost } from "@/lib/ember-credits";
import type { Preset } from "@/lib/copilot-presets";
import { ArrowRight, BadgeCheck, CalendarCheck, Check, CircleSlash, Compass, Copy, CornerDownRight, FileText, FolderKanban, GitBranch, History, Hourglass, Loader2, Megaphone, MessageCircle, PanelLeftClose, PanelLeftOpen, Plus, ScrollText, Search, ShieldCheck, ThumbsDown, ThumbsUp, Trash2, TriangleAlert, Users, Waypoints, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCopilot } from "@/components/copilot/use-copilot";
import { cn } from "@/lib/forge";
import { Gem } from "@/components/app/gem";
import { TOOL_LABEL, type Proposal, type Segment } from "@/lib/copilot-agent";
import { EmberReply, Thinking } from "@/components/copilot/reply";
import { useStickToBottom } from "@/components/copilot/stick-to-bottom";
import { Ember } from "@/components/ember/ember";
import { EmberComposer, type ComposerAction } from "@/components/copilot/composer";
import { LinkCards } from "@/components/copilot/link-cards";
import { forgeLinks, splitNext } from "@/lib/copilot-text";
import { emberActions, emberGreeting, type EmberAction } from "@/lib/ember-actions";
import type { NextStep } from "@/lib/ember-record";
import { CARD_LABEL, HISTORY_TURNS, MAX_TURN, cardsOf, type CardOutcome, type OfferedChoice, type ThreadTurn } from "@/lib/ember-thread";
import { carryOnSteps, followsAfter, pickedFrom } from "@/lib/ember-bar";
import { ChoiceButtons } from "@/components/copilot/choices";
import { deleteAllChats, deleteChat, loadChat, rateAnswer, saveChat, type ChatSummary, type SavedMsg } from "@/lib/copilot-chats";

// `outcomes`: a saved chat's cards and what happened to them (a live answer has `proposals` instead).
type Msg = { role: "user" | "assistant"; content: string; tools?: string[]; proposals?: Proposal[]; segments?: Segment[]; cards?: string[]; next?: string[]; outcomes?: CardOutcome[]; choice?: OfferedChoice; follow?: boolean };
// What happened to each card on screen, by the card's id (lib/ember-thread.ts).
type Done = Record<string, CardOutcome>;
const cardsFor = (m: Msg, done: Done): CardOutcome[] => (m.proposals?.length ? cardsOf(m.proposals, done) : m.outcomes ?? []);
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
const ago = (iso: string) => {
  const d = (Date.now() - new Date(iso).getTime()) / 86400000;
  return d < 1 ? "Today" : d < 2 ? "Yesterday" : d < 7 ? `${Math.floor(d)} days ago` : new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
};

// Torch's own top (BRA-93): the forge band every main page opens on (components/app/page-hero.tsx), with
// the orb in it. A new chat gets the tall band and the greeting in large light type; in a conversation it
// shrinks to the pane's title bar, naming the chat, with what you do here on the right.
const SPARKS = [[14, 8, 5.8, 0.6], [41, -10, 6.4, 2.4], [68, 12, 5.4, 1.2], [88, -8, 6, 3.1]];
// Buttons on the dark band: lit glass chips, and one light button for the main thing.
const bandBtn = "forge-chip inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-[#fff1e4] transition hover:bg-white/15 [&_svg]:size-3.5";
const bandInk = "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[#fff8f1] px-3.5 text-[13px] font-medium text-[#1c110b] shadow-[inset_0_1px_0_rgb(255_255_255/0.6),0_6px_14px_-8px_rgb(0_0_0/0.6)] transition hover:bg-white [&_svg]:size-3.5";

function TorchBand({ big = false, title, sub, mood = "idle", actions }: { big?: boolean; title: string; sub?: string; mood?: "idle" | "thinking" | "happy" | "sleepy"; actions?: React.ReactNode }) {
  return (
    <div className={cn("forge-band forge-calm relative isolate overflow-hidden", big ? "px-6 pt-7 pb-9 sm:px-10 sm:pt-9 sm:pb-11" : "px-4 py-3 sm:px-5")}>
      <div aria-hidden="true" className="forge-heat" />
      {big && SPARKS.map(([x, dx, d, delay], i) => (
        <span key={i} aria-hidden="true" className="forge-spark" style={{ left: `${x}%`, "--dx": `${dx}px`, animationDuration: `${d}s`, animationDelay: `${delay}s` } as React.CSSProperties} />
      ))}
      {/* The pane's title row: the orb, whose pane this is, and what you do here. On a new chat the
          greeting sits under it across the band's full width, so a phone isn't squeezed beside the buttons. */}
      <div className="relative flex items-center gap-3">
        {/* No entrance animation (docs/design/app.md: motion only for state changes). */}
        <Ember size={big ? 36 : 26} mood={mood} label="Torch, your Brazework assistant" />
        <div className="min-w-0 flex-1">
          <p className={cn("font-medium text-[#f3c9a8]", big ? "text-[13px]" : "text-[12px] leading-tight")}>Torch</p>
          {!big && <h1 className="truncate text-[15px] leading-snug font-[450] tracking-[-0.01em] text-[#fff8f1]">{title}</h1>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
      </div>
      {big && (
        <div className="relative mt-5 sm:mt-6">
          <h1 className="max-w-3xl text-[2rem] leading-[1.06] font-[350] tracking-[-0.04em] text-balance text-[#fff8f1] sm:text-[2.875rem]">{title}</h1>
          {sub && <p className="mt-3 max-w-xl text-[14.5px] leading-relaxed text-[#e8c3a6]">{sub}</p>}
        </div>
      )}
    </div>
  );
}

// The pane Torch lives in: one rounded card, the band across its top and the weld seam under it.
// overflow-clip, not overflow-hidden, so the history, the context and the composer can still stick.
const PANE = "home-hero relative overflow-clip rounded-3xl border border-line bg-surface";

const CAPS = [
  { icon: Compass, title: "Find and join", body: "Finds the clubs, events and people that fit you, then joins, RSVPs, follows or messages for you once you tap OK." },
  { icon: GitBranch, title: "Build your record", body: "Imports your GitHub projects, writes them up from the README, and asks your club to verify milestones." },
  { icon: Megaphone, title: "Run your club", body: "Weekly reports, the verification queue, events and club updates, posted to your club on Brazework." },
];

// Shown until Copilot is switched on (an API key plus supabase/copilot.sql). Shortcuts still work.
// `drafts`: what your AI tools drafted, waiting for your OK (BRA-22), under the shortcuts.
export function CopilotSoon({ drafts = null }: { drafts?: React.ReactNode }) {
  return (
    <section aria-label="Torch" className={cn(PANE, "mx-auto max-w-5xl")}>
      <TorchBand big title="Torch is almost here" sub="Your AI teammate on Brazework. It looks things up, then gets things done with your OK." mood="sleepy" />
      <div className="record-flush px-6 pt-8 pb-10 sm:px-10">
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

// What Torch can see, beside the chat (wide screens): your record's balance in large light type, as
// Record and Projects show it, your latest projects and your unread chats, each a link to its place.
export type Workspace = { projects: { id: string; title: string; status: string }[]; signed: number; waiting: number; unread: number };

function WorkspacePanel({ w }: { w: Workspace }) {
  const link = "-mx-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13.5px] text-text-2 transition hover:bg-hover hover:text-text";
  const head = "flex items-baseline justify-between text-[12px] font-medium text-muted";
  return (
    <div aria-label="What Torch sees" role="region" className="space-y-8">
      <div>
        <p className="text-[13px] font-medium text-text">What Torch sees</p>
        <p className="mt-1 text-[12px] leading-relaxed text-muted">Read when you ask. Torch never signs or verifies work.</p>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Link href="/profile#proof" className="group block">
          <span className="block text-[12px] text-muted">Signed</span>
          <span className="mt-1.5 block text-[2.25rem] leading-none font-[300] tracking-[-0.045em] text-ok tabular-nums">{w.signed}</span>
        </Link>
        <Link href="/projects" className="group block">
          <span className="block text-[12px] text-muted">Waiting</span>
          <span className={cn("mt-1.5 block text-[2.25rem] leading-none font-[300] tracking-[-0.045em] tabular-nums", w.waiting ? "text-wait" : "text-text")}>{w.waiting}</span>
        </Link>
      </div>
      <div>
        <p className={head}>Projects <Link href="/projects" className="font-normal hover:text-text">All</Link></p>
        {w.projects.length ? (
          <ul className="mt-2 space-y-0.5">
            {w.projects.map((p) => <li key={p.id}><Link href={`/projects/${p.id}`} className={link}><FolderKanban className="size-4 shrink-0 text-muted" /><span className="truncate">{p.title}</span>{p.status === "completed" && <span className="ml-auto shrink-0 text-[12px] text-muted">Done</span>}</Link></li>)}
          </ul>
        ) : <Link href="/projects" className={cn(link, "mt-2")}><Plus className="size-4 text-muted" /> Add your first project</Link>}
      </div>
      <div>
        <p className={head}>Chats</p>
        <Link href="/messages" className={cn(link, "mt-2")}><MessageCircle className="size-4 shrink-0 text-muted" /><span className="flex-1">{w.unread ? `${w.unread} unread` : "No unread messages"}</span></Link>
      </div>
    </div>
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
                <span className="block text-[15px] font-medium text-pretty text-text group-hover:underline group-hover:underline-offset-4">{s.label}{"text" in s && !s.finish && <span className="text-[13px] font-normal text-muted"> · {emberCreditCost("ask")}</span>}</span>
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
const ACTION_ICON: Record<EmberAction["id"], ComposerAction["icon"]> = { log: BadgeCheck, post: FileText, github: GitBranch, sign: ShieldCheck, review: ScrollText, story: Waypoints, event: CalendarCheck, people: Users };

export function CopilotChat({ first, field, student = true, initial = "", initialPreset = null, chats = [], chat = null, saving = false, drafts = null, steps = [], workspace = null }: { workspace?: Workspace | null; steps?: NextStep[]; first: string; field: string; student?: boolean; initial?: string; initialPreset?: Preset | null; chats?: ChatSummary[]; chat?: { id: string; title: string; messages: SavedMsg[] } | null; saving?: boolean; drafts?: React.ReactNode }) {
  const { run, stop, busy, error, remaining } = useCopilot();
  const [msgs, setMsgs] = useState<Msg[]>(chat?.messages ?? []);
  const [chatId, setChatId] = useState<string | null>(chat?.id ?? null);
  const [list, setList] = useState<ChatSummary[]>(chats);
  const [opening, setOpening] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [historyCollapsed, setHistoryCollapsed] = useState(false);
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
    if (settled && o.state === "confirmed" && o.then) setPendingFollow((p) => ({ id, n: (p?.n ?? 0) + 1 }));
  };
  // Follows the answer down as it grows, only while you're at the bottom: scroll up to read and it
  // stays put (redesign 2026-11; it used to start a smooth scroll on every streamed chunk).
  const thread = useRef<HTMLDivElement>(null);
  const follow = useStickToBottom(thread, msgs.length > 0);

  // An empty record gets starters that build one (BRA-65); without the workspace numbers, assume work.
  const hasWork = !workspace || workspace.projects.length > 0 || workspace.signed + workspace.waiting > 0;
  const actions: ComposerAction[] = emberActions({ field, student, hasWork }).map((a) => ({ ...a, icon: ACTION_ICON[a.id] }));

  // `tapped`: one of the answers Torch offered, so the message that offered them records which.
  // `carry`: a free follow turn: after a confirmed card (no words) or a tapped answer.
  const send = async (text: string, preset?: Preset, tapped?: string, carry = false) => {
    const q = text.trim();
    if ((!q && !carry) || busy || opening) return;
    const was = msgs;
    const before = msgs.map((m, i) => (i === msgs.length - 1 && m.choice ? { ...m, choice: pickedFrom(m.choice, tapped) } : m));
    const asked: Msg = { role: "user", content: q, ...(carry ? { follow: true } : {}) };
    let last: Msg = { role: "assistant", content: "" };
    setMsgs([...before, asked, last]);
    setInput("");
    setCarryPaid([]);
    setNotice("");
    follow();
    let refused = false;
    const out = await run({ task: "ask", input: q, preset, history: toHistory(before, doneNow.current), choices: true, ...(carry ? { follow: true } : {}) }, (full, tools, proposals, segments, choice) => {
      const { text: body, next } = splitNext(full);
      last = { role: "assistant", content: body, tools, proposals, segments, next, ...(choice ? { choice: { options: choice.options } } : {}) };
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
    if (out === null && !last.content) { setMsgs(before); return; }
    setFollows((f) => followsAfter(f, carry, false));
    if (!saving || !last.content) return;
    // Keep the chat (only you can see it). The URL follows, so a refresh brings it back.
    const r = await saveChat(chatId, [...before, asked, last].map(toSaved(doneNow.current))).catch(() => null);
    if (!r?.id) return;
    const id = r.id;
    if (id !== chatId) { setChatId(id); window.history.replaceState(null, "", `/copilot?chat=${id}`); }
    setList((l) => [{ id, title: r.title, updated_at: new Date().toISOString() }, ...l.filter((c) => c.id !== id)]);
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

  const newChat = () => { stop(); setMsgs([]); setInput(""); setChatId(null); setShowHistory(false); window.history.replaceState(null, "", "/copilot"); };
  const open = async (id: string) => {
    if (id === chatId) { setShowHistory(false); return; }
    stop();
    setOpening(id);
    const c = await loadChat(id).catch(() => null);
    setOpening(null);
    setShowHistory(false);
    if (!c) { setList((l) => l.filter((x) => x.id !== id)); return; }
    setMsgs(c.messages);
    setChatId(c.id);
    window.history.replaceState(null, "", `/copilot?chat=${c.id}`);
  };
  const remove = async (id: string) => {
    setList((l) => l.filter((c) => c.id !== id));
    if (id === chatId) newChat();
    await deleteChat(id);
  };
  const removeAll = async () => {
    if (!confirm("Delete all your Torch chats? This can't be undone.")) return;
    const r = await deleteAllChats();
    if (r.ok) { setList([]); newChat(); }
  };
  const empty = !msgs.length;
  const lastAnswer = msgs.at(-1);

  // The command bar: the page's main thing on a new chat, docked at the foot of the pane in a conversation.
  const composer = (
    <div className={cn(!empty && "sticky bottom-[var(--m-bottom)] z-10 mt-6 md:bottom-4")}>
      <EmberComposer value={input} onChange={setInput} onSend={(t) => void send(t)} onStop={stop} busy={busy} hero={empty} actions={empty ? actions : []} saving={saving} remaining={remaining} />
    </div>
  );

  const rail = saving && (
    <ChatRail list={list} current={chatId} opening={opening} onOpen={(id) => void open(id)} onNew={newChat} onDelete={(id) => void remove(id)} onDeleteAll={() => void removeAll()} />
  );

  const title = list.find((c) => c.id === chatId)?.title;
  // What you do here, on the band: your chats (a drawer on a phone, a strip of tabs on a wide screen) and a new chat.
  const bandActions = (
    <>
      {saving && <button type="button" onClick={() => setShowHistory((v) => !v)} aria-expanded={showHistory} aria-controls={showHistory ? "ember-mobile-history" : undefined} className={cn(bandBtn, "xl:hidden")}><History /> Your chats</button>}
      {saving && <button type="button" aria-expanded={!historyCollapsed} aria-controls="ember-desktop-history" onClick={() => setHistoryCollapsed((c) => !c)} className={cn(bandBtn, "hidden xl:inline-flex")}>{historyCollapsed ? <PanelLeftOpen /> : <PanelLeftClose />} {historyCollapsed ? "Show chats" : "Hide chats"}</button>}
      {!empty && <button type="button" onClick={newChat} className={bandInk}><Plus /> New chat</button>}
    </>
  );
  const withRail = saving && !historyCollapsed;
  return (
    // Torch redesign (BRA-93): one calm pane, like an AI browser's. The forge band across its top; under
    // the seam your chats as tabs on the left, the conversation in the middle with the command bar at its
    // foot, and what Torch sees on the right.
    <section aria-label="Torch" className={cn(PANE, "mx-auto max-w-[92rem]")}>
      {empty
        ? <TorchBand big title={emberGreeting(first)} sub="Say what you did or what you need. Torch looks it up on Brazework and prepares each step as a card you approve." mood={busy ? "thinking" : "idle"} actions={bandActions} />
        : <TorchBand title={title ?? "New chat"} mood={busy ? "thinking" : "idle"} actions={bandActions} />}
      <div className={cn("relative xl:grid", withRail ? "xl:grid-cols-[15.5rem_minmax(0,1fr)_17rem]" : "xl:grid-cols-[minmax(0,1fr)_17rem]")}>
        {rail && !historyCollapsed && (
          // The column runs the pane's full height; the tabs inside it stay in view as the chat scrolls.
          <aside id="ember-desktop-history" aria-label="Torch chat history" className="hidden min-w-0 border-r border-line bg-[color-mix(in_oklab,var(--surface-2)_55%,var(--surface))] xl:block">
            <div className="sticky top-0 h-[min(calc(100dvh-1rem),100%)] max-h-[calc(100dvh-1rem)] px-3 pt-4 pb-3">{rail}</div>
          </aside>
        )}
        {saving && showHistory && <div id="ember-mobile-history" className="absolute top-3 right-3 z-30 h-[min(70dvh,38rem)] w-[min(22rem,calc(100%-1.5rem))] rounded-2xl border border-line bg-surface p-3 shadow-[var(--shadow-float)] xl:hidden">{rail}</div>}
        <div className={cn("min-w-0", empty && "record-flush")}>
          <div className={cn("mx-auto flex w-full max-w-[46rem] min-w-0 flex-col px-4 sm:px-8", empty ? "pt-7 pb-10 sm:pt-9" : "min-h-[calc(100dvh-13rem)] pt-7 pb-5 sm:pt-9")}>
            {empty && (
              // A new chat: the command bar, ways to start, and what's next on your record.
              <>
                {composer}
                <div role="group" aria-label="Start with Torch" className="mt-6 grid gap-2.5 sm:grid-cols-2">
                  {[
                    { title: "I’ve built something", hint: "Turn a link or rough note into a result.", prompt: "Help me turn this into a milestone. Here’s what I built: " },
                    { title: "Help me get started", hint: "Pick one small project and a first task.", prompt: "Suggest one small project, a first task, and what evidence to save. I want to learn or prove: " },
                  ].map(({ title, hint, prompt }) => (
                    <button key={title} type="button" className="group rounded-2xl border border-line bg-surface px-4 py-3.5 text-left transition hover:border-line-strong"
                      onClick={() => { setInput(prompt); document.getElementById("copilot-input")?.focus(); }}>
                      <span className="flex items-center justify-between gap-2 text-[14px] font-medium">{title}<ArrowRight className="size-3.5 text-faint transition group-hover:translate-x-0.5 group-hover:text-text" aria-hidden="true" /></span>
                      <span className="mt-1 block text-[13px] text-muted">{hint}</span>
                    </button>
                  ))}
                </div>
                {steps.length > 0 && <NextSteps steps={steps} busy={busy} onAsk={(s) => {
                  // A step that starts a sentence waits in the box for the member to finish it.
                  if (s.finish) { setInput(s.text); document.getElementById("copilot-input")?.focus(); } else void send(s.text);
                }} />}
                {drafts}
              </>
            )}
            <div ref={thread} className={cn("flex flex-col gap-8", !empty && "flex-1")}>
              {msgs.map((m, i) => {
                const live = busy && i === msgs.length - 1;
                const question = msgs[i - 1]?.role === "user" ? msgs[i - 1].content : "";
                return (
                  <div key={`${chatId ?? "new"}-${i}`} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                    {m.role === "user" && m.follow && !m.content ? (
                      <p className="w-full pl-9 text-[13px] text-muted">Confirmed. Carrying on…</p>
                    ) : m.role === "user" ? (
                      // Your turn: a quiet bubble on the right, not the ink of a button.
                      <p className="max-w-[85%] rounded-2xl rounded-br-md border border-line bg-surface-2 px-4 py-2.5 text-[15px] leading-relaxed whitespace-pre-wrap text-text">{m.content}</p>
                    ) : (
                      // Torch's turn: no box around the words, so it reads like a page; the cards it
                      // prepares are the raised things you act on.
                      <article aria-label="Torch's answer" className="w-full min-w-0">
                        <div className="flex items-center gap-2.5">
                          <Ember size={24} mood={live ? "thinking" : "idle"} />
                          <span className="text-[13px] font-medium text-text">Torch</span>
                        </div>
                        <div className="mt-2 pl-[2.125rem] text-[15.5px] leading-[1.7] whitespace-pre-wrap text-text-2">
                          <Lookups tools={m.tools} live={live} />
                          {m.content || m.proposals?.length
                            ? <EmberReply text={m.content} proposals={m.proposals} segments={m.segments} live={live} cardProps={{ onOutcome }} />
                            : live && !m.tools?.length ? <Thinking /> : null}
                          {!live && m.content && <LinkCards paths={forgeLinks(m.content)} />}
                          {!m.proposals?.length && m.cards?.length ? <SavedCards outcomes={m.outcomes} labels={m.cards} /> : null}
                        </div>
                        {m.content && !live && (
                          <div className="relative mt-2 ml-[1.625rem] flex items-center gap-0.5">
                            <CopyButton text={m.content} />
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
                <div className="-mt-4 pl-[2.125rem]"><ChoiceButtons options={openChoice(lastAnswer)!.options} onPick={(o) => void send(o, undefined, o, follows > 0)} typeHint="type your own answer below" cost={follows > 0 ? emberCreditCost("follow") : emberCreditCost("ask")} /></div>
              ) : null}
              {/* No free follow-up was left after a confirmed card: carry on for a credit. */}
              {!busy && carryPaid.length > 0 ? (
                <div className="-mt-4 pl-[2.125rem]">
                  <button type="button" onClick={() => void send(`Carry on: ${carryPaid.join("; then ")}`)} className="min-h-10 rounded-full border border-line-strong bg-surface px-4 py-2 text-left text-sm font-medium text-text transition hover:bg-hover active:scale-[0.98]">
                    Carry on: {carryPaid.join("; then ")} <span className="text-xs font-normal text-muted">· {emberCreditCost("ask")}</span>
                  </button>
                </div>
              ) : null}
              {notice && <p className="-mt-4 pl-[2.125rem] text-[13px] text-muted">{notice}</p>}
              {/* Next steps Torch suggests, one tap to ask; not while it's waiting on an answer. */}
              {!busy && !openChoice(lastAnswer) && lastAnswer?.role === "assistant" && lastAnswer.next?.length ? (
                <section aria-label="Suggested next" className="-mt-3 pl-[2.125rem]">
                  <h2 className="text-[12px] font-medium text-muted">Suggested next</h2>
                  <ul className="mt-1.5 divide-y divide-line border-y border-line">
                    {lastAnswer.next.map((n) => (
                      <li key={n}>
                        <button type="button" onClick={() => void send(n)} className="group flex w-full items-center gap-3 py-2.5 text-left text-[14px] text-text-2 transition hover:text-text">
                          <CornerDownRight className="size-4 shrink-0 text-brand" aria-hidden="true" />
                          <span className="min-w-0 flex-1">{n}</span>
                          <span className="shrink-0 text-[12px] text-muted">{emberCreditCost("ask")}</span>
                          <ArrowRight className="size-3.5 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-text" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
            {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
            {!empty && composer}
          </div>
        </div>
        {workspace && <aside className="hidden border-l border-line xl:block"><div className="sticky top-0 px-5 pt-6 pb-6"><WorkspacePanel w={workspace} /></div></aside>}
      </div>
    </section>
  );
}

// Your chats as tabs, the way an AI browser keeps its pages down the side (BRA-93): grouped by when, the
// open one raised and lit by the orb. Deleting one is a trash button, not a tab's ×: it deletes for good.
const WHEN = (iso: string) => { const d = (Date.now() - new Date(iso).getTime()) / 86400000; return d < 1 ? "Today" : d < 7 ? "This week" : "Earlier"; };
function ChatRail({ list, current, opening, onOpen, onNew, onDelete, onDeleteAll }: { list: ChatSummary[]; current: string | null; opening: string | null; onOpen: (id: string) => void; onNew: () => void; onDelete: (id: string) => void; onDeleteAll: () => void }) {
  const groups = list.reduce<{ when: string; chats: ChatSummary[] }[]>((g, c) => {
    const when = WHEN(c.updated_at);
    if (g.at(-1)?.when === when) g.at(-1)!.chats.push(c); else g.push({ when, chats: [c] });
    return g;
  }, []);
  return (
    <div className="flex h-full flex-col">
      <button type="button" onClick={onNew} aria-current={current === null ? "true" : undefined} className="flex h-10 w-full shrink-0 items-center gap-2.5 rounded-xl px-2.5 text-[13.5px] font-medium text-text transition hover:bg-hover aria-[current]:bg-surface aria-[current]:shadow-[inset_0_1px_0_var(--raised-top),var(--raised-shadow)] aria-[current]:ring-1 aria-[current]:ring-line">
        <span className="grid size-6 place-items-center rounded-lg border border-line bg-surface"><Plus className="size-3.5" aria-hidden="true" /></span>New chat
      </button>
      <div className="-mx-1 mt-3 min-h-0 flex-1 overflow-y-auto px-1">
        {groups.map((g) => (
          <div key={g.when} className="mt-3 first:mt-0">
            <h2 className="px-2.5 pb-1 text-[12px] text-muted">{g.when}</h2>
            <ul className="space-y-0.5">
              {g.chats.map((c) => (
                <li key={c.id} className="group relative">
                  <button type="button" onClick={() => onOpen(c.id)} aria-current={c.id === current ? "true" : undefined} title={`${c.title || "New chat"} · ${ago(c.updated_at)}`}
                    className={cn("flex h-10 w-full items-center gap-2.5 rounded-xl pr-9 pl-2.5 text-left text-[13.5px] transition", c.id === current ? "bg-surface text-text shadow-[inset_0_1px_0_var(--raised-top),var(--raised-shadow)] ring-1 ring-line" : "text-text-2 hover:bg-hover hover:text-text")}>
                    {opening === c.id ? <Loader2 className="size-4 shrink-0 animate-spin text-muted" aria-hidden="true" /> : c.id === current ? <Ember size={16} /> : <MessageCircle className="size-4 shrink-0 text-faint" aria-hidden="true" />}
                    <span className="truncate">{c.title || "New chat"}</span>
                  </button>
                  <button type="button" onClick={() => onDelete(c.id)} aria-label={`Delete chat: ${c.title}`} className="absolute top-1/2 right-1.5 grid size-7 -translate-y-1/2 place-items-center rounded-full text-faint opacity-0 transition group-hover:opacity-100 hover:bg-surface-2 hover:text-text focus-visible:opacity-100"><Trash2 className="size-3.5" /></button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {!list.length && <p className="px-2.5 py-2 text-[13px] leading-relaxed text-muted">Your chats with Torch show up here as tabs. Only you can see them.</p>}
      </div>
      <div className="mt-3 border-t border-line px-2.5 pt-3 text-[12px] leading-relaxed text-faint">
        Private to you. Kept 180 days after you last use them.
        {list.length > 0 && <button type="button" onClick={onDeleteAll} className="mt-1 block underline underline-offset-2 hover:text-text">Delete all chats</button>}
      </div>
    </div>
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

