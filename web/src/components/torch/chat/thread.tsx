"use client";
import { WorkVideo } from "@/components/work/work-video";
import { motion, useReducedMotion } from "motion/react";
import { ArrowDown, Box, Check, CircleSlash, Copy, FileText, Hourglass, Loader2, Pencil, RotateCcw, ThumbsDown, ThumbsUp, TriangleAlert, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChoiceButtons } from "@/components/copilot/choices";
import { LinkCards } from "@/components/copilot/link-cards";
import { EmberReply, Rich, Thinking } from "@/components/copilot/reply";
import { WorkTrail } from "@/components/copilot/work-trail";
import { Ember } from "@/components/ember/ember";
import { TorchDid } from "@/components/torch/did/did";
import { FieldOptions } from "@/components/torch/field-options";
import { ReceiptCard } from "@/components/torch/views";
import { TOOL_LABEL } from "@/lib/copilot-agent";
import { rateAnswer } from "@/lib/copilot-chats";
import { forgeLinks } from "@/lib/copilot-text";
import { CARD_LABEL, type CardOutcome } from "@/lib/ember-thread";
import { cn } from "@/lib/forge";
import { localDay } from "@/lib/local-day";
import { saidResults } from "@/lib/said-results";
import { canRedo, replacedCards } from "@/lib/torch-chat";
import { jobCard, jobFor, jobTrail } from "@/lib/torch-jobs";
import type { View } from "@/lib/torch/actions";
import type { Spot } from "@/lib/torch/rules";
import { said } from "@/lib/torch/say";
import type { Shot } from "@/lib/torch/work-shots";
import { endsAsking, workCard, workTrail } from "@/lib/work-trail";
import { useTorch } from "./provider";
import type { Msg } from "./use-chat";
import { isEmail, relation } from "./use-flows";
import "./chat.css";

// The conversation itself (2026-12-31): Torch on the left, you on the right, and everything that happens between you in
// the same thread: photos and 3D parts, what Torch looked up, cards to approve, its three questions, the finished card,
// and asking someone to sign. Torch's page and the box on other pages both draw this.

const EASE = [0.16, 1, 0.3, 1] as const;

/** One turn: whose it is, and what it holds. Torch's mark sits by its first line only. */
function Turn({ who, mark = false, mood = "idle", wide = false, children, ...rest }: { who: "torch" | "me"; mark?: boolean; mood?: "idle" | "thinking"; wide?: boolean; children: React.ReactNode } & React.ComponentProps<"div">) {
  const still = useReducedMotion();
  const { "aria-label": label, ...more } = rest as { "aria-label"?: string; "data-testid"?: string };
  return (
    <motion.div className="tc-turn" data-who={who} data-wide={wide || undefined} role={label ? "article" : undefined} aria-label={label} {...more}
      initial={still ? false : { opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.45, ease: EASE }}>
      {who === "torch" && <span className="tc-mark" aria-hidden="true">{mark && <Ember size={30} mood={mood} />}</span>}
      <div className="tc-side">{children}</div>
    </motion.div>
  );
}
const Said = ({ text }: { text: string }) => <div className="tc-b"><Rich text={text} /></div>;

/** A photo or a video, at a size worth looking at; a 3D part by its name. `spot`: the part of it Torch is asking about. */
type Seen = Omit<Shot, "title"> & { raw?: File };
function Media({ s, spot = null }: { s: Seen; spot?: Spot | null }) {
  if (s.kind === "model") return <p className="tc-part"><Box aria-hidden="true" /><span>{s.name}</span></p>;
  return (
    <figure className="tc-media" data-kind={s.kind}>
      {s.kind === "image" ? <Photo src={s.src} alt={s.name} box={spot?.box ?? null} />
        : <WorkVideo src={s.src} alt={s.name} live frame />}
    </figure>
  );
}
function Photo({ src, alt, box }: { src: string; alt: string; box: Spot["box"] | null }) {
  const [ratio, setRatio] = useState(4 / 3);
  const [l, t, r, b] = box ?? [0, 0, 1, 1];
  const near = box ? Math.min(2.4, Math.max(1, 0.66 / Math.max(r - l, b - t))) : 1;
  const to = near > 1 ? `translate(${50 - near * ((l + r) / 2) * 100}%, ${50 - near * ((t + b) / 2) * 100}%) scale(${near})` : "none";
  const size = (el: HTMLImageElement) => { if (el.naturalWidth && el.naturalHeight) setRatio(el.naturalWidth / el.naturalHeight); };
  return (
    <div className="tc-photo" style={{ aspectRatio: Math.min(2.2, Math.max(0.75, ratio)) }}>
      <div className="tc-zoom" style={{ transform: to }}>
        {src.startsWith("blob:")
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={src} alt={alt} ref={(el) => { if (el?.complete && el.naturalWidth && Math.abs(el.naturalWidth / el.naturalHeight - ratio) > 0.01) size(el); }} onLoad={(e) => size(e.currentTarget)} />
          : <Image src={src} alt={alt} width={1000} height={750} sizes="(min-width: 768px) 480px, 80vw" onLoad={(e) => size(e.currentTarget)} />}
        {box && <span className="tc-spot" aria-hidden="true" style={{ left: `${l * 100}%`, top: `${t * 100}%`, width: `${(r - l) * 100}%`, height: `${(b - t) * 100}%`, borderWidth: 2 / near }} />}
      </div>
    </div>
  );
}

export function Thread({ className, end, compact = false }: { className?: string; /** What Torch offers next, after the last message. */ end?: React.ReactNode; compact?: boolean }) {
  const { chat, flows } = useTorch();
  const { msgs, done, busy, error } = chat;
  const box = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null), stick = useRef(true), top = useRef(0);
  const [away, setAway] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  // Stays with the newest words while you're at the bottom; scroll up to read and it leaves you there.
  const down = useCallback((smooth = false) => { const el = box.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant" }); }, []);
  useEffect(() => {
    if (!inner.current || !box.current) return;
    const ro = new ResizeObserver(() => { if (stick.current) down(); });
    ro.observe(inner.current); ro.observe(box.current);
    return () => ro.disconnect();
  }, [down]);
  // Anything you say brings the end back into view, and so does anything that starts happening because of it.
  const said = `${chat.asked}-${chat.chatId}-${flows.talk?.sent ?? ""}-${flows.talk?.stage ?? ""}-${flows.sign?.stage ?? ""}`;
  useEffect(() => { stick.current = true; down(); }, [said, down]);

  const gone = replacedCards(msgs.map((m) => m.proposals), done);
  const last = msgs.at(-1), waiting = last?.role === "assistant" && last.choice && !last.choice.picked ? last.choice : null;
  const redo = !busy && canRedo(msgs, done) && !last?.talk && !msgs.at(-2)?.work && !!last?.tools;
  return (
    <div className={cn("tc", className)} data-compact={compact || undefined}>
      <div ref={box} className="tc-scroll" tabIndex={0} role="log" aria-label="Conversation with Torch" aria-live="off"
        onScroll={(e) => { const el = e.currentTarget, gap = el.scrollHeight - el.scrollTop - el.clientHeight; if (gap < 60) stick.current = true; else if (el.scrollTop < top.current - 4) stick.current = false; top.current = el.scrollTop; setAway(gap > 260 && !stick.current); }}>
        <div ref={inner} className="tc-list">
          {msgs.map((m, i) => {
            const mark = msgs[i - 1]?.role !== "assistant" || msgs[i - 1]?.talk !== undefined, isLast = i === msgs.length - 1;
            if (m.talk !== undefined && m.role === "assistant") return <Talk key={m.key} m={m} before={msgs.slice(0, i).findLast((x) => x.role === "user")?.content ?? ""} last={isLast} />;
            if (m.role === "assistant" && m.work) return <div key={m.key} className="contents"><Turn who="torch" mark={mark}><Said text={m.content} /></Turn><Handed work={m.work} after={msgs.slice(i + 1).some((x) => x.talk !== undefined && x.work === m.work)} top={(el) => { stick.current = false; box.current?.scrollTo({ top: el.offsetTop - 90, behavior: "smooth" }); }} /></div>;
            if (m.role === "assistant") return <Answer key={m.key} m={m} q={msgs[i - 1]?.role === "user" ? msgs[i - 1].content : ""} mark={mark} live={busy && isLast} gone={gone} redo={redo && isLast} compact={compact} />;
            if (m.follow && !m.content) return <p key={m.key} className="tc-note">Confirmed. Carrying on…</p>;
            if (editing !== null && redo && i === msgs.length - 2) return <EditAsk key={m.key} value={editing} onChange={setEditing} onCancel={() => setEditing(null)} onAsk={() => { const q = editing; setEditing(null); void chat.ask(q, { base: msgs.slice(0, -2), talk: !compact }); }} />;
            return <Mine key={m.key} m={m} onEdit={redo && i === msgs.length - 2 ? () => setEditing(m.content) : undefined} />;
          })}
          {flows.saving && <Turn who="torch" mark mood="thinking"><div className="tc-b tc-busy" role="status"><Thinking label={flows.saving} /> {flows.saving}…</div></Turn>}
          {/* Torch is waiting on an answer: the ones it offered, as buttons. */}
          {!busy && waiting && <div className="tc-under"><ChoiceButtons options={waiting.options} onPick={(o) => void chat.ask(o, { tapped: o, carry: chat.follows > 0, talk: !compact })} typeHint="type your own" /></div>}
          {/* No free follow-up was left after a confirmed card: carry on for a credit. */}
          {!busy && chat.carryPaid.length > 0 && <Chips label="Carry on"><button type="button" onClick={() => void chat.ask(`Carry on: ${chat.carryPaid.join("; then ")}`, { talk: !compact })}>Carry on: {chat.carryPaid.join("; then ")}</button></Chips>}
          {chat.notice && <p className="tc-note">{chat.notice}</p>}
          {!busy && !waiting && !flows.sign && !flows.aim && last?.role === "assistant" && !!last.next?.length && <Chips label="Suggested next">{last.next.map((n) => <button key={n} type="button" onClick={() => void chat.ask(n, { talk: !compact })}>{n}</button>)}</Chips>}
          <SignPart />
          {last?.failed && !busy && !flows.saving && <p role="alert" className="tc-note tc-bad">{error || "That didn't go through."} {last.content && last.failed.trim() && <button type="button" onClick={chat.retry}>Try again</button>}</p>}
          {end}
        </div>
      </div>
      {away && <button type="button" className="tc-latest" aria-label="Jump to the latest" title="Jump to the latest" onClick={() => { stick.current = true; down(true); }}><ArrowDown aria-hidden="true" /></button>}
    </div>
  );
}

/** Answers you can tap instead of typing. */
export function Chips({ label, children }: { label: string; children: React.ReactNode }) { return <div className="tc-under"><div className="tc-chips" role="group" aria-label={label}>{children}</div></div>; }

function Mine({ m, onEdit }: { m: Msg; onEdit?: () => void }) {
  const { flows: { shots, shotFor } } = useTorch();
  const here = m.shots?.length ? m.shots : null, saved = m.work ? shots[m.work] : null;
  useEffect(() => { if (m.work && !here) shotFor(m.work); }, [m.work, here, shotFor]);
  const show: Seen[] = here ?? (saved ? [saved] : []);
  return (
    <Turn who="me" aria-label="You">
      {show.length > 0 && <div className="tc-shots" data-n={Math.min(show.length, 2)}>{show.slice(0, 4).map((s) => <Media key={s.src} s={s} />)}</div>}
      {m.content && <div className="tc-b"><p className="whitespace-pre-wrap wrap-anywhere">{m.content}</p></div>}
      {onEdit && <div className="tc-tools"><button type="button" onClick={onEdit}><Pencil aria-hidden="true" /> Edit</button></div>}
    </Turn>
  );
}

/** Work they handed over: what Torch makes of it, in the conversation, each part to use or leave. */
function Handed({ work, after, top }: { /** Its drafts have just arrived: start reading from the top. */ top: (el: HTMLElement) => void; work: string; /** They've gone on to the three questions. */ after: boolean }) {
  const { flows } = useTorch();
  return <Turn who="torch" wide aria-label="What Torch made of it"><TorchDid project={work} onReady={top} onSign={flows.facts ? (title, d) => flows.startSign({ step: "milestone", project: { id: d.project_id, title: d.title } }, flows.facts!, { title, saw: d.found.saw?.name }) : undefined} onTalk={after || flows.talk ? undefined : (d) => flows.talkAbout({ id: d.project_id, title: d.title })} /></Turn>;
}

function Answer({ m: was, q, mark, live, gone, redo, compact }: { m: Msg; q: string; mark: boolean; live: boolean; gone: Set<string>; redo: boolean; compact: boolean }) {
  const { chat } = useTorch();
  const { done, msgs } = chat;
  const old = was.proposals?.filter((p) => gone.has(p.id)) ?? [];
  const m = old.length ? { ...was, proposals: was.proposals!.filter((p) => !gone.has(p.id)), segments: was.segments?.filter((s) => s.type === "text" || !gone.has(s.proposal.id)) } : was;
  const cards = m.proposals ?? [], card = workCard(cards), job = jobFor(q), ends = job && jobCard(job, cards);
  const trail = job && m.tools ? jobTrail(job, { live, tools: m.tools, proposals: cards, outcome: ends ? done[ends.id] : undefined, text: m.content })
    : m.reads ? workTrail({ q, live, files: m.files ?? 0, reads: m.reads, tools: m.tools ?? [], proposals: cards, outcome: card && done[card.id], asked: m.choice ? !m.choice.picked : endsAsking(m.content) }) : null;
  const doing = live && !m.content && m.tools?.length ? TOOL_LABEL[m.tools.at(-1)!]?.doing ?? "Looking it up" : "";
  const looked = [...new Set((m.tools ?? []).filter((t) => !t.startsWith("propose_")).map((t) => TOOL_LABEL[t]?.done).filter(Boolean))];
  return (
    <Turn who="torch" mark={mark} mood={live ? "thinking" : "idle"} wide aria-label="Torch's answer">
      {trail && <div className="tc-trail"><WorkTrail trail={trail} live={live} /></div>}
      {live && !m.content && !cards.length && <div className="tc-b tc-busy" role="status"><Thinking label="Torch is thinking" /> {doing && `${doing}…`}</div>}
      <div className="tc-reply" aria-live={live ? "polite" : undefined} aria-busy={live || undefined}>
        <EmberReply text={m.content} proposals={cards} segments={m.segments} live={live} bubble="tc-b" inline cardProps={{ onOutcome: chat.onOutcome }} />
      </div>
      {!live && m.content && <LinkCards paths={forgeLinks(m.content)} />}
      {old.length > 0 && <p className="tc-note">This draft is updated further down.</p>}
      {m.outcomes?.length ? <SavedCards outcomes={m.outcomes} /> : null}
      {!live && m.content && m.tools && (
        <div className="tc-tools">
          {!trail && looked.length > 0 && <span>Checked {looked.join(", ").toLowerCase()}</span>}
          <CopyButton text={m.content} />
          {redo && <button type="button" onClick={() => void chat.ask(q, { base: msgs.slice(0, -2), talk: !compact })} title="Asks the same thing again. Uses 1 of today's asks."><RotateCcw aria-hidden="true" /> Try again</button>}
          <Rate question={q} answer={m.content} tools={m.tools} />
        </div>
      )}
    </Turn>
  );
}

// ---------- the three questions, as they were asked and answered ----------

const DONE: Record<string, string> = {
  holds_up: "That's your card. You explained all of it. It says what you did, in your words, and only you can send it.",
  partly_confirmed: "That's your card. You explained part of it well, and the card lists that part. Only you can send it.",
  not_confirmed: "No card this time. I couldn't get a clear enough answer to write one. That's about this one talk, not about you.",
  not_judged: "Saved. I couldn't judge this one, so a person at Brazework will read it. You can keep going in the meantime.",
};
function Talk({ m, before, last }: { m: Msg; before: string; last: boolean }) {
  const { flows } = useTorch();
  const { views, viewFor, shots, talk, resumeTalk } = flows;
  const live = talk?.key === m.key ? talk : null, v: View | null = m.talk ? views[m.talk] ?? null : null, gone = !!m.talk && views[m.talk] === null && !live;
  useEffect(() => { if (m.talk) viewFor(m.talk); }, [m.talk, viewFor]);
  // Left partway, and nothing else is going on: it carries on from here.
  const free = !talk && !flows.sign && !flows.aim && !!v && !v.result;
  const pick = useRef(resumeTalk);
  useEffect(() => { pick.current = resumeTalk; });
  useEffect(() => { if (free && v) pick.current(m, v); }, [free, v, m]);

  if (gone) return <Turn who="torch" mark><Said text="We talked through a piece of work here. It's since been taken down." /></Turn>;
  if (m.talk && !v && !live) return <Turn who="torch" mark mood="thinking"><div className="tc-b tc-busy" role="status"><Thinking label="Opening it" /></div></Turn>;
  const told = v?.artifacts.find((a) => a.kind === "description")?.text ?? "";
  // What they'd already said when they added it is in the bubble above, so it isn't said twice.
  const words = (told.startsWith(before) && before ? told.slice(before.length) : told).trim();
  const stage = live?.stage ?? (v?.result ? "done" : "ask"), busy = live?.busy ?? "";
  const turns = v?.turns.filter((t) => t.kind !== "intro" && t.kind !== "closing") ?? [], lastQ = turns.findLast((t) => t.speaker === "torch");
  const shot = m.work ? shots[m.work] : null, spot = stage === "ask" && !busy ? v?.spot ?? null : null;
  const file = live?.files.length ? null : shot;
  // What they've just sent, until it comes back saved.
  const sent = live?.sent ?? "", part = (before && sent.startsWith(before) ? sent.slice(before.length) : sent).trim();
  const fresh = part && !words.includes(part) && turns.at(-1)?.body !== part ? part : "";
  return (
    <>
      {((stage === "tell" && (!busy || fresh)) || words) && <Turn who="torch" mark><Said text="What problem were you solving here, and what did you do?" /></Turn>}
      {stage === "tell" && live && !busy && !live.field && <div className="tc-under"><label className="tc-pick">What field is it in? <select value={live.field} onChange={(e) => flows.setField(e.target.value)}><FieldOptions /></select></label></div>}
      {words && <Turn who="me" aria-label="You"><div className="tc-b"><p className="whitespace-pre-wrap wrap-anywhere">{words}</p></div></Turn>}
      {turns.map((t, i) => {
        if (t.speaker === "person") return <Turn key={t.seq} who="me" aria-label="You"><div className="tc-b"><p className="whitespace-pre-wrap wrap-anywhere">{t.body}</p></div></Turn>;
        const n = turns.slice(0, i + 1).filter((x) => x.kind === "question").length;
        const { heard, ask } = said(t.body), now = t === lastQ && stage === "ask" && !busy;
        const first = i === 0 && v!.files.read.length ? `I looked at ${v!.files.read.join(" and ")}.` : "";
        return (
          <Turn key={t.seq} who="torch" mark={turns[i - 1]?.speaker !== "torch"} data-testid={now ? "torch-question" : undefined}>
            {now && spot && shot && <Media s={shot} spot={spot} />}
            <div className="tc-b">
              {(heard || first) && <p className="tc-heard">{heard || first}</p>}
              <p className="tc-q">{ask}</p>
              <p className="tc-count">{t.kind === "question" ? `Question ${n} of 3` : "One more on that"}</p>
            </div>
          </Turn>
        );
      })}
      {fresh && <Turn who="me" aria-label="You"><div className="tc-b"><p className="whitespace-pre-wrap wrap-anywhere">{fresh}</p></div></Turn>}
      {busy && (
        <Turn who="torch" mark mood="thinking">
          {live!.seen.length > 0 && busy === "Working out what to ask" && file && <Media s={file} spot={live!.seen[live!.at]?.spot ?? null} />}
          <div className="tc-b">
            {live!.seen.length > 0 && busy === "Working out what to ask" && <ul className="tc-seen" aria-label="What Torch found">{live!.seen.slice(0, live!.at + 1).map((f, i) => <li key={f.text} data-now={i === live!.at || undefined}>{f.text}</li>)}</ul>}
            <p className="tc-busy" role="status"><Thinking label={busy} /> {busy}…</p>
          </div>
        </Turn>
      )}
      {!busy && stage === "private" && v && <>
        <Turn who="torch" mark><Said text={`Before I read it: this looks private. ${v.artifacts.flatMap((a) => (a.decision === "none" ? a.leaks : [])).slice(0, 3).map((l) => `“${l.text}”: ${l.why}`).join(" ")} Take it out, and I'll carry on.`} /></Turn>
        {!v.artifacts.some((a) => a.decision === "none" && a.leaks.some((l) => l.level === "block")) && <Chips label="Answer Torch"><button type="button" onClick={() => void flows.settle("kept")}>It&apos;s fine to share</button></Chips>}
      </>}
      {!busy && live && stage === "ready" && <><Turn who="torch" mark><Said text="I've got it. Ready to talk through three parts of it?" /></Turn><Chips label="Answer Torch"><button type="button" onClick={flows.begin}>Ask me</button></Chips></>}
      {!busy && live && stage === "stuck" && <Chips label="Answer Torch"><button type="button" onClick={() => void flows.answer(turns.at(-1)?.body ?? "")}>Your answer is saved. Next question</button></Chips>}
      {!busy && live && stage === "closing" && live.error && <Chips label="Answer Torch"><button type="button" onClick={flows.card}>Make my card</button></Chips>}
      {live?.error && <p role="alert" className="tc-note tc-bad">{live.error}</p>}
      {!busy && live && stage === "tell" && <div className="tc-under"><p className="tc-fine">{live.secret ? "Confidential: no files are sent, and I check your words for private details." : "Only you see this until you share it."} <button type="button" onClick={flows.skipTalk}>Skip the questions</button></p></div>}
      {stage === "done" && v && (
        <Turn who="torch" mark wide>
          <Said text={DONE[v.result ?? ""] ?? DONE.not_judged} />
          {v.receipt && v.result !== "not_confirmed" && <div className="tc-card"><ReceiptCard bare receipt={v.receipt} result={v.result} /><Link href={`/work/receipts/${v.id}`} className="tc-open">Open it and send it</Link></div>}
        </Turn>
      )}
      {stage === "done" && v && last && m.work && flows.facts && !flows.sign && <>
        <Turn who="torch" mark><Said text="Now the part I can't do: someone who saw it work puts their name on it." /></Turn>
        <Chips label="Answer Torch"><button type="button" data-next-move="" onClick={() => flows.startSign({ step: "milestone", project: { id: m.work!, title: v.title } }, { ...flows.facts!, told: saidResults([...turns.filter((t) => t.speaker === "person").map((t) => t.body), told]) })}>Get it verified</button></Chips>
      </>}
    </>
  );
}

// ---------- asking someone to sign ----------

function SignPart() {
  const { chat: { up }, flows } = useTorch();
  const s = flows.sign;
  if (!s) return null;
  const shot = flows.shots[s.project.id], off = !!s.busy || up.sending !== null;
  const bad = s.error || up.error;
  return (
    <section aria-label="Getting it signed" className="contents">
      {s.stage === "what" && s.told.length > 0 && <Chips label="From what you told Torch">{s.told.map((t) => <button key={t} type="button" onClick={() => flows.tookWhat(t)}>{t}</button>)}</Chips>}
      {s.stage === "proof" && <Chips label="Ways to show it">{shot && shot.kind !== "model" && !up.media.length && <button type="button" disabled={off} onClick={() => void flows.pictureMine()}>Use the picture on the project</button>}<button type="button" data-quiet="" disabled={off} onClick={() => void flows.keepSign()}>{s.draft ? "Not now" : "No proof yet. Save it as a draft"}</button></Chips>}
      {s.stage === "who" && <Chips label="Who to ask">{!s.draft && s.clubs.map((c) => <button key={c.id} type="button" onClick={() => flows.tookWho({ club: c })}>{c.name}</button>)}<button type="button" data-quiet="" disabled={off} onClick={() => void flows.keepSign()}>{s.draft ? "Not now" : "Save it and ask later"}</button></Chips>}
      {s.stage === "how" && <Chips label="How they know your work">{["professor", "ta", "pi", "manager", "mentor", "other"].map((id) => <button key={id} type="button" onClick={() => flows.tookHow(id)}>{relation(id).replace(/^./, (c) => c.toUpperCase())}</button>)}</Chips>}
      {s.stage === "check" && (
        <Turn who="torch" wide>
          <form className="tc-card tc-send" aria-label="Ask someone to sign" onSubmit={(e) => { e.preventDefault(); void flows.sendSign(); }}>
            {shot && shot.kind !== "video" && <Media s={shot} />}
            <h3>{s.title}</h3>
            <dl>
              <div><dt>Project</dt><dd>{s.project.title}</dd></div>
              <div><dt>{s.club ? "Verified by" : "Signed by"}</dt><dd>{s.club ? s.club.name : `${s.email}, ${relation(s.how)}`}</dd></div>
              <div><dt>Proof</dt><dd>{s.link || (up.media.length ? up.media.map((m) => m.name).join(", ") : "Already attached")}</dd></div>
              {!s.draft && <div><dt><label htmlFor="sign-date">When</label></dt><dd><input id="sign-date" type="date" value={s.date || localDay()} max={localDay()} onChange={(e) => flows.putSign({ date: e.target.value })} /></dd></div>}
            </dl>
            <div className="tc-act"><button type="submit" className="tc-go" disabled={off}>{s.busy && <Loader2 className="animate-spin" aria-hidden="true" />}{s.club ? `Send to ${s.club.name}` : isEmail(s.email) ? "Ask them to sign" : "Send it"}</button><button type="button" disabled={off} onClick={() => void flows.keepSign()}>Not yet</button></div>
            <p>{s.club ? "Its officers see it with your proof." : "One email, with your proof. No account needed."} Nothing goes out until you press the button.</p>
          </form>
        </Turn>
      )}
      {(s.busy || up.sending !== null) && s.stage !== "check" && <Turn who="torch" mark mood="thinking"><div className="tc-b tc-busy" role="status"><Thinking label={s.busy || "Adding it"} /> {s.busy || "Adding it"}…</div></Turn>}
      {bad && <p role="alert" className="tc-note tc-bad">{bad}</p>}
    </section>
  );
}

// ---------- small things under a message ----------

function EditAsk({ value, onChange, onCancel, onAsk }: { value: string; onChange: (v: string) => void; onCancel: () => void; onAsk: () => void }) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (value.trim()) onAsk(); }} className="tc-edit">
      <textarea autoFocus aria-label="Your question" value={value} maxLength={4000} rows={Math.min(8, 2 + Math.floor(value.length / 70))} onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onCancel(); } if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (value.trim()) onAsk(); } }} />
      <div><span>Replaces the answer below. Uses 1 of today&apos;s asks.</span><button type="button" onClick={onCancel}>Cancel</button><button type="submit" className="tc-go" disabled={!value.trim()}>Ask again</button></div>
    </form>
  );
}

// A saved chat's cards, as they ended. They're a record, not buttons, so nothing is confirmed twice.
const STATE = { confirmed: [Check, "Done"], dismissed: [CircleSlash, "Dismissed"], failed: [TriangleAlert, "Didn't go through"], open: [Hourglass, "Not answered"] } as const;
function SavedCards({ outcomes }: { outcomes: CardOutcome[] }) {
  return (
    <ul aria-label="Drafted in this chat" className="tc-saved">{outcomes.map((o, i) => {
      const [Icon, word] = STATE[o.state] ?? [FileText, ""];
      return <li key={`${o.label}-${i}`} data-s={o.state}><Icon aria-hidden="true" /><b>{o.label?.trim() || CARD_LABEL[o.kind].replace(/^(a|an) /, "").replace(/^./, (c) => c.toUpperCase())}</b><span>{word}</span></li>;
    })}</ul>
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
  if (state === "sent") return <span role="status">Thanks, that helps Torch improve</span>;
  return (
    <>
      <button type="button" disabled={pending} onClick={() => void send("up")} aria-label="Good answer"><ThumbsUp aria-hidden="true" /></button>
      <button type="button" disabled={pending} onClick={() => setState((s) => (s === "down" ? "idle" : "down"))} aria-label="Bad answer" aria-expanded={state === "down"}><ThumbsDown aria-hidden="true" /></button>
      {state === "down" && (
        <div role="dialog" aria-label="What went wrong?" className="tc-rate">
          <div className="flex items-center justify-between"><b className="text-sm font-medium text-text">What went wrong?</b><button type="button" onClick={() => setState("idle")} aria-label="Close"><X aria-hidden="true" /></button></div>
          <div className="mt-2 flex flex-wrap gap-1.5">{REASONS.map((r) => <button key={r} type="button" data-chip="" onClick={() => setReason(r === reason ? "" : r)} aria-pressed={r === reason}>{r}</button>)}</div>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} rows={2} aria-label="Anything else?" placeholder="Anything else? (optional)" className="field-well mt-2 w-full resize-none rounded-lg px-3 py-2 text-sm outline-none" />
          <p className="mt-1 text-[max(12px,0.75rem)] leading-snug text-muted">Sends this question and answer to the Brazework team, nothing else from the chat.</p>
          <button type="button" data-send="" disabled={pending || (!reason && !note.trim())} onClick={() => void send("down")}>Send</button>
        </div>
      )}
    </>
  );
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" onClick={() => { void navigator.clipboard?.writeText(text.replace(/\*\*/g, "")).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }); }}>{done ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} {done ? "Copied" : "Copy"}</button>;
}
