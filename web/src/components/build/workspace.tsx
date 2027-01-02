"use client";
import { ArrowUp, Check, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { addNote, removeNote, setNote } from "@/lib/build-workspace-actions";
import { ago, nextUp, NOTE_KINDS, type AddKind, type BuildNote } from "@/lib/build-workspace";
import { shareProject } from "@/lib/projects";
import "./build.css";

const KIND: Record<AddKind, { tab: string; ask: string }> = {
  next: { tab: "Next step", ask: "What will you do next?" },
  broke: { tab: "It broke", ask: "What broke, and what you saw" },
  decided: { tab: "I decided", ask: "What you picked, and why" },
  plan: { tab: "The plan", ask: "Something that still has to happen" },
};
const WHY = { next: "", broke: "Nothing is down as next, so here's what's still broken.", plan: "Nothing is down as next, so here's what's left on your plan." } as const;

/** A build as you left it (supabase/build-workspace.sql): one next step, said large, then what's broken, what you decided and
 *  the plan. Only the people building it see it. Ticking something off shows at once; if it doesn't save, it comes back. */
export function Workspace({ project, title, start, last, now, owner }: { project: string; title: string; start: BuildNote[]; /** What they last put on the log. */ last: { text: string; at: number } | null; now: number; owner: boolean }) {
  const router = useRouter(), box = useRef<HTMLInputElement>(null);
  // What the server knows comes in again after a draft is kept (router.refresh).
  const [from, setFrom] = useState(start), [notes, setNotes] = useState(start);
  if (from !== start) { setFrom(start); setNotes(start); }
  const [kind, setKind] = useState<AddKind>(start.some((n) => n.state === "open") ? "broke" : "next"), [text, setText] = useState(""), [bad, setBad] = useState(""), [did, setDid] = useState<BuildNote | null>(null), [logged, setLogged] = useState(false), [busy, go] = useTransition();
  const next = nextUp(notes), open = (k: AddKind) => notes.filter((n) => n.kind === k && n.state === "open" && n.id !== next?.note.id);
  const broke = open("broke"), decided = open("decided"), plan = open("plan").reverse(), finished = notes.filter((n) => n.kind === "plan" && n.state === "done").length;
  const kept = notes.filter((n) => n.kind === "did")[0], lastTime = kept && Date.parse(kept.created_at) > (last?.at ?? 0) ? { text: kept.body, at: Date.parse(kept.created_at) } : last;

  const tick = (n: BuildNote, done: boolean) => {
    const was = notes;
    setBad(""); setNotes((l) => l.map((x) => (x.id === n.id ? { ...x, state: done ? "done" : "open" } : !done && n.kind === "next" && x.kind === "next" && x.state === "open" ? { ...x, state: "dropped" } : x)));
    setDid(done && n.kind !== "decided" ? n : null); setLogged(false);
    go(async () => { const r = await setNote(n.id, done); if (!r.ok) { setNotes(was); setDid(null); setBad(r.message); } });
  };
  const drop = (n: BuildNote) => { const was = notes; setBad(""); setNotes((l) => l.filter((x) => x.id !== n.id)); go(async () => { const r = await removeNote(n.id); if (!r.ok) { setNotes(was); setBad(r.message); } }); };
  const add = () => go(async () => {
    setBad("");
    const r = await addNote(project, kind, text);
    if (!r.ok || !r.note) return setBad(r.message);
    const n = r.note;
    setNotes((l) => [n, ...l.map((x) => (n.kind === "next" && x.kind === "next" && x.state === "open" ? { ...x, state: "dropped" as const } : x))]);
    setText(""); setDid(null); box.current?.focus();
  });
  const log = () => go(async () => { if (!did) return; const r = await shareProject(project, did.kind === "broke" ? `Fixed: ${did.body}` : did.body); if (!r.ok) return setBad(r.message); setLogged(true); router.refresh(); });
  const pick = (k: AddKind) => { setKind(k); box.current?.focus(); };
  useEffect(() => { if (!logged) return; const t = setTimeout(() => setDid(null), 2600); return () => clearTimeout(t); }, [logged]);

  const row = (n: BuildNote, verb: string) => (
    <li key={n.id}>
      <button type="button" className="bw-tick" aria-label={`${verb}: ${n.body}`} onClick={() => tick(n, true)}><Check aria-hidden="true" /></button>
      <span>{n.body}{n.via && <em>{n.via}</em>}</span>
      <button type="button" className="bw-x" aria-label={`Remove: ${n.body}`} onClick={() => drop(n)}><X aria-hidden="true" /></button>
    </li>
  );
  const ask = `Open my build “${title}” and help me with the next step${next ? `: ${next.text}` : ""}. Use what I've already tried and decided.`;
  return (
    <section id="workspace" aria-label="Workspace" className="bw pane">
      <header><h2>{next ? "Pick up here" : "Start here"}</h2><p>Only the people building this see it</p></header>
      {next ? (
        <div className="bw-next" key={next.note.id}>
          <p className="bw-big">{next.text}</p>
          {WHY[next.from] && <p className="bw-why">{WHY[next.from]}</p>}
          <p className="bw-go">
            <button type="button" className="btn-ink" onClick={() => tick(next.note, true)}><Check aria-hidden="true" /> {next.from === "broke" ? "Fixed" : "Done"}</button>
            <Link href={`/copilot?q=${encodeURIComponent(ask)}`}>Work it out with Torch</Link>
            <button type="button" onClick={() => pick("next")}>{next.from === "next" ? "Change it" : "Write a next step"}</button>
          </p>
        </div>
      ) : <p className="bw-big bw-none">{did ? "What's next?" : "Write the next thing you'll do. It'll be waiting when you come back."}</p>}
      {did && <p className="bw-did" role="status"><Check aria-hidden="true" /><span>{logged ? "It's on your log." : <>{did.kind === "broke" ? "Fixed" : "Done"}: {did.body}</>}</span>{!logged && <>{owner && <button type="button" disabled={busy} onClick={log}>Add it to your log</button>}<button type="button" disabled={busy} onClick={() => tick(did, false)}>Undo</button></>}</p>}
      {lastTime && !did && <p className="bw-last"><b>Last time, {ago(lastTime.at, now)}</b> {lastTime.text}</p>}
      {(broke.length > 0 || decided.length > 0 || plan.length > 0) && (
        <div className="bw-rest">
          {broke.length > 0 && <div><h3>Still broken</h3><ul>{broke.map((n) => row(n, "Fixed"))}</ul></div>}
          {plan.length > 0 && <div><h3>Left on the plan{finished > 0 && <small>{finished} done</small>}</h3><ul>{plan.map((n) => row(n, "Done"))}</ul></div>}
          {decided.length > 0 && <div><h3>What you decided</h3><ul data-said="">{decided.map((n) => <li key={n.id}><span>{n.body}{n.via && <em>{n.via}</em>}</span><button type="button" className="bw-x" aria-label={`Remove: ${n.body}`} onClick={() => drop(n)}><X aria-hidden="true" /></button></li>)}</ul></div>}
        </div>
      )}
      <form className="bw-add" onSubmit={(e) => { e.preventDefault(); if (text.trim() && !busy) add(); }}>
        <div role="group" aria-label="What is it?">{NOTE_KINDS.map((k) => <button key={k} type="button" aria-pressed={k === kind} onClick={() => pick(k)}>{KIND[k].tab}</button>)}</div>
        <p><input ref={box} value={text} maxLength={600} aria-label={KIND[kind].ask} placeholder={KIND[kind].ask} onChange={(e) => setText(e.target.value)} /><button type="submit" className="btn-ink" aria-label="Keep it" disabled={busy || !text.trim()}><ArrowUp aria-hidden="true" /></button></p>
      </form>
      {bad && <p role="alert" className="bw-bad">{bad}</p>}
    </section>
  );
}
