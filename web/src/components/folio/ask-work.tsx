"use client";
import { ArrowUp, Square } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { MAX_QUESTION, recordAnswer, signerLine, starters, type BrainAnswer, type BrainFact } from "@/lib/record-brain";
import { evidenceHref } from "@/lib/signed-result";

/** Ask about someone's signed work. Torch answers only from results a person signed (lib/record-brain.ts) and shows which ones;
 *  signed out, the record answers by itself with no AI. `about`: one project, where only its own results count. */
export function AskWork({ member, facts, own, read = false, about, first = "", pictures = {}, onOpen, action }: { member: { id: string; first: string }; facts: BrainFact[]; own: boolean; read?: boolean; about?: { id: string; title: string }; /** A question already asked, from a link. */ first?: string; /** A picture for each project. */ pictures?: Record<string, string>; onOpen?: (project: string) => void; action?: React.ReactNode }) {
  const mine = about ? facts.filter((f) => f.project.id === about.id) : facts;
  const [q, setQ] = useState(first), [asking, setAsking] = useState(""), [bad, setBad] = useState(""), [turns, setTurns] = useState<{ q: string; a: BrainAnswer }[]>([]), stop = useRef<AbortController | null>(null);
  if (!mine.length) return null;
  const last = turns.at(-1), who = member.first || "them", used = (last?.a.uses ?? []).flatMap((id) => facts.find((f) => f.id === id) ?? []);
  const ask = async (question: string) => {
    const t = question.trim();
    if (t.length < 3 || asking) return;
    setBad(""); setQ(""); setAsking(t);
    if (read) { setTurns((x) => [...x, { q: t, a: recordAnswer(member.first, mine, t) }]); setAsking(""); return; }
    const ctl = (stop.current = new AbortController());
    try {
      const r = await fetch(`/api/record/${member.id}/ask`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: about ? `About “${about.title}”: ${t}`.slice(0, MAX_QUESTION) : t, before: turns.slice(-3).map((x) => ({ q: x.q, a: x.a.answer })) }), signal: ctl.signal });
      const v = await r.json().catch(() => null);
      if (!r.ok || !v?.answer) { setBad(v?.message ?? "That didn't go through. Try again."); setQ(t); } else setTurns((x) => [...x, { q: t, a: v as BrainAnswer }]);
    } catch { setQ(t); if (!ctl.signal.aborted) setBad("That didn't go through. Check your connection and try again."); }
    finally { setAsking(""); }
  };
  return (
    <section className="aw" data-one={about ? "" : undefined} aria-label={about ? `Ask about ${about.title}` : "Ask about this work"} id={about ? undefined : "ask"}>
      {!about && <header><h2>{own ? "Your work can answer for you" : `Ask about ${who}'s work`}</h2><p>{own ? "Anyone looking can ask it a question. It answers only from what someone signed." : "It answers only from results a person signed, and shows you which."}</p>{action}</header>}
      <div className="aw-talk">
        <div aria-live="polite">
          {last && !asking && <div className="aw-turn"><p className="aw-q">{last.q}</p><div className="aw-a"><p>{last.a.answer}</p>{last.a.missing && <p className="aw-no">{last.a.missing}</p>}
            {used.length > 0 && <ul>{used.slice(0, 3).map((f) => <li key={f.id}>{!about && pictures[f.project.id] && <button type="button" onClick={() => onOpen?.(f.project.id)} aria-label={`Open ${f.project.title}`}><img src={pictures[f.project.id]} alt="" /></button> /* eslint-disable-line @next/next/no-img-element */}<span><Link prefetch={false} href={evidenceHref(f.id)}>{f.title}</Link>{f.signers[0] && <em>Signed by {signerLine(f.signers[0])}</em>}</span></li>)}</ul>}</div></div>}
          {asking && <div className="aw-turn"><p className="aw-q">{asking}</p><p className="aw-a" role="status">Reading what was signed</p></div>}
          {bad && <p role="alert" className="aw-bad">{bad}</p>}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); void ask(q); }}>
          <input value={q} maxLength={MAX_QUESTION - 80} onChange={(e) => setQ(e.target.value)} aria-label="Your question" placeholder={about ? "Ask how it was tested, or who saw it" : "Have they tested anything under load?"} />
          {asking ? <button type="button" aria-label="Stop" onClick={() => stop.current?.abort()}><Square aria-hidden="true" /></button> : <button type="submit" aria-label="Ask" disabled={q.trim().length < 3}><ArrowUp aria-hidden="true" /></button>}
        </form>
        {!about && !asking && <div className="aw-tips" role="group" aria-label="Questions to ask">{(last?.a.next ?? starters(member.first, mine, own)).slice(0, 4).map((s) => <button key={s} type="button" onClick={() => void ask(s)}>{s}</button>)}</div>}
        {read && !about && <p className="aw-in"><Link href="/login">Log in</Link> to ask Torch anything about it.</p>}
      </div>
    </section>
  );
}
