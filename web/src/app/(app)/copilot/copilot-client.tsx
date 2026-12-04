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
import { PlaceBar, Properties, PropertyGroup, Row, Rows, SectionHead, btnCls, btnPrimaryCls } from "@/components/app/workspace";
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

// The orb, front and centre, with a greeting: the empty state of the chat and the waiting state.
function Hero({ title, sub, mood = "idle" }: { title: string; sub: string; mood?: "idle" | "thinking" | "happy" | "sleepy" }) {
  return (
    <header className="flex flex-col items-center text-center">
      {/* No entrance animation (docs/design/app.md: motion only for state changes). */}
      <Ember size={52} mood={mood} label="Torch, your Brazework assistant" />
      <h1 className="mt-3 text-[1.6rem] leading-tight font-semibold tracking-[-0.025em] text-balance">{title}</h1>
      <p className="mt-1.5 max-w-md text-[14px] text-muted">{sub}</p>
    </header>
  );
}

const CAPS = [
  { icon: Compass, title: "Find and join", body: "Finds the clubs, events and people that fit you, then joins, RSVPs, follows or messages for you once you tap OK." },
  { icon: GitBranch, title: "Build your record", body: "Imports your GitHub projects, writes them up from the README, and asks your club to verify milestones." },
  { icon: Megaphone, title: "Run your club", body: "Weekly reports, the verification queue, events and club updates, posted to your club on Brazework." },
];

// Shown until Copilot is switched on (an API key plus supabase/copilot.sql). Shortcuts still work.
// `drafts`: what your AI tools drafted, waiting for your OK (BRA-22), under the shortcuts.
export function CopilotSoon({ drafts = null }: { drafts?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-5xl">
      <PlaceBar place="torch" label="Torch" crumbs={[{ label: "Coming soon" }]} />
      <div className="mx-auto max-w-2xl">
        <Hero title="Torch is almost here" sub="Your AI teammate on Brazework. It looks things up, then gets things done with your OK." mood="sleepy" />
        <Rows label="What Torch will do" className="mt-8">
          {CAPS.map((c) => (
            <li key={c.title} className="flex gap-3 px-4 py-3.5">
              <Gem size="sm"><c.icon /></Gem>
              <span className="min-w-0"><span className="block text-[14px] font-medium">{c.title}</span><span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{c.body}</span></span>
            </li>
          ))}
        </Rows>
        <div className="mt-8"><SectionHead title="Meanwhile" /></div>
        <Rows label="Meanwhile">
          {[[BadgeCheck, "Your record", "What you've done, and who signed it", "/profile"], [FileText, "Log work on a project", "Then ask someone who saw it to sign it", "/projects"], [Users, "Find clubs", "Clubs at your school and in your field", "/communities?tab=discover"], [Search, "Search Brazework", "People, projects, clubs and events", "/search"]].map(([Icon, label, hint, href]) => {
            const I = Icon as typeof Search;
            return <Row key={label as string} href={href as string} leading={<Gem size="sm"><I /></Gem>} title={label as string} meta={hint as string} trailing={<ArrowRight className="size-3.5 text-faint" />} />;
          })}
        </Rows>
        {drafts}
      </div>
    </div>
  );
}

// Your workspace, beside the chat: the record, your projects and your chats, each a link (wide screens).
export type Workspace = { projects: { id: string; title: string; status: string }[]; signed: number; waiting: number; unread: number };

function WorkspacePanel({ w }: { w: Workspace }) {
  const link = "-mx-1.5 flex items-center gap-2 rounded-md px-1.5 py-1 text-[13px] text-text-2 transition hover:bg-hover hover:text-text";
  return (
    <Properties label="Your workspace">
      <PropertyGroup title="Record" action={<Link href="/profile" className="text-[12px] text-muted hover:text-text">Open</Link>}>
        <dl className="grid grid-cols-2 gap-2">
          <Link href="/profile#proof" className="rounded-md border border-line px-2.5 py-2 transition hover:bg-hover"><dt className="flex items-center gap-1.5 text-[12px] text-muted"><Gem tone="ok" size="xs"><BadgeCheck /></Gem>Signed</dt><dd className="mt-0.5 text-[18px] leading-none font-semibold text-ok tabular-nums">{w.signed}</dd></Link>
          <Link href="/projects" className="rounded-md border border-line px-2.5 py-2 transition hover:bg-hover"><dt className="flex items-center gap-1.5 text-[12px] text-muted"><Gem tone="wait" size="xs"><Hourglass /></Gem>Waiting</dt><dd className={cn("mt-0.5 text-[18px] leading-none font-semibold tabular-nums", w.waiting ? "text-wait" : "text-text")}>{w.waiting}</dd></Link>
        </dl>
      </PropertyGroup>
      <PropertyGroup title="Projects" action={<Link href="/projects" className="text-[12px] text-muted hover:text-text">All</Link>}>
        {w.projects.length ? (
          <ul className="space-y-0.5">
            {w.projects.map((p) => <li key={p.id}><Link href={`/projects/${p.id}`} className={link}><Gem size="xs"><FolderKanban /></Gem><span className="truncate">{p.title}</span>{p.status === "completed" && <span className="ml-auto shrink-0 text-[12px] text-muted">Done</span>}</Link></li>)}
          </ul>
        ) : <Link href="/projects" className={link}><Plus className="size-3.5" /> Add your first project</Link>}
      </PropertyGroup>
      <PropertyGroup title="Chats">
        <Link href="/messages" className={link}><Gem size="xs"><MessageCircle /></Gem><span className="flex-1">{w.unread ? `${w.unread} unread` : "No unread messages"}</span></Link>
      </PropertyGroup>
    </Properties>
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
  const row = "flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-hover disabled:opacity-50";
  return (
    <section aria-labelledby="ember-next" className="mt-7">
      <h2 id="ember-next" className="px-1 text-[12px] font-medium text-muted">Next on your record</h2>
      <ul className="panel-raised mt-2 divide-y divide-line overflow-hidden rounded-xl">
        {steps.map((s) => {
          const body = (
            <>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-pretty text-text">{s.label}{"text" in s && !s.finish && <span className="text-xs font-normal text-muted"> · {emberCreditCost("ask")}</span>}</span>
                <span className="mt-0.5 block text-xs text-pretty text-muted">{s.hint}</span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden="true" />
            </>
          );
          return <li key={s.id}>{"href" in s ? <Link href={s.href} className={row}>{body}</Link> : <button type="button" disabled={busy} onClick={() => onAsk(s)} className={row}>{body}</button>}</li>;
        })}
      </ul>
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

  const composer = (
    <div className={cn(empty ? "mt-7" : "sticky bottom-[var(--m-bottom)] mt-4 md:bottom-4")}>
      <EmberComposer value={input} onChange={setInput} onSend={(t) => void send(t)} onStop={stop} busy={busy} hero={empty} actions={empty ? actions : []} saving={saving} remaining={remaining} />
    </div>
  );

  const rail = saving && (
    <ChatRail list={list} current={chatId} opening={opening} onOpen={(id) => void open(id)} onNew={newChat} onDelete={(id) => void remove(id)} onDeleteAll={() => void removeAll()} />
  );

  const title = list.find((c) => c.id === chatId)?.title;
  return (
    <div className="mx-auto max-w-[92rem]">
      {/* Torch redesign (2026-11-30): the same slim bar as Record, Projects and Chats, naming the chat. */}
      <PlaceBar place="torch" label="Torch" crumbs={[{ label: empty ? "New chat" : title ?? "Chat" }]}
        actions={<>
          {saving && <button type="button" onClick={() => setShowHistory((v) => !v)} aria-expanded={showHistory} aria-controls={showHistory ? "ember-mobile-history" : undefined} className={cn(btnCls, "xl:hidden")}><History /> Your chats</button>}
          {saving && <button type="button" aria-expanded={!historyCollapsed} aria-controls="ember-desktop-history" onClick={() => setHistoryCollapsed((c) => !c)} className={cn(btnCls, "hidden xl:inline-flex")}>{historyCollapsed ? <PanelLeftOpen /> : <PanelLeftClose />} {historyCollapsed ? "Show chats" : "Hide chats"}</button>}
          {!empty && <button type="button" onClick={newChat} className={btnPrimaryCls}><Plus /> New chat</button>}
        </>} />
    <div className={cn(
      "relative",
      saving ? (historyCollapsed ? "xl:grid xl:grid-cols-[minmax(0,1fr)_16rem] xl:gap-8" : "xl:grid xl:grid-cols-[15rem_minmax(0,1fr)_16rem] xl:gap-8") : "xl:grid xl:grid-cols-[minmax(0,1fr)_16rem] xl:gap-8",
    )}>
      {rail && !historyCollapsed && (
        <aside id="ember-desktop-history" aria-label="Torch chat history" className="sticky top-6 hidden h-[calc(100dvh-8rem)] min-w-0 self-start xl:block">{rail}</aside>
      )}
      {saving && showHistory && <div id="ember-mobile-history" className="absolute top-0 right-0 z-30 h-[min(70dvh,38rem)] w-[min(22rem,85vw)] rounded-xl border border-line bg-surface p-3 shadow-[var(--shadow-float)] xl:hidden">{rail}</div>}
      <div className="mx-auto flex min-h-[calc(100dvh-12rem)] w-full min-w-0 max-w-3xl flex-col">
        {empty ? (
          <>
            {/* A new chat: the greeting and the box, a little above the middle of the page. */}
            <div className="flex flex-1 flex-col justify-center pb-[8vh]">
              <Hero title={emberGreeting(first)} sub="Say what you did or what you need. Torch looks it up on Brazework and prepares each step as a card you approve." mood={busy ? "thinking" : "idle"} />
              <div role="group" aria-label="Start with Torch" className="mb-4 grid gap-2 sm:grid-cols-2">
                {[
                  { title: "I’ve built something", hint: "Turn a link or rough note into a result.", prompt: "Help me turn this into a milestone. Here’s what I built: " },
                  { title: "Help me get started", hint: "Pick one small project and a first task.", prompt: "Suggest one small project, a first task, and what evidence to save. I want to learn or prove: " },
                ].map(({ title, hint, prompt }) => (
                  <button key={title} type="button" className="rounded-2xl border border-line bg-surface px-4 py-3 text-left transition hover:border-line-strong hover:bg-hover"
                    onClick={() => { setInput(prompt); document.getElementById("copilot-input")?.focus(); }}>
                    <span className="block text-sm font-medium">{title}</span>
                    <span className="mt-1 block text-xs text-muted">{hint}</span>
                  </button>
                ))}
              </div>
              {composer}
              {steps.length > 0 && <NextSteps steps={steps} busy={busy} onAsk={(s) => {
                // A step that starts a sentence waits in the box for the member to finish it.
                if (s.finish) { setInput(s.text); document.getElementById("copilot-input")?.focus(); } else void send(s.text);
              }} />}
              {drafts}
            </div>
          </>
        ) : null}
        <div ref={thread} className={cn("flex flex-col gap-5", !empty && "mt-6 flex-1")}>
          {msgs.map((m, i) => {
              const live = busy && i === msgs.length - 1;
              const question = msgs[i - 1]?.role === "user" ? msgs[i - 1].content : "";
              return (
                <div key={`${chatId ?? "new"}-${i}`} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                  {m.role === "user" && m.follow && !m.content ? (
                    <p className="w-full pl-11 text-xs text-muted">Confirmed. Carrying on…</p>
                  ) : m.role === "user" ? (
                    <p className="max-w-[85%] rounded-xl rounded-br-sm bg-text px-3.5 py-2 text-[15px] whitespace-pre-wrap text-surface">{m.content}</p>
                  ) : (
                    <div className="flex w-full min-w-0 gap-3">
                      <Ember size={32} mood={live ? "thinking" : "idle"} className="mt-0.5" />
                      <div className="min-w-0 flex-1">
                        {/* Full width from the first word, so the reply never reflows sideways as it grows. */}
                        <div className="panel-raised rounded-xl rounded-tl-sm px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap text-text-2">
                          <Lookups tools={m.tools} live={live} />
                          {m.content || m.proposals?.length
                            ? <EmberReply text={m.content} proposals={m.proposals} segments={m.segments} live={live} cardProps={{ onOutcome }} />
                            : live && !m.tools?.length ? <Thinking /> : null}
                          {!live && m.content && <LinkCards paths={forgeLinks(m.content)} />}
                          {!m.proposals?.length && m.cards?.length ? <SavedCards outcomes={m.outcomes} labels={m.cards} /> : null}
                        </div>
                        {m.content && !live && (
                          <div className="relative mt-1.5 ml-2 flex items-center gap-0.5">
                            <CopyButton text={m.content} />
                            {saving && <Rate question={question} answer={m.content} tools={m.tools ?? []} />}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          {/* Torch is waiting on an answer: the ones it offered, as buttons. */}
          {!busy && openChoice(lastAnswer) ? (
            <div className="pl-11"><ChoiceButtons options={openChoice(lastAnswer)!.options} onPick={(o) => void send(o, undefined, o, follows > 0)} typeHint="type your own answer below" cost={follows > 0 ? emberCreditCost("follow") : emberCreditCost("ask")} /></div>
          ) : null}
          {/* No free follow-up was left after a confirmed card: carry on for a credit. */}
          {!busy && carryPaid.length > 0 ? (
            <div className="pl-11">
              <button type="button" onClick={() => void send(`Carry on: ${carryPaid.join("; then ")}`)} className="min-h-10 rounded-xl border border-line-strong bg-surface px-3.5 py-2 text-left text-sm font-medium text-text transition hover:bg-hover active:scale-[0.98]">
                Carry on: {carryPaid.join("; then ")} <span className="text-xs font-normal text-muted">· {emberCreditCost("ask")}</span>
              </button>
            </div>
          ) : null}
          {notice && <p className="pl-11 text-xs text-muted">{notice}</p>}
          {/* Next steps Torch suggests, one tap to ask; not while it's waiting on an answer. */}
          {!busy && !openChoice(lastAnswer) && lastAnswer?.role === "assistant" && lastAnswer.next?.length ? (
            <div className="flex flex-wrap gap-2 pl-11">
              {lastAnswer.next.map((n) => (
                <button key={n} type="button" onClick={() => void send(n)} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3 py-1.5 text-left text-xs font-medium text-text-2 transition hover:border-line-strong hover:text-text active:scale-95">
                  <CornerDownRight className="size-3.5 shrink-0 text-accent" /> {n} <span className="text-xs text-muted">· {emberCreditCost("ask")}</span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
        {!empty && composer}
      </div>
      {workspace && <div className="sticky top-6 hidden self-start xl:block"><WorkspacePanel w={workspace} /></div>}
    </div>
    </div>
  );
}

function ChatRail({ list, current, opening, onOpen, onNew, onDelete, onDeleteAll }: { list: ChatSummary[]; current: string | null; opening: string | null; onOpen: (id: string) => void; onNew: () => void; onDelete: (id: string) => void; onDeleteAll: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <button type="button" onClick={onNew} className={cn(btnCls, "w-full justify-center")}><Plus /> New chat</button>
      <h2 className="mt-4 mb-1.5 px-2 text-[12px] font-medium text-muted">Your chats</h2>
      <ul className="-mx-1 min-h-0 flex-1 space-y-0.5 overflow-y-auto px-1">
        {list.map((c) => (
          <li key={c.id} className="group relative">
            <button type="button" onClick={() => onOpen(c.id)} aria-current={c.id === current ? "true" : undefined} className={cn("block w-full rounded-md py-1.5 pr-8 pl-2 text-left transition", c.id === current ? "bg-raised text-text" : "text-text-2 hover:bg-hover hover:text-text")}>
              <span className="flex items-center gap-1.5 truncate text-[13px]">{opening === c.id && <Loader2 className="size-3.5 shrink-0 animate-spin" />}<span className="truncate">{c.title || "New chat"}</span></span>
              <span className="block text-[12px] text-faint">{ago(c.updated_at)}</span>
            </button>
            <button type="button" onClick={() => onDelete(c.id)} aria-label={`Delete chat: ${c.title}`} className="absolute top-1/2 right-1.5 grid size-7 -translate-y-1/2 place-items-center rounded-full text-faint opacity-0 transition group-hover:opacity-100 hover:bg-surface-2 hover:text-text focus-visible:opacity-100"><Trash2 className="size-3.5" /></button>
          </li>
        ))}
        {!list.length && <li className="px-3 py-2 text-xs leading-relaxed text-muted">Your chats with Torch show up here. Only you can see them.</li>}
      </ul>
      <div className="mt-3 border-t border-line pt-3 text-[12px] leading-relaxed text-faint">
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

