"use client";
import { Flame } from "@/components/light/flame";
import { ChevronDown, SquarePen } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ChatRail } from "@/components/copilot/chat-rail";
import { TorchMeter } from "@/components/copilot/torch-meter";
import { Ember } from "@/components/ember/ember";
import type { ChatSummary, SavedMsg } from "@/lib/copilot-chats";
import type { Preset } from "@/lib/copilot-presets";
import { emberActions } from "@/lib/ember-actions";
import { BUILD_KEY, cleanBuild } from "@/lib/front-door";
import { goalChoices } from "@/lib/goals";
import { HOME_LOG, LOG_HASH, NEXT_HASH } from "@/lib/log-box";
import type { Move } from "@/lib/torch/lead";
import { WAYS } from "@/lib/torch/start";
import { TorchDid, toCheck } from "@/components/torch/did/did";
import type { News } from "@/lib/torch-news";
import type { Did } from "@/lib/torch-work-actions";
import { TorchBox } from "./box";
import { useTorch } from "./provider";
import { Chips, Thread } from "./thread";
import { shotsOf, type SignFacts } from "./use-flows";

// Torch's page (2026-12-31): one conversation in front of the horizon. Everything happens in it, new chats and old ones
// open in it, and the box sits where the light comes over the edge. What Torch opens with is worked out on the server
// from where your work stands (lib/torch/lead.ts).

export type RoomProps = { me: { first: string; fresh: boolean; torch: boolean }; move: Move; facts: SignFacts; chats: ChatSummary[]; initial: { id: string; title: string; messages: SavedMsg[] } | null; q: string; preset: Preset | null; drafts: React.ReactNode; /** What Torch has already done on their work, newest first. */ did: Did[]; /** Who it has spoken to for them, and who would want to see their work. */ news: News[] };
// A question, for when Torch can't talk yet: it shouldn't be saved as a piece of work.
const ASKS = /\?\s*$|^(what|who|how|why|when|where|which|can|could|should|is|are|do|does|help)\b/i;
const noStore = () => () => {};
// What they typed on the landing page before signing up (lib/front-door.ts) is waiting in the box.
const readBuild = () => { try { return cleanBuild(localStorage.getItem(BUILD_KEY) ?? ""); } catch { return ""; } };
const spent = () => { try { localStorage.removeItem(BUILD_KEY); } catch { /* a private window */ } };

export function TorchRoom({ me, move, facts, chats, initial, q, preset, drafts, did, news }: RoomProps) {
  const t = useTorch();
  const { chat, flows, startOver, show } = t;
  const [landed, setLanded] = useState(false);
  const [list, setListOpen] = useState(false);
  const [over, setOver] = useState(false);
  const [logging, setLogging] = useState(false); // "Log work": whatever they say next is new work
  const [give, setGive] = useState({ text: "", n: 0 });
  const waiting = useSyncExternalStore(noStore, readBuild, () => "");
  const [hint, setHint] = useState("");
  const { setList } = chat, { setFacts } = flows;
  useEffect(() => { setList(chats); setFacts(facts); }, [chats, facts, setList, setFacts]);

  const say = async (text: string, files: File[], how?: Preset): Promise<string> => {
    const talking = chat.msgs.length > 0, link = /^https?:\/\/\S+$/.test(text), asks = me.torch && (link || ASKS.test(text));
    const pictures = files.length > 0 && files.every((f) => /^(image|video)\//.test(f.type));
    spent(); setHint("");
    // Something they made: it's saved as a project first, and Torch asks about it.
    if (!how && ((files.length && !(me.torch && talking && pictures)) || (!files.length && !asks && !talking && (logging || me.fresh || move.step === "show")) || (!me.torch && !ASKS.test(text)))) { setLogging(false); return flows.addWork(text, files, me.torch, facts.field); }
    if (!me.torch) { chat.add({ role: "user", content: text }, { role: "assistant", content: "I can't answer questions here yet, because I'm not connected to Claude. I can still save your work and help you get it verified." }); return ""; }
    if (files.length) { const got = await chat.up.add(files); if (!got.length) return "Those didn't upload. Try again."; void chat.ask(text || "Here's a picture of it.", { talk: true, media: [...chat.up.media, ...got], shots: shotsOf(files) }); return ""; }
    void chat.ask(text, { talk: true, preset: how });
    return "";
  };

  // One saved conversation asked for by its link, or the one you were just in, is there from the first paint.
  const opened = useRef("");
  const empty = !chat.msgs.length && (landed || !initial);
  useLayoutEffect(() => {
    setLanded(true); // eslint-disable-line react-hooks/set-state-in-effect -- what the server sent has been taken in
    if (!initial || opened.current === initial.id) return;
    opened.current = initial.id;
    if (!chat.msgs.length || (q === "" && window.location.search.includes(initial.id) && chat.chatId !== initial.id)) show(initial);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);
  // Arrived with a question (/copilot?q=…): it's asked once, in a conversation of its own.
  const asked = useRef(false);
  useEffect(() => {
    if (!q || asked.current) return;
    // Marked when it's sent, not when it's scheduled: in development React runs an effect twice.
    const s = setTimeout(() => { asked.current = true; startOver(); void say(q, [], preset ?? undefined); }, 0);
    return () => clearTimeout(s);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  useEffect(() => { if (waiting) { const s = setTimeout(() => setGive({ text: waiting, n: 1 }), 0); return () => clearTimeout(s); } }, [waiting]);

  const next = useNext(move, facts);
  const clear = (work = false) => { startOver(); setLogging(work); setHint(""); setListOpen(false); setGive((g) => ({ text: "", n: g.n + 1 })); };
  // "Log work" from anywhere: a new conversation, ready for what they made. /copilot#next: the next step starts straight away.
  const act = useRef({ log: () => {}, fresh: () => {}, next: () => {} });
  useEffect(() => { act.current = { log: () => clear(true), fresh: () => clear(), next: () => { if (["explain", "resume", "sign"].includes(move.step)) { startOver(); next?.chips[0]?.go?.(); } } }; });
  useEffect(() => {
    const on = (e: Event) => { e.preventDefault(); act.current.log(); };
    const hash = () => { if (window.location.hash === LOG_HASH) { act.current.log(); window.history.replaceState(null, "", "/copilot"); } if (window.location.hash === NEXT_HASH) { window.history.replaceState(null, "", "/copilot"); act.current.next(); } };
    const s = setTimeout(hash, 0);
    const keys = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "o") { e.preventDefault(); act.current.fresh(); }
      if (e.key === "Escape") setListOpen(false);
    };
    window.addEventListener(HOME_LOG, on); window.addEventListener("hashchange", hash); window.addEventListener("keydown", keys);
    return () => { clearTimeout(s); window.removeEventListener(HOME_LOG, on); window.removeEventListener("hashchange", hash); window.removeEventListener("keydown", keys); };
  }, []);

  const step = !!flows.talk && flows.talk.stage !== "done", busy = t.working || step || !!flows.sign || !!flows.aim;
  // Torch's next line: when the page opens, and after something finishes. Never in the middle of a talk.
  const [ended, setEnded] = useState(flows.ended), [quiet, setQuiet] = useState(chat.asked);
  if (ended !== flows.ended) { setEnded(flows.ended); setQuiet(chat.asked); }
  const tail = chat.msgs.at(-1);
  const offer = !busy && !logging && quiet === chat.asked && !tail?.talk && !tail?.failed && !(tail?.choice && !tail.choice.picked) && !(chat.msgs.length && ["more", "show"].includes(move.step));
  const title = chat.title || (landed ? "" : initial?.title) || "";
  return (
    <section className="tr" aria-label="Torch" data-new={empty || undefined} data-over={over || undefined} data-busy={busy || undefined}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false); }}
      onDrop={(e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); setOver(false); window.dispatchEvent(new CustomEvent("torch:files", { detail: [...e.dataTransfer.files] })); }}>
      <header className="tr-top">
        <button type="button" className="tr-title" aria-expanded={list} aria-controls="torch-chats" onClick={() => setListOpen((o) => !o)}><h1>{title || "Torch"}</h1><ChevronDown aria-hidden="true" /><span className="sr-only">Your conversations</span></button>
        <button type="button" className="tr-new" onClick={() => clear()} title="New chat (⌘⇧O)"><SquarePen aria-hidden="true" /> New chat</button>
      </header>
      {list && <>
        <button type="button" className="tr-shade" aria-label="Close your conversations" tabIndex={-1} onClick={() => setListOpen(false)} />
        <div id="torch-chats" role="dialog" aria-label="Your conversations" className="tr-list"><ChatRail list={chat.list ?? chats} current={chat.chatId} opening={chat.opening || null}
          onOpen={(id) => { void t.openChat(id).then(() => setListOpen(false)); }} onNew={() => clear()} onRename={(id, n) => void chat.rename(id, n)} onDelete={(id) => void chat.remove(id)} onDeleteAll={() => { if (confirm("Delete all your conversations with Torch? This can't be undone.")) void chat.removeAll(); }} /></div>
      </>}
      {empty ? (
        <div className="tr-open">
          {!logging && (did.length > 0 || news.length > 0) ? <Board first={me.first} did={did} news={news} facts={facts} /> : <Flame size={136} busy={t.working} label="Torch, your agent" />}
          <Opening quiet={!logging && (did.length > 0 || news.length > 0)} move={logging ? { step: "show" } : move} first={me.first} facts={facts} onWay={(eg) => { setHint(eg); setGive((g) => ({ text: "", n: g.n + 1 })); }}
            onStart={(text) => setGive((g) => ({ text, n: g.n + 1 }))} />
          {!logging && !!chats.length && <div className="tr-recent"><p id="torch-recent">Carry on with</p><ul aria-labelledby="torch-recent">{chats.slice(0, 3).map((c) => <li key={c.id}><button type="button" onClick={() => void t.openChat(c.id)}>{c.title || "A conversation"}</button></li>)}</ul></div>}
          {drafts && <div className="tr-drafts">{drafts}</div>}
        </div>
      ) : <Thread className="tr-thread" end={<>{offer && <Next move={move} facts={facts} />}{drafts}</>} />}
      <div className="tr-foot">
        <TorchBox hint={over ? "Drop it here" : hint || (logging || move.step === "show" ? "Say it, or drop a photo, video or 3D model" : "Message Torch, or add a file")} give={give} onSay={say} />
        <div className="tr-fine"><p>Torch is AI and can be wrong. It only acts when you say so. <Link href="/settings#ember">Privacy</Link></p>{chat.remaining !== null && <TorchMeter remaining={chat.remaining} className="inline-flex" />}</div>
      </div>
    </section>
  );
}

/** What Torch says next, and how you'd answer it with a tap. */
function useNext(move: Move, facts: SignFacts) {
  const { flows } = useTorch();
  type Next = { say: string; body?: string; chips: { label: string; href?: string; go?: () => void; quiet?: boolean }[] };
  const choose = goalChoices(facts.student ? "student" : "professional").map((c) => ({ label: c.label, go: () => flows.pickAim(c.kind, c.label) }));
  const of = (m: Move): Next | null => {
    switch (m.step) {
      case "talk": return { say: m.title, body: m.body, chips: [{ label: m.go, href: m.href }] };
      case "resume": return { say: `We stopped partway through ${m.title}. Want to pick it up?`, body: "Everything you said is saved.", chips: [{ label: "Pick it up", go: () => void flows.startTalk({ id: "", title: m.title }, { id: m.id }) }] };
      case "explain": return { say: "Let's talk through your work.", body: `Three questions about “${m.project.title}” and why you did it that way. You get a card you can send.`, chips: [{ label: "Ask me", go: () => void flows.startTalk(m.project, { field: m.field }) }] };
      case "sign": return { say: m.session.step === "ask" ? `Who saw “${m.session.milestone.title}” happen?` : `Did someone see ${m.session.project.title} work?`, body: "Their name on it is what makes other people believe it.", chips: [{ label: "Get it verified", go: () => flows.startSign(m.session, facts) }] };
      case "aim": return { say: "Where do you want this to take you?", body: "I'll line your work up with it. Only you see this.", chips: choose };
      case "opening": return { say: `${m.org} needs what you've had signed.`, body: `“${m.result}” shows ${m.need}${m.more ? ` and ${m.more} more they ask for` : ""}. I wrote the note. You read it and decide.`, chips: [{ label: "Read the note", href: `/opportunities#role-${m.roleId}` }] };
      case "plan": return { say: `You're aiming for ${m.goal}. Want me to find who's asking for work like yours?`, chips: [{ label: "Find them", href: "/opportunities" }] };
      case "week": return { say: `Your one thing this week: ${m.title}`, body: m.how, chips: [{ label: "See the plan", href: "/opportunities" }] };
      case "question": return { say: `Someone asked your record: “${m.question}”`, body: m.missing ? `It couldn't say. What would answer it: ${m.missing}.` : "It couldn't say yet.", chips: [] };
      default: return null;
    }
  };
  return of(move);
}
function NextChips({ chips }: { chips: NonNullable<ReturnType<typeof useNext>>["chips"] }) {
  const main = chips.length === 1 ? "" : undefined; // one thing to do stands out; a choice between several doesn't
  return chips.map((c) => (c.href ? <Link key={c.label} href={c.href} data-next-move={main}>{c.label}</Link> : <button key={c.label} type="button" data-next-move={main} onClick={c.go}>{c.label}</button>));
}

/** At the end of a conversation: the next step, as Torch's next message. */
function Next({ move, facts }: { move: Move; facts: SignFacts }) {
  const n = useNext(move, facts);
  if (!n) return null;
  return <><div className="tc-turn" data-who="torch"><span className="tc-mark" aria-hidden="true"><Ember size={30} /></span><div className="tc-side"><div className="tc-b"><p className="tc-q">{n.say}</p>{n.body && <p className="tc-more">{n.body}</p>}</div></div></div>{n.chips.length > 0 && <Chips label="Answer Torch"><NextChips chips={n.chips} /></Chips>}</>;
}

/** Torch's page opens with what it has already done: the work, what's drafted for it, and who it has spoken to. */
function Board({ first, did, news, facts }: { first: string; did: Did[]; news: News[]; facts: SignFacts }) {
  const { flows } = useTorch(), [at, setAt] = useState(did[0]?.project_id ?? ""), now = did.find((d) => d.project_id === at), left = did.reduce((n, d) => n + toCheck(d), 0);
  const live = news.filter((x) => x.kind === "intro").length;
  return (
    <div className="tw">
      <div className="tw-top"><Flame size={112} className="tw-flame" /><h2>{did.length ? `${first}, I went over ${did.length === 1 ? did[0].title : `${did.length} of your projects`}.` : live ? `${first}, there's news on your introductions.` : `${first}, I found who'd want to see your work.`}</h2>
        <p>{[left ? `${left} ${left === 1 ? "thing" : "things"} to check` : "", live ? `${live} ${live === 1 ? "introduction" : "introductions"} moving` : ""].filter(Boolean).join(", ") || "Nothing needs you right now"}. Nothing goes out until you say so.</p></div>
      {did.length + news.length > 1 && <div className="tw-row" role="group" aria-label="What Torch did">
        {news.map((x) => <Link key={x.id} href={x.href}><i>{x.pic && <Image src={x.pic} alt="" fill unoptimized sizes="5rem" />}</i><span><b>{x.title}</b><em>{x.says}</em></span></Link>)}
        {did.map((d) => <button key={d.project_id} type="button" aria-pressed={d.project_id === at} onClick={() => setAt(d.project_id)}><i>{d.pic && <Image src={d.pic} alt="" fill unoptimized sizes="5rem" />}</i><span><b>{d.title}</b><em>{d.state === "working" ? "Reading it now" : toCheck(d) ? `${toCheck(d)} to check` : d.found.fits?.length ? `Fits ${d.found.fits.length} ${d.found.fits.length === 1 ? "place" : "places"}` : "All done"}</em></span></button>)}
      </div>}
      {now && <TorchDid key={now.project_id} start={now} onSign={(title, d) => flows.startSign({ step: "milestone", project: { id: d.project_id, title: d.title } }, facts, { title, saw: d.found.saw?.name })} onTalk={(d) => flows.talkAbout({ id: d.project_id, title: d.title })} />}
    </div>
  );
}

/** A new conversation: Torch speaks first. */
function Opening({ move, first, facts, onWay, onStart, quiet = false }: { /** Something is already shown above it, so it only offers what's next. */ quiet?: boolean; move: Move; first: string; facts: SignFacts; onWay: (eg: string) => void; onStart: (text: string) => void }) {
  const { chat } = useTorch();
  const n = useNext(move, facts);
  const show = move.step === "show";
  return (
    <div className="tr-hello">
      {!quiet && <><h2>{n ? n.say : show ? `Hi ${first}. What did you make?` : `Hi ${first}. What have you done since?`}</h2>
      <p>{n ? n.body : show ? "Anything counts: a part, a fix, a test, a script. Say it, or drop in a photo or a 3D model." : "Tell me what's new, drop something in, or ask me anything."}</p></>}
      {quiet && n && <p className="tr-then"><b>{n.say}</b> {n.body}</p>}
      <div className="tc-chips" role="group" aria-label={show ? "Ideas to start from" : "Answer Torch"}>
        {n && <NextChips chips={n.chips} />}
        {show && WAYS.slice(0, 3).map((w) => <button key={w.id} type="button" onClick={() => onWay(w.eg)}>{w.q}</button>)}
        {!n && !show && emberActions({ field: facts.field, student: facts.student }).slice(0, 4).map((a) => <button key={a.id} type="button" onClick={() => (a.finish ? onStart(a.text) : void chat.ask(a.text, { talk: true }))}>{a.label}</button>)}
      </div>
    </div>
  );
}
