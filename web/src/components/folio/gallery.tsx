"use client";
import { ArrowLeft, ArrowRight, Camera, Check, GripVertical, Plus, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Scrub } from "@/app/(app)/feed/scrub";
import type { Take } from "@/app/(app)/feed/takes";
import { Seam } from "@/components/app/seam";
import { WorkLook } from "@/components/app/work-look";
import { LostFile } from "@/components/work/lost-file";
import { WorkCover } from "@/components/work/cover";
import { inShort, same, sentences, withoutTitle, worthAsking } from "@/lib/in-short";
import { LOG_OPEN } from "@/lib/log-box";
import type { Arranged } from "@/lib/portfolio";
import { savePortfolio } from "@/lib/portfolio-actions";
import { updateProjectFields } from "@/lib/projects";
import type { BrainFact } from "@/lib/record-brain";
import { evidenceHref } from "@/lib/signed-result";
import { AskWork } from "./ask-work";
import type { Build, Moment } from "./builds";
import "@/components/open/open.css";
import "./gallery.css";

export type Piece = Build & { takes: Take[]; moments: Moment[]; /** What it shows, by name. */ does: string[]; /** The owner's own: what's open that it fits. */ fits?: { title: string; by: string; url: string }[]; /** Checked with GitHub: theirs, and it landed. Never called signed. */ backed?: { id: string; title: string; url: string; what: string; approved: string }[] };
const log = (detail: { project?: string; files?: File[] }) => window.dispatchEvent(new CustomEvent(LOG_OPEN, { cancelable: true, detail }));
/** What to say under the name of work with no photo: their own next sentence, or the result it had. */
const lineOf = (p: Piece) => (sentences(withoutTitle(p.title, p.summary)).find((x) => !x.toLowerCase().includes(p.title.toLowerCase())) ?? p.signed.find((r) => !same(r.title, p.title))?.title ?? "").slice(0, 170);
/** How wide each piece after the first sits, out of twelve: rows lean one way, then the other, and always fill. */
const spans = (n: number): number[] => { const out: number[] = []; let left = n, turn = 0; while (left > 0) { const row = left === 1 ? [12] : left === 3 ? [4, 4, 4] : left === 2 || left === 4 || turn % 2 === 0 ? (turn % 4 === 0 ? [7, 5] : [5, 7]) : [4, 4, 4]; out.push(...row); left -= row.length; turn++; } return out; };

/** Someone's work as a wall of the things themselves. A piece opens in place, grown from its own tile, and goes back to it. The
 *  person and their best piece open the page together. The owner moves pieces, edits their words and drops files on them right here. */
export function Gallery({ who, pieces, facts, own, open = true, read = false, arranged, head }: {
  who: { id: string; first: string }; pieces: Piece[]; facts: BrainFact[]; own: boolean; /** Signed in: projects have their own page. */ open?: boolean; read?: boolean; arranged?: Arranged; head: React.ReactNode;
}) {
  const [order, setOrder] = useState<string[] | null>(null), [at, setAt] = useState<string | null>(null), [move, setMove] = useState(false), [drag, setDrag] = useState(""), [note, setNote] = useState("");
  const wall = useRef<HTMLElement>(null), from = useRef<DOMRect | null>(null);
  const list = order ? [...order.flatMap((id) => pieces.find((p) => p.id === id) ?? []), ...pieces.filter((p) => !order.includes(p.id))] : pieces;
  const now = list.find((p) => p.id === at);
  const tileOf = (id: string) => wall.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`) ?? null;
  const show = useCallback((id: string) => { from.current = wall.current?.querySelector(`[data-id="${CSS.escape(id)}"]`)?.getBoundingClientRect() ?? null; setAt(id); window.history.replaceState(window.history.state, "", `#work-${id}`); }, []);
  // A link straight to one piece opens it.
  useEffect(() => { const id = /^#work-([\w-]+)$/.exec(window.location.hash)?.[1]; if (!id) return; const t = setTimeout(() => show(id), 60); return () => clearTimeout(t); }, [show]);
  const saveOrder = async (ids: string[]) => {
    const was = order; setOrder(ids); setNote("");
    if (!arranged) return;
    const r = await savePortfolio({ ...arranged, lead: ids });
    if (r.ok) setNote("Saved"); else { setOrder(was); setNote(r.message || "That didn't save. Try again."); }
  };
  const put = (id: string, by: number) => { const ids = list.map((p) => p.id), i = ids.indexOf(id), j = Math.max(0, Math.min(ids.length - 1, i + by)); if (i === j) return; ids.splice(i, 1); ids.splice(j, 0, id); void saveOrder(ids); };
  const rest = spans(list.length - 1);
  const tile = (p: Piece, i: number, size: number | "lead") => <Tile key={p.id} p={p} size={size} own={own} gone={at === p.id} move={move} dragging={drag === p.id}
    onOpen={() => show(p.id)} onDrag={() => setDrag(p.id)} onOver={() => { if (!drag || drag === p.id) return; const ids = list.map((x) => x.id), a = ids.indexOf(drag); ids.splice(a, 1); ids.splice(i, 0, drag); setOrder(ids); }} onEnd={() => { if (drag) void saveOrder(list.map((x) => x.id)); setDrag(""); }} onStep={(by) => put(p.id, by)} last={i === list.length - 1} first={i === 0} />;
  return (
    <section className="ga" aria-label="Work" id="projects" data-tour="projects-tab" ref={wall} data-n={list.length} data-move={move || undefined}>
      <div className="ga-first" data-bare={!list[0]?.looks.length || undefined}>
        <div className="ga-me">{head}</div>
        {list[0] ? <ul>{tile(list[0], 0, "lead")}</ul> : own && <button type="button" className="ga-start" onClick={() => log({})}><Plus aria-hidden="true" /><b>Put your first piece here</b><span>A photo, a video, a file, code, a link. Whatever you have.</span></button>}
      </div>
      {(list.length > 1 || (own && list.length > 0)) && <header className="ga-bar"><h2>{list.length > 1 ? "More of the work" : ""}</h2>{note && <p role="status">{note}</p>}{move && <p>Drag a piece, or use its arrows. The first one opens your page.</p>}
        {own && arranged && list.length > 1 && <button type="button" aria-pressed={move} onClick={() => { setMove(!move); setNote(""); }}>{move ? "Done" : "Move work around"}</button>}{own && !move && <button type="button" onClick={() => log({})}><Plus aria-hidden="true" /> Add work</button>}</header>}
      {list.length > 1 && <ul className="ga-story">{list.slice(1).map((p, i) => tile(p, i + 1, rest[i]))}</ul>}
      {now && <Opened key={now.id} p={now} who={who} own={own} open={open} read={read} facts={facts} from={from} back={() => tileOf(now.id)} next={list.length > 1 ? (by) => { const i = list.findIndex((x) => x.id === now.id), n = list[(i + by + list.length) % list.length]; from.current = null; setAt(n.id); window.history.replaceState(window.history.state, "", `#work-${n.id}`); } : undefined}
        onClose={() => { setAt(null); window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search); }} />}
    </section>
  );
}

function Tile({ p, size, own, gone, move, dragging, first, last, onOpen, onDrag, onOver, onEnd, onStep }: { p: Piece; /** The one that opens the page, or how much of the row it takes. */ size: number | "lead"; own: boolean; gone: boolean; move: boolean; dragging: boolean; first: boolean; last: boolean; onOpen: () => void; onDrag: () => void; onOver: () => void; onEnd: () => void; onStep: (by: number) => void }) {
  const [over, setOver] = useState(false), [lost, setLost] = useState(false), r = p.signed[0], lead = size === "lead", look = lost ? undefined : p.looks[0], line = lineOf(p), files = (e: React.DragEvent) => own && !move && e.dataTransfer.types.includes("Files");
  const file = Number(/project-files\/(\d+)$/.exec(p.looks[0]?.src ?? "")?.[1]);
  const state = p.backed?.length ? "Backed by GitHub" : p.hidden ? "Only you can see this" : "";
  const words = <div className={lead && look ? "ga-say glass-over" : "ga-say"}>
    <h3>{p.title}</h3>{line && <p>{line}</p>}
    {r ? <Seam title={same(r.title, p.title) ? "" : r.title} by={r.by} role={lead ? r.role : ""} href={evidenceHref(r.id)} /> : p.waiting[0] ? <p className="ga-wait"><i aria-hidden="true" /><span>{!same(p.waiting[0].title, p.title) && <b>{p.waiting[0].title}</b>}Waiting for a signature</span></p> : state && <em>{state}</em>}
    {p.signed.length > 1 && <em data-ok="">{p.signed.length - 1} more signed</em>}
  </div>;
  return (
    <li className="ga-t" data-id={p.id} data-lead={lead || undefined} style={lead ? undefined : { "--w": size } as React.CSSProperties} data-w={size} data-gone={gone || undefined} data-over={over || undefined} data-drag={dragging || undefined} data-bare={!look || undefined}
      draggable={move || undefined} onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", p.id); onDrag(); }} onDragEnd={onEnd} onDragEnter={() => { if (move) onOver(); }}
      onDragOver={(e) => { if (move) e.preventDefault(); if (files(e)) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }} onDrop={(e) => { if (move) e.preventDefault(); if (files(e)) { e.preventDefault(); setOver(false); log({ project: p.id, files: [...e.dataTransfer.files] }); } }}>
      {(look || lead) && <span className="ga-pic" inert>{look ? <WorkLook look={look} alt="" under={<WorkCover title="" seed={p.title} />} onLost={() => setLost(true)} /> : <WorkCover title="" seed={p.title} />}</span>}
      {words}
      {move ? <span className="ga-step"><GripVertical aria-hidden="true" /><button type="button" disabled={first} aria-label={`Move ${p.title} earlier`} onClick={() => onStep(-1)}><ArrowLeft aria-hidden="true" /></button><button type="button" disabled={last} aria-label={`Move ${p.title} later`} onClick={() => onStep(1)}><ArrowRight aria-hidden="true" /></button></span>
        : <button type="button" className="ga-open" aria-haspopup="dialog" aria-label={`Open ${p.title}`} onClick={onOpen} />}
      {own && !move && !look && <span className="ga-photo">{lost && file ? <LostFile project={p.id} id={file} /> : <button type="button" className={lead ? "glass-over" : undefined} onClick={() => log({ project: p.id })}><Camera aria-hidden="true" /> Add a photo or video</button>}</span>}
      {over && <span className="ga-drop" aria-hidden="true">Add to this</span>}
    </li>
  );
}

const EASE = "cubic-bezier(0.2, 0.85, 0.2, 1)";
/** One piece, opened from its tile: turn it, slide through its versions, read what broke and what fixed it, check who signed, ask. */
function Opened({ p, who, own, open, read, facts, from, back, next, onClose }: { p: Piece; who: { id: string; first: string }; own: boolean; open: boolean; read: boolean; facts: BrainFact[]; from: React.RefObject<DOMRect | null>; back: () => HTMLElement | null; next?: (by: number) => void; onClose: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null), stage = useRef<HTMLDivElement>(null), closing = useRef(false);
  const slide = p.takes.length > 1, [n, setN] = useState(0), [words, setWords] = useState(withoutTitle(p.title, p.summary)), [edit, setEdit] = useState(false), [note, setNote] = useState("");
  const look = p.looks[n] ?? p.looks[0], parts = inShort(words), told = [...p.moments].filter((m) => m.kind === "update" && m.text).slice(-4);
  // Grown from the tile, and back into it: one move, on the picture only.
  const fly = useCallback((a: DOMRect | null, out: boolean) => {
    const el = stage.current, calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!el || !a || calm) return Promise.resolve();
    const b = el.getBoundingClientRect(), small = { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`, borderRadius: "1.5rem" }, full = { transform: "none", borderRadius: "1.5rem" };
    return el.animate(out ? [full, small] : [small, full], { duration: out ? 320 : 460, easing: EASE }).finished.then(() => undefined, () => undefined);
  }, []);
  useEffect(() => { const d = dlg.current; if (d && !d.open) { d.showModal(); void fly(from.current, false); } }, [fly, from]);
  const close = async () => { if (closing.current) return; closing.current = true; dlg.current?.setAttribute("data-out", ""); await fly(back()?.getBoundingClientRect() ?? null, true); dlg.current?.close(); };
  const save = async () => { setEdit(false); if (words.trim() === withoutTitle(p.title, p.summary)) return; setNote("Saving"); const r = await updateProjectFields(p.id, { summary: words.trim().slice(0, 600) }); setNote(r.ok ? "Saved" : r.message); };
  return (
    <dialog ref={dlg} className="gx" aria-label={p.title} onClose={onClose} onCancel={(e) => { e.preventDefault(); void close(); }} onClick={(e) => { if (e.target === e.currentTarget) void close(); }}
      onKeyDown={(e) => { if (!next || (e.target as Element).closest("input, textarea")) return; if (e.key === "ArrowRight") next(1); if (e.key === "ArrowLeft") next(-1); }}>
      <div className="gx-in">
        <div className="gx-left">
          <div className="gx-stage" ref={stage} data-kind={look?.kind ?? "none"}>{slide ? <Scrub takes={p.takes} at={p.takes.at(-1)!.post} alt={p.title} /> : look ? <WorkLook key={look.src} look={look} alt={p.title} live /> : <WorkCover title={p.title} line={lineOf(p)} big />}</div>
          {!slide && p.looks.length > 1 && <div className="gx-more" role="group" aria-label="More of this">{p.looks.map((l, i) => <button key={l.src} type="button" aria-pressed={i === n} aria-label={`Show ${l.kind === "file" ? l.name : `${l.kind} ${i + 1}`}`} onClick={() => setN(i)}><span inert><WorkLook look={l} alt="" /></span></button>)}</div>}
          {told.length > 1 && <ol className="gx-told" aria-label="How it went">{told.map((m) => <li key={m.id}><span>{m.when.replace(/, \d{4}$/, "")}</span><p>{sentences(m.text)[0]}</p></li>)}</ol>}
        </div>
        <div className="gx-say">
          <h2>{open ? <Link href={`/projects/${p.id}`}>{p.title}</Link> : p.title}</h2>
          {edit ? <><textarea aria-label="What it is, what broke, and how you fixed it" autoFocus value={words} maxLength={600} onChange={(e) => setWords(e.target.value)} onBlur={() => void save()} /><p className="gx-tip">Say what broke, how you fixed it, and what happened then.</p></>
            : parts.length ? <dl>{parts.map((x) => <div key={x.kind}><dt>{x.kind === "broke" ? "What broke" : x.kind === "fix" ? "The fix" : "The result"}</dt><dd>{x.text}</dd></div>)}</dl>
            : words ? <p className="gx-words">{words}</p> : own ? null : <p className="gx-words">{who.first || "They"} hasn&apos;t written about this one yet.</p>}
          {own && !edit && <p className="gx-edit"><button type="button" onClick={() => { setNote(""); setEdit(true); }}>{words ? "Edit the words" : "Say what it is"}</button>{note && <span role="status">{note === "Saved" && <Check aria-hidden="true" />}{note}</span>}</p>}
          {p.signed.length > 0 ? <div className="gx-signed">{p.signed.slice(0, 3).map((r) => <Seam key={r.id} title={r.title} detail={r.detail} by={r.by} role={[r.role, r.on].filter(Boolean).join(", ")} href={evidenceHref(r.id)} />)}</div>
            : <p className="gx-wait"><i aria-hidden="true" /><span><b>{p.waiting[0]?.title ?? "Not signed yet"}</b>{p.waiting.length ? "Waiting for a signature" : own ? "Someone who saw it work can sign for it." : "Nobody has signed for this one."}</span></p>}
          {!!p.backed?.length && <ul className="gx-backed" aria-label="Checked with GitHub">{p.backed.slice(0, 4).map((x) => <li key={x.id}><b>{x.title}</b><a href={x.url} target="_blank" rel="noopener noreferrer" data-backed>Backed by GitHub · {x.what}{x.approved && ` · ${x.approved}`}</a></li>)}</ul>}
          {p.tools.length > 0 && <p className="gx-made">Made with {p.tools.slice(0, 7).join(", ")}</p>}
          <AskWork member={who} facts={facts} own={own} read={read} about={{ id: p.id, title: p.title }} />
          {!own && <details className="gx-ask"><summary>Worth asking {who.first || "them"}</summary><ol>{worthAsking(p.title, words, p.signed).map((x) => <li key={x}>{x}</li>)}</ol></details>}
          {!!p.fits?.length && <div className="gx-fits"><h3>Where this could take you</h3><ul>{p.fits.map((f) => <li key={f.title}><a href={f.url} target="_blank" rel="noopener noreferrer nofollow">{f.title}</a><span>{f.by}</span></li>)}</ul></div>}
          <div className="gx-go">
            {own && !p.signed.length && <Link className="gx-main" href={`/projects/${p.id}${p.waiting.length ? "" : "?ask=1"}#milestones`}>{p.waiting.length ? "See who you asked" : "Ask someone to sign"}</Link>}
            {own && <button type="button" onClick={() => { void close().then(() => log({ project: p.id })); }}>Add to it</button>}
            {open ? <Link className={own ? undefined : "gx-main"} href={`/projects/${p.id}`}>See the whole project <ArrowRight aria-hidden="true" /></Link> : <Link className="gx-main" href={`/u/${who.id}`}>Message {who.first || "them"}</Link>}
          </div>
        </div>
      </div>
      <div className="gx-nav">{next && <><button type="button" aria-label="The one before" onClick={() => next(-1)}><ArrowLeft aria-hidden="true" /></button><button type="button" aria-label="The next one" onClick={() => next(1)}><ArrowRight aria-hidden="true" /></button></>}<button type="button" aria-label="Close" onClick={() => void close()}><X aria-hidden="true" /></button></div>
    </dialog>
  );
}
