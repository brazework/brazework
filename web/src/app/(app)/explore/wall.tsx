"use client";
import { ArrowLeft, ArrowRight, BadgeCheck, Search, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Seam } from "@/components/app/seam";
import { WorkLook } from "@/components/app/work-look";
import { Avatar } from "@/components/ui";
import { evidenceHref } from "@/lib/signed-result";
import { sentences, withoutTitle } from "@/lib/in-short";
import { closesIn } from "@/lib/outside";
import { OpenTile } from "@/components/open/open-card";
import type { OpenProject } from "@/lib/open-projects";
import { find, STEM, stemOf, type Findable, type StemId } from "@/lib/stem";
import type { Piece } from "./load";

const EASE = [0.16, 1, 0.3, 1] as const;
const rank = (p: Piece) => (p.looks[0]?.kind === "image" ? 0 : p.looks[0] ? 1 : 2);
const nameOf = (p: Piece) => `${p.owner.first} ${p.owner.last}`.trim() || "A member";

const text = (p: Piece) => [p.title, p.summary, ...p.tags, ...p.signed.flatMap((x) => [x.title, x.detail])].join(" ");
type Item = { kind: "signed"; p: Piece; areas: StemId[] } | { kind: "open"; p: OpenProject; areas: StemId[] };
/** What a search can land on: the work, what it's made with, who made it and who signed it. */
const read = (x: Item): Findable => x.kind === "signed"
  ? { title: x.p.title, people: [nameOf(x.p), ...x.p.signed.flatMap((v) => [v.by, v.role])], things: [...x.p.tools, ...x.p.tags, ...x.areas.map(fieldName)], text: `${text(x.p)} ${x.p.owner.field} ${x.p.owner.headline}` }
  : { title: `${x.p.title} ${x.p.name}`, people: [x.p.maker], things: [...x.p.tools, x.p.field, ...x.areas.map(fieldName)], text: [x.p.what, x.p.line, ...x.p.story.map((v) => v.text)].join(" ") };
const fieldName = (id: StemId) => STEM.find((f) => f.id === id)!.name;
// A tile wall with no holes: the first is large, and the last few are wide by however many cells are left.
const spare = (n: number) => (n > 2 ? (4 - ((n + 3) % 4)) % 4 : n);

export function Wall({ pieces, open: web, me, today, demo }: { pieces: Piece[]; open: OpenProject[]; me: string; today: string; /** This copy runs on test accounts, so nothing signed here is a real person's word. */ demo: boolean }) {
  const sp = useSearchParams();
  const calm = useReducedMotion();
  const [q, setQ] = useState(() => sp.get("q") ?? sp.get("topic") ?? sp.get("tool") ?? "");
  const pushed = useRef(false);
  const area = STEM.find((f) => f.id === sp.get("field")) ?? null, only = sp.get("signed") === "1";
  const all: Item[] = useMemo(() => [
    // Ones you can see at a glance go first: a photo, then a video, then words. Never by person.
    ...pieces.map((p): Item => ({ kind: "signed", p, areas: stemOf(text(p), p.tools.join(" ")) })).sort((a, b) => rank(a.p as Piece) - rank(b.p as Piece)),
    ...web.map((p): Item => ({ kind: "open", p, areas: p.areas })),
  ], [pieces, web]);
  const inView = all.filter((x) => (!area || x.areas.includes(area.id)) && (!only || x.kind === "signed"));
  const { found, close: near } = find(inView, read, q);
  const list = found.flatMap((x) => (x.kind === "signed" ? [x.p] : [])), tiles = found.flatMap((x) => (x.kind === "open" ? [x.p] : []));
  const at = list.findIndex((p) => p.id === sp.get("p"));
  const put = (set: Record<string, string | null>, push = false) => {
    const url = new URL(window.location.href);
    for (const [k, v] of Object.entries(set)) if (v) url.searchParams.set(k, v); else url.searchParams.delete(k);
    window.history[push ? "pushState" : "replaceState"](null, "", url);
  };
  const go = (id: string | null, push: boolean) => put({ p: id }, push);
  const open = (id: string) => { pushed.current = true; go(id, true); };
  const shut = () => { if (pushed.current) { pushed.current = false; window.history.back(); } else go(null, false); };
  const type = (v: string) => { setQ(v); put({ q: v.trim() || null, topic: null, tool: null }); };

  if (!pieces.length && !web.length) return (
    <div className="ex-none"><BadgeCheck aria-hidden="true" /><b>No signed projects to show yet</b><p>When someone signs a result and its owner keeps it public, the project shows up here. Yours could be the first.</p><Link href="/projects" className="btn-ink">Go to your projects</Link></div>
  );
  const big = list.length === 1 || list.length > 3, wide = spare(tiles.length);
  const signed = list.length > 0 && (
    <section key="signed" aria-labelledby="ex-signed"><h2 id="ex-signed" className="ex-h">Signed on Brazework</h2><p>Someone who saw each one work put their name on it. Open any signature and check it.{demo && " These are test accounts, so the people here are made up."}</p>
      <ul className="ex-wall">
        <AnimatePresence mode="popLayout" initial={false}>
          {list.map((p, i) => { const look = p.looks[0], what = sentences(withoutTitle(p.title, p.summary))[0] ?? ""; return (
            <motion.li key={p.id} layout={calm ? false : "position"} initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.4, ease: EASE }} data-first={(big && i === 0) || undefined} data-words={!look || undefined}>
              {look && <div className="ex-work" onClick={() => open(p.id)}><WorkLook look={look} alt={p.title} wide={i === 0} /></div>}
              <div className={`ex-card ${look ? "glass-over" : "pane"}`}>
                <p className="ex-mark"><BadgeCheck aria-hidden="true" /> Signed{demo && <em>Demo</em>}</p>
                <h3><button type="button" onClick={() => open(p.id)}>{p.title}</button></h3>
                {what && <p className="ex-what">{what}</p>}
                <Seam title={p.signed[0].title} by={p.signed[0].by} role={p.signed[0].role} href={`/v/${p.signed[0].id}`} byHref={p.signed[0].byHref} />
                <p className="ex-by"><Avatar first={p.owner.first} last={p.owner.last} size={24} src={p.owner.photo} /> <span>{nameOf(p)}</span><Link prefetch={false} href={evidenceHref(p.signed[0].id)}>Check this signature<span className="sr-only">: {p.signed[0].title}</span></Link></p>
              </div>
            </motion.li>
          ); })}
        </AnimatePresence>
      </ul>
    </section>
  );
  const fromWeb = tiles.length > 0 && (
    <section key="web" aria-labelledby="ex-web"><h2 id="ex-web" className="ex-h">Open projects, from the web</h2><p>Public work we liked, credited to the people who made it. Nobody signed these on Brazework.</p>
      <div className="ot-wall">{tiles.map((p, i) => <OpenTile key={p.slug} p={p} big={i === 0 && tiles.length > 2} wide={i >= tiles.length - wide} />)}</div>
    </section>
  );
  return (
    <>
      <div className="ex-bar">
        <label className="ex-find"><Search aria-hidden="true" /><span className="sr-only">Search all work</span><input type="search" value={q} onChange={(e) => type(e.target.value)} placeholder="A part, a skill, a person, or say it your way" /></label>
        <div className="ex-only" role="group" aria-label="Which work"><button type="button" aria-pressed={!only} onClick={() => put({ signed: null })}>All work</button><button type="button" aria-pressed={only} onClick={() => put({ signed: "1" })}><BadgeCheck aria-hidden="true" /> Signed only</button></div>
      </div>
      <div className="ex-fields" role="group" aria-label="Field">
        <button type="button" aria-pressed={!area} onClick={() => put({ field: null })}>Everything</button>
        {STEM.map((f) => <button key={f.id} type="button" aria-pressed={area?.id === f.id} onClick={() => put({ field: f.id })}>{f.name}</button>)}
      </div>
      <p className="sr-only" role="status">{near ? `Nothing matches all of that. ${found.length} close` : found.length === 1 ? "1 project" : `${found.length} projects`}</p>
      {near && <p className="ex-near"><b>Nothing here matches all of that.</b> This is the closest work.</p>}
      {!found.length && <div className="ex-none"><b>{q.trim() ? "Nothing close to that yet" : `No signed work${area ? ` in ${area.name.toLowerCase().replace(/\bai\b/, "AI")}` : ""} yet`}</b><p>{q.trim() ? "Try fewer words, or look in every field." : "Log something you built and ask someone who saw it to sign. Yours could be the first."}</p><button type="button" className="btn-ink" onClick={() => { setQ(""); put({ q: null, topic: null, tool: null, field: q.trim() ? null : area?.id ?? null, signed: null }); }}>{q.trim() ? "Show everything" : "Show open projects too"}</button></div>}
      {/* Signed work leads as soon as there's enough of it to look at. */}
      <div className="ex-all">{list.length >= 3 || !tiles.length ? [signed, fromWeb] : [fromWeb, signed]}</div>
      {at >= 0 && <Viewer today={today} p={list[at]} mine={list[at].owner.id === me} place={`${at + 1} of ${list.length}`} onClose={shut}
        onPrev={at > 0 ? () => go(list[at - 1].id, false) : undefined} onNext={at < list.length - 1 ? () => go(list[at + 1].id, false) : undefined} />}
    </>
  );
}

/** One project, up close: the work on a dark ground, and beside it what was signed and by whom. Arrows go to the next. */
function Viewer({ p, today, mine, place, onClose, onPrev, onNext }: { p: Piece; today: string; mine: boolean; place: string; onClose: () => void; onPrev?: () => void; onNext?: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [pick, setPick] = useState({ id: p.id, n: 0 });
  const n = pick.id === p.id ? pick.n : 0;
  useEffect(() => { const d = box.current; if (d && !d.open) d.showModal(); return () => d?.close(); }, []);
  const keys = (e: React.KeyboardEvent) => {
    if ((e.target as HTMLElement).closest("input, video, [data-model-viewer]")) return;
    if (e.key === "ArrowRight") onNext?.(); else if (e.key === "ArrowLeft") onPrev?.();
  };
  return (
    <dialog ref={box} className="xv" aria-label={p.title} onCancel={(e) => { e.preventDefault(); onClose(); }} onKeyDown={keys}>
      <div className="xv-stage" key={`${p.id}-${n}`}>
        {p.looks[n] ? <WorkLook look={p.looks[n]} alt={p.title} live wide /> : <p className="ex-says">{p.signed[0].title}</p>}
      </div>
      <div className="xv-tools">
        <button type="button" onClick={onPrev} disabled={!onPrev} aria-label="Previous project"><ArrowLeft aria-hidden="true" /></button><span>{place}</span>
        <button type="button" onClick={onNext} disabled={!onNext} aria-label="Next project"><ArrowRight aria-hidden="true" /></button>
        <button type="button" onClick={onClose} aria-label="Close"><X aria-hidden="true" /></button>
      </div>
      {p.looks.length > 1 && <div className="xv-looks" role="group" aria-label="More of this project">{p.looks.map((l, i) => <button key={l.src} type="button" aria-pressed={i === n} onClick={() => setPick({ id: p.id, n: i })}>{l.kind === "model" ? "3D part" : l.kind === "video" ? "Video" : `Photo ${p.looks.slice(0, i + 1).filter((x) => x.kind === "image").length}`}</button>)}</div>}
      <div className="xv-side" key={p.id}>
        <Link href={`/u/${p.owner.id}`} className="xv-who"><Avatar first={p.owner.first} last={p.owner.last} size={40} src={p.owner.photo} /><span><b>{nameOf(p)}</b>{p.owner.headline && <i>{p.owner.headline}</i>}</span></Link>
        <h2>{p.title}</h2>
        {p.summary && <p className="xv-sum">{p.summary}</p>}
        <h3>What was signed</h3>
        <ul className="xv-signed">
          {p.signed.map((s) => (
            <li key={s.id}><BadgeCheck aria-hidden="true" /><div><b>{s.title}</b>{s.detail && <p>{s.detail}</p>}<p className="xv-sign">Signed by {s.byHref ? <Link href={s.byHref}>{s.by}</Link> : s.by}{s.role && `, ${s.role}`}{s.on && ` · ${s.on}`}</p><Link href={evidenceHref(s.id)} target="_blank">Check this signature</Link></div></li>
          ))}
        </ul>
        {p.fits.length > 0 && <><h3>Work like this fits</h3><ul className="xv-fits">{p.fits.map((f) => <li key={f.ref}><a href={f.url} target="_blank" rel="noopener noreferrer nofollow">{f.title}</a><span>{f.by}. {closesIn(f.closes, today)}</span></li>)}</ul></>}
        {p.tools.length > 0 && <><h3>Built with</h3><p className="xv-with">{p.tools.join(", ")}</p></>}
        <div className="xv-go"><Link href={`/projects/${p.id}`} className="btn-ink">{mine ? "Open your project" : "See how it was built"} <ArrowRight aria-hidden="true" /></Link>{!mine && <Link href={`/copilot?q=${encodeURIComponent(`Help me build something like “${p.title}”${p.tools.length ? ` (built with ${p.tools.slice(0, 4).join(", ")})` : ""}, aimed at my own goal. Lay out the steps, the parts and tools, what each step would prove, and what to log and get signed along the way. Then offer to start it as a project on my record, with this plan as its first update and a note that the plan was drafted with Torch, so what I build and explain myself stays separate from what the AI wrote.`)}`} className="btn-ink xv-build">Build one like this</Link>}</div>
      </div>
    </dialog>
  );
}
