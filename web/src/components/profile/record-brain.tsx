"use client";
import { ArrowUp, ArrowUpRight, ChevronDown, Square } from "lucide-react";
import Link from "next/link";
import { ForgeBrain } from "@/components/app/forge-brain";
import { useId, useMemo, useRef, useState } from "react";
import { Ember } from "@/components/ember/ember";
import { Seal } from "@/components/app/verified-seal";
import { BOX, placeBrain } from "@/lib/brain-shape";
import { cn } from "@/lib/forge";
import { initials } from "@/lib/proof-graph";
import { MAX_QUESTION, recordAnswer, signerLine, starters, type BrainAnswer, type BrainFact } from "@/lib/record-brain";
import { signedOn } from "@/lib/signed-result";
import "./brain.css";

// A record you can question (lib/record-brain.ts). The picture is the record: every lit point is a signed
// result, and the people around it are who signed. Ask, and the points the answer came from light up,
// with each result under the answer one tap from its signature. `mode` "read" is for someone signed out:
// the same questions, answered by the record itself, without Torch.

type Props = { member: { id: string; first: string }; facts: BrainFact[]; own: boolean; mode?: "ask" | "read"; initialQuestion?: string; headline: string; recent?: number; action?: React.ReactNode; list?: React.ReactNode };
type Turn = { q: string; a: BrainAnswer };


export function RecordBrain({ member, facts, own, mode = "ask", initialQuestion = "", headline, recent = 0, action, list }: Props) {
  const place = useMemo(() => placeBrain(facts), [facts]);
  const byId = useMemo(() => new Map(facts.map((f) => [f.id, f])), [facts]);
  const [q, setQ] = useState(initialQuestion);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [asking, setAsking] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const stop = useRef<AbortController | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const title = useId();
  const first = member.first || "This member";
  const last = turns[turns.length - 1];
  const ready = starters(member.first, facts, own);

  const ask = async (question: string) => {
    const text = question.trim();
    if (text.length < 3 || asking) return;
    setError(""); setOpen(null); setQ(""); setAsking(text);
    if (mode === "read") { setTurns((t) => [...t, { q: text, a: recordAnswer(member.first, facts, text) }]); setAsking(""); return; }
    const ctl = (stop.current = new AbortController());
    try {
      const r = await fetch(`/api/record/${member.id}/ask`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: text, before: turns.slice(-3).map((t) => ({ q: t.q, a: t.a.answer })) }), signal: ctl.signal });
      const v = await r.json().catch(() => null);
      if (!r.ok || !v?.answer) { setError(v?.message ?? "That didn't go through. Try again."); setQ(text); }
      else setTurns((t) => [...t, { q: text, a: v as BrainAnswer }]);
    } catch { setQ(text); if (!ctl.signal.aborted) setError("That didn't go through. Check your connection and try again."); }
    finally { setAsking(""); }
  };

  const lit = new Set(asking ? [] : last?.a.uses ?? []);
  const person = place.signers.find((s) => `p:${s.key}` === open);
  const shown = new Set(person ? person.results : open ? [open] : lit);
  const tip = person ?? place.results.find((r) => r.id === open);
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  // Straight to where it was signed: a soft bow, so lines to one person don't lie on top of each other.
  const bow = (a: { x: number; y: number }, b: { x: number; y: number }) => `M${a.x} ${a.y} Q${(a.x + b.x) / 2 + (b.y - a.y) * 0.14} ${(a.y + b.y) / 2 - (b.x - a.x) * 0.14} ${b.x} ${b.y}`;

  return (
    <section id="brain" data-record-brain data-proof-graph aria-labelledby={title} className="brain-card stage scroll-mt-20">
      <div className="grid items-center gap-x-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <div className="order-2 min-w-0 px-5 pb-6 sm:px-8 sm:pb-8 lg:order-1 lg:py-9 lg:pr-0">
          <h2 id={title} className="text-[clamp(1.6rem,2.7vw,2.125rem)] leading-[1.12] font-semibold tracking-[-0.026em] text-balance">{own ? "Your record can answer for you" : `Ask ${first}'s record`}</h2>
          <p className="mt-2.5 max-w-[46ch] text-[0.9375rem] leading-relaxed text-[var(--ink-2)]">
            {own ? "Anyone looking at your work can ask it a question. Every answer comes from something a person signed, and says who." : "Every answer comes from work a real person signed, and shows you who signed it."}
          </p>

          <form onSubmit={(e) => { e.preventDefault(); void ask(q); }} className="brain-ask mt-5">
            <textarea ref={box} rows={1} value={q} maxLength={MAX_QUESTION} onChange={(e) => setQ(e.target.value)} aria-label={own ? "Ask your record a question" : `Ask ${first}'s record a question`}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void ask(q); } }}
              placeholder={facts.length ? "Have they tested anything under load?" : "Nothing signed to ask about yet"} disabled={!facts.length} />
            {asking ? <button type="button" onClick={() => stop.current?.abort()} aria-label="Stop" className="brain-go"><Square className="size-3.5 fill-current" /></button>
              : <button type="submit" disabled={q.trim().length < 3} aria-label="Ask" className="brain-go"><ArrowUp className="size-5" /></button>}
          </form>

          <div aria-live="polite">
            {asking && (
              <p role="status" className="mt-5 flex items-center gap-2.5 text-[0.9375rem] text-[var(--ink-2)]"><Ember size={22} mood="thinking" /> Torch is reading {facts.length} signed {facts.length === 1 ? "result" : "results"}</p>
            )}
            {error && <p role="alert" className="mt-4 text-[max(13px,0.875rem)] text-danger">{error}</p>}
            {!asking && last && <Answer key={turns.length} turn={last} byId={byId} own={own} first={first} signedIn={mode === "ask"} onOpen={setOpen} />}
          </div>

          {!asking && facts.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Questions to ask">
              {(last ? last.a.next : ready).map((s) => <button key={s} type="button" onClick={() => void ask(s)} className="brain-chip">{s}</button>)}
              {last && <button type="button" onClick={() => { setTurns([]); setOpen(null); box.current?.focus(); }} className="brain-chip">Start over</button>}
            </div>
          )}
          {mode === "read" && facts.length > 0 && <p className="mt-4 text-[max(12px,0.8125rem)] text-[var(--ink-3)]"><Link href="/login" className="underline underline-offset-4">Log in</Link> to ask Torch anything about this record.</p>}
        </div>

        <div className="order-1 px-4 pt-5 lg:order-2 lg:py-7 lg:pr-7 lg:pl-0">
          <div className="brain-map mx-auto max-w-[560px]" data-thinking={!!asking} data-answer={shown.size > 0} onPointerLeave={() => setOpen(null)}>
            <ForgeBrain lit={0} thinking={!!asking} sway={0.22} className="absolute -inset-[7%] h-[114%] w-[114%]" />
            <svg viewBox={`0 0 ${BOX.width} ${BOX.height}`} aria-hidden="true" focusable="false">
              {place.projects.flatMap((p) => p.results.slice(1).map((id, i) => { const a = place.results.find((r) => r.id === p.results[i])!, b = place.results.find((r) => r.id === id)!; return <path key={`${p.id}-${id}`} d={bow(a, b)} className="brain-link" data-on={shown.has(a.id) && shown.has(b.id)} />; }))}
              {place.signers.flatMap((s) => s.results.map((id) => <path key={`${s.key}-${id}`} d={bow(place.results.find((r) => r.id === id)!, s)} className="brain-link" data-on={shown.has(id)} />))}
            </svg>
            {place.results.map((r) => (
              <button key={r.id} type="button" data-node="result" className="brain-node" data-on={shown.has(r.id)} data-open={open === r.id} style={{ left: pct(r.x, BOX.width), top: pct(r.y, BOX.height) }}
                aria-label={`Signed result: ${r.title}`} onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(r.id)} onFocus={() => setOpen(r.id)} onClick={() => setOpen(r.id)}><i /></button>
            ))}
            {place.signers.map((s) => (
              <button key={s.key} type="button" data-node="person" className="brain-person" data-up={s.y < BOX.height / 2} data-on={s.results.some((id) => shown.has(id))} style={{ left: pct(s.x, BOX.width), top: pct(s.y, BOX.height) }}
                aria-label={`${s.name} signed ${s.results.length} ${s.results.length === 1 ? "result" : "results"}`} onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(`p:${s.key}`)} onFocus={() => setOpen(`p:${s.key}`)} onClick={() => setOpen(`p:${s.key}`)}><b aria-hidden="true">{initials(s.name)}</b><span aria-hidden="true">{s.name}</span></button>
            ))}
            {tip && (
              <div className="brain-tip pointer-events-none" style={{ top: tip.y < 150 ? `calc(${pct(tip.y, BOX.height)} + 26px)` : undefined, bottom: tip.y < 150 ? undefined : `calc(${pct(BOX.height - tip.y, BOX.height)} + 26px)`, ...(tip.x < BOX.width / 2 ? { left: `max(0px, calc(${pct(tip.x, BOX.width)} - 70px))` } : { right: `max(0px, calc(${pct(BOX.width - tip.x, BOX.width)} - 70px))` }) }}>
                {"title" in tip ? <><span className="block font-medium">{tip.title}</span><span className="mt-0.5 block text-[max(12px,0.75rem)] opacity-70">{tip.project}</span></>
                  : <><span className="block font-medium">{tip.name}</span><span className="mt-0.5 block text-[max(12px,0.75rem)] opacity-70">Signed {tip.results.length} {tip.results.length === 1 ? "result" : "results"}{tip.from ? `, ${tip.from}` : ""}</span></>}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="border-t border-[var(--hair)] px-5 py-4 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p data-proof-graph-headline className="text-[max(13px,0.875rem)] text-[var(--ink-2)]">{headline}{recent > 0 && <span className="ml-2 text-[var(--lit)]">{recent} new in the last 90 days</span>}</p>
          {action}
        </div>
        {list && (
          <details className="group mt-1.5">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded text-[max(12px,0.8125rem)] text-[var(--ink-3)] hover:text-[var(--ink)] [&::-webkit-details-marker]:hidden">Show as a list <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
            {list}
          </details>
        )}
      </div>
    </section>
  );
}

function Answer({ turn: { q, a }, byId, own, first, signedIn, onOpen }: { turn: Turn; byId: Map<string, BrainFact>; own: boolean; first: string; signedIn: boolean; onOpen: (id: string | null) => void }) {
  const used = a.uses.map((id) => byId.get(id)).filter((f): f is BrainFact => !!f);
  const none = a.found === "no";
  return (
    <div data-brain-answer={a.found} className="mt-5">
      <p className="text-[max(12px,0.8125rem)] text-[var(--ink-3)]">{q}</p>
      <div className={cn("mt-1.5", none && "brain-none")}>
        <p className="text-[1.0625rem] leading-[1.5] text-[var(--ink)]">{a.answer}</p>
        {none && a.missing && <p className="mt-1.5 text-[max(13px,0.875rem)] text-[var(--ink-2)]">What would answer it: {a.missing}.</p>}
        {none && !own && signedIn && <p className="mt-1.5 text-[max(12px,0.8125rem)] text-[var(--ink-3)]">{first} can see this was asked, not who asked it.</p>}
        {(none || a.found === "partly") && own && a.missing && <GetSigned missing={a.missing} />}
      </div>
      {used.length > 0 && (
        <ul aria-label="The signed work behind this answer" className="mt-3.5 flex flex-col gap-2">
          {used.map((f) => (
            <li key={f.id} onPointerEnter={(e) => e.pointerType === "mouse" && onOpen(f.id)} onPointerLeave={() => onOpen(null)}>
              <Link href={`/v/${encodeURIComponent(f.id)}`} prefetch={false} className="brain-proof">
                <span className="mt-0.5 shrink-0"><Seal size={20} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[max(13px,0.9062rem)] leading-snug font-medium text-[var(--ink)]">{f.title}</span>
                  <span className="mt-0.5 block text-[max(12px,0.8125rem)] text-[var(--ink-2)]">Signed by {f.signers[0] ? signerLine(f.signers[0]) : "someone who saw it"}{f.on ? `, ${signedOn(f.on)}` : ""}</span>
                </span>
                <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-[var(--ink-3)]" aria-hidden="true" /><span className="sr-only">Check the signature</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {a.found === "partly" && a.missing && <p className="mt-3 text-[max(13px,0.875rem)] text-[var(--ink-2)]">Not signed yet: {a.missing}.</p>}
    </div>
  );
}

function GetSigned({ missing }: { missing: string }) {
  return <Link href={`/copilot?q=${encodeURIComponent(`Someone could ask my record about ${missing}. Help me get that signed.`)}`} className="brain-plain mt-3 inline-flex min-h-9 items-center gap-2 rounded-full bg-[#fff8f1] px-4 text-[max(13px,0.875rem)] font-medium text-[#1b120d]"><Ember size={18} /> Get this signed</Link>;
}
