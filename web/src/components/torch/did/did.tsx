"use client";
import { ArrowRight, ArrowUp, Check, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { localDay } from "@/lib/local-day";
import { answerQuestion, keepResult, putAway, readNow, torchDid, undoResult, undoWriteup, useWriteup as saveWriteup, type Did } from "@/lib/torch-work-actions";
import "./did.css";

const plainOut = (href: string) => (href.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer nofollow" });
/** How many things on it still want a yes or no. */
export const toCheck = (d: Did) => (d.state !== "ready" ? 0 : Number(!!d.found.writeup && !isUsed(d, "writeup") && d.found.writeup !== d.now) + Number(!!d.found.result && !isUsed(d, "result")) + Number(!!d.found.question && !isUsed(d, "question")));
const isUsed = (d: Did, k: "writeup" | "result" | "question") => !!d.used[k] && d.used[k] !== "open";

/** What Torch got done on one piece of work: every part is a draft you use, change or leave, and can take back. */
export function TorchDid({ start, project, onSign, onTalk, onGone, onReady }: { onReady?: (el: HTMLElement) => void; start?: Did; /** Look it up, or wait for it to be ready. */ project?: string; onSign?: (title: string, d: Did) => void; onTalk?: (d: Did) => void; onGone?: () => void }) {
  const id = start?.project_id ?? project ?? "";
  const [d, setD] = useState<Did | null>(start ?? null), [away, setAway] = useState(false), [why, setWhy] = useState(""), [look, setLook] = useState(0);
  const waiting = !d || d.state === "working";
  // Being read right now, or about to be: look again until it's there, then stop.
  useEffect(() => {
    if (!waiting || look > 24) return;
    let live = true;
    const t = setTimeout(async () => { const x = (await torchDid(id).catch(() => []))[0]; if (!live) return; if (x) setD(x); setLook((n) => n + 1); }, look ? 2500 : 700);
    return () => { live = false; clearTimeout(t); };
  }, [waiting, look, id]);
  // Read while they waited: the page goes to the top of it, once.
  const el = useRef<HTMLDivElement>(null), told = useRef(!waiting);
  useEffect(() => { if (waiting || told.current) return; told.current = true; if (el.current) onReady?.(el.current); }, [waiting, onReady]);
  const [busy, go] = useTransition();
  const again = () => go(async () => { setWhy(""); const r = await readNow(id); if (r.did) setD(r.did); setWhy(r.why); });
  if (away || (!d && look > 6)) return null;
  if (waiting && look > 24) return <p className="td-wait">That&apos;s taking a while. {why || "It'll be here when it's done."}</p>;
  if (waiting || !d) return <div className="td td-busy" role="status"><span className="td-pic">{d?.pic && <Image src={d.pic} alt="" fill unoptimized sizes="20rem" />}<i aria-hidden="true" /></span><p>Reading {d ? d.title : "your work"}<span>Your words, your photos and your files. Then I&apos;ll draft what&apos;s next.</span></p></div>;
  if (d.state === "failed" || !d.found.question) return <div className="td td-busy"><p>I couldn&apos;t finish reading {d.title}.<span>{why || "Nothing on it changed."}</span></p><button type="button" disabled={busy} onClick={again}>{busy ? "Reading" : "Read it again"}</button></div>;
  const f = d.found;
  return (
    <div className="td-box" ref={el}><article className="td" data-plain={d.pic ? undefined : ""} aria-label={`What Torch drafted for ${d.title}`}>
      {d.pic && <Link href={`/projects/${id}`} className="td-pic"><Image src={d.pic} alt={`Photo of ${d.title}`} fill unoptimized sizes="(min-width: 60rem) 26rem, 100vw" /><b className="glass-over">{d.title}</b></Link>}
      <div className="td-in">
        <button type="button" className="td-x" aria-label={`Put away what Torch drafted for ${d.title}`} onClick={() => { setAway(true); void putAway(id); onGone?.(); }}><X aria-hidden="true" /></button>
        {f.writeup && f.writeup !== d.now && <Writeup d={d} />}
        {f.result && <Result d={d} onSign={onSign} />}
        {f.question && !isUsed(d, "question") && <Question d={d} />}
        {!!f.fits?.length && <section><h3>Where it fits</h3><ul className="td-fits">{f.fits.map((x) => <li key={x.ref}><a href={x.url} {...plainOut(x.url)}>{x.title}</a><span>{x.by}. {x.why}</span></li>)}</ul></section>}
        {onTalk && <p className="td-more"><button type="button" onClick={() => onTalk(d)}>Ask me three questions about it <ArrowRight aria-hidden="true" /></button></p>}
      </div>
    </article></div>
  );
}

function Writeup({ d }: { d: Did }) {
  const [text, setText] = useState(d.found.writeup!), [name, setName] = useState(d.found.name ?? ""), [edit, setEdit] = useState(false), [was, setWas] = useState<string | null>(null), [done, setDone] = useState(isUsed(d, "writeup")), [bad, setBad] = useState(""), [busy, go] = useTransition();
  const use = () => go(async () => { setBad(""); const r = await saveWriteup(d.project_id, text, name); if (!r.ok) return setBad(r.message); setWas(r.undo ?? ""); setDone(true); setEdit(false); });
  const undo = () => go(async () => { const r = await undoWriteup(d.project_id, was ?? ""); if (r.ok) { setDone(false); setWas(null); } else setBad(r.message); });
  if (done) return <Kept>Your write-up is on the project.{was !== null && <button type="button" disabled={busy} onClick={undo}>Undo</button>}</Kept>;
  return <section><h3>I tidied your write-up</h3>{d.found.name && (edit ? <input className="td-name" value={name} maxLength={120} aria-label="What to call it" onChange={(e) => setName(e.target.value)} /> : <p className="td-called">{name}</p>)}{edit ? <textarea autoFocus rows={5} maxLength={600} value={text} aria-label="The write-up" onChange={(e) => setText(e.target.value)} /> : <p className="td-words">{text}</p>}
    <p className="td-go"><button type="button" data-main="" disabled={busy || text.trim().length < 3} onClick={use}>{busy ? "Saving" : "Use this"}</button>{!edit && <button type="button" onClick={() => setEdit(true)}>Change it</button>}</p>{bad && <p role="alert">{bad}</p>}</section>;
}
function Result({ d, onSign }: { d: Did; onSign?: (title: string, d: Did) => void }) {
  const r = d.found.result!, saw = d.found.saw, [id, setId] = useState(""), [done, setDone] = useState(isUsed(d, "result")), [bad, setBad] = useState(""), [busy, go] = useTransition();
  const keep = () => go(async () => { setBad(""); const k = await keepResult(d.project_id, r.title, localDay()); if (!k.ok || !k.id) return setBad(k.message); setId(k.id); setDone(true); });
  const undo = () => go(async () => { const k = await undoResult(d.project_id, id); if (k.ok) { setDone(false); setId(""); } else setBad(k.message); });
  if (done) return <Kept><>“{r.title}” is ready to be signed. <Link href={`/projects/${d.project_id}#milestones`}>Ask someone</Link></>{id && <button type="button" disabled={busy} onClick={undo}>Undo</button>}</Kept>;
  return <section><h3>Worth getting signed</h3><p className="td-result"><i aria-hidden="true" /><span><b>{r.title}</b>{r.detail}</span></p>
    <p className="td-go"><button type="button" data-main="" disabled={busy} onClick={onSign ? () => onSign(r.title, d) : keep}>{busy ? "Saving" : saw ? `Ask ${saw.name} to sign it` : "Get it verified"}</button><span>{onSign ? "Nothing is saved or sent until you say so." : "It's saved for you only. You check the ask before it goes."}</span></p>{bad && <p role="alert">{bad}</p>}</section>;
}
function Question({ d }: { d: Did }) {
  const [text, setText] = useState(""), [done, setDone] = useState(false), [bad, setBad] = useState(""), [busy, go] = useTransition();
  if (done) return <Kept>Your answer is in the project&apos;s write-up.</Kept>;
  return <section><h3>What&apos;s missing</h3><p className="td-words">{d.found.question}</p>
    <form onSubmit={(e) => { e.preventDefault(); go(async () => { setBad(""); const r = await answerQuestion(d.project_id, text); if (r.ok) setDone(true); else setBad(r.message); }); }}><input value={text} maxLength={1200} onChange={(e) => setText(e.target.value)} aria-label="Your answer" placeholder="Answer in your own words" /><button type="submit" aria-label="Add your answer" disabled={busy || text.trim().length < 3}><ArrowUp aria-hidden="true" /></button></form>{bad && <p role="alert">{bad}</p>}</section>;
}
const Kept = ({ children }: { children: React.ReactNode }) => <p className="td-kept" role="status"><Check aria-hidden="true" /><span>{children}</span></p>;

/** Ask Torch to read a project that it hasn't, or that has changed. */
export function ReadThis({ project, start }: { project: string; start: Did | null }) {
  const [d, setD] = useState(start), [why, setWhy] = useState(""), [busy, go] = useTransition();
  if (d) return <TorchDid key={d.started_at + d.state} start={d} />;
  return <div className="td-ask"><p><b>Have Torch go over this</b><span>{why || "It tidies the write-up, finds the result worth signing, says what's missing and where this fits. You check all of it."}</span></p><button type="button" disabled={busy} onClick={() => go(async () => { const r = await readNow(project); setD(r.did); setWhy(r.why); })}>{busy ? "Reading it" : "Go over it"}</button></div>;
}
