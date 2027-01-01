"use client";
import { ArrowRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { Seam } from "@/components/app/seam";
import { LocalTime } from "@/components/torch/local-time";
import { TorchMark } from "@/components/work/torch-mark";
import { answerIntro, offerTimes, pickTime, sayWhatHappened } from "@/lib/intro-actions";
import { SAID, introSays, type Intro, type Move, type Said } from "@/lib/intros";
import { WorkPhoto } from "@/components/work/work-photo";
import type { Pic } from "@/lib/pictures";
import "./intros.css";

/** One introduction Torch is carrying, with the single thing this side could do next. `inChat` leaves out the way to the chat. */
export function IntroCard({ i, move, inChat = false, pic }: { i: Intro; move: Move; inChat?: boolean; /** The work that connects the two sides. */ pic?: Pic }) {
  const [msg, setMsg] = useState(""), [busy, go] = useTransition(), [picked, setPicked] = useState<string[]>([]), [other, setOther] = useState(""), [adding, setAdding] = useState(false);
  const slots = [...picked, ...(other ? [new Date(other).toISOString()] : [])];
  const choices = useMemo(() => soonSlots(i.times ?? []), [i.times]);
  const run = (f: () => Promise<{ ok: boolean; message: string }>) => go(async () => { const r = await f().catch(() => ({ ok: false, message: "That didn't save. Try again." })); setMsg(r.ok ? "" : r.message); if (r.ok) setAdding(false); });
  const why = i.results[0], them = i.side === "person" ? i.company : i.person;
  const offering = move === "offer_times" || adding, after: Said[] = ["met", "next", "hired", "not_met", "ended"];
  const ready = i.side === "person" ? `Help me get ready to talk with ${i.company} about “${i.title}”. They're working on: ${i.working_on.slice(0, 300)}. Use only my own signed work, and ask me what they might ask.` : "";
  return (
    <article className="pane in" data-move={move} data-chat={inChat || undefined} data-pic={pic ? "" : undefined} aria-label={`Introduction: ${them}, ${i.title}`}>
      {pic && <WorkPhoto pic={pic}>{why && !inChat && <><b>{why.title}</b><span>{why.by ? `Signed by ${why.by.split(",")[0]}` : "Signed"}</span></>}</WorkPhoto>}
      <div className="in-say">
      <p className="in-by"><TorchMark size={22} /> Torch, an AI, is introducing {i.side === "person" ? `you and ${i.company}` : `you and ${i.person}`}{i.sample && <em className="in-sample">Sample</em>}</p>
      <h3>{introSays(i, move)}{move === "get_ready" && i.meets_at && <> <LocalTime at={i.meets_at} /></>}</h3>
      {!inChat && <p className="in-what"><b>{i.title}</b> {i.working_on}</p>}
      {why && (move === "answer" ? !pic : inChat) && <div className="in-why"><span>{i.side === "person" ? "What they read" : "The work behind it"}</span><Seam title={why.title} by={why.by || "someone who saw it"} href={`/v/${why.id}`} /></div>}
      {i.note && move === "answer" && <blockquote>{i.note}</blockquote>}

      {move === "answer" && i.side === "person" && <div className="in-gets"><b>If you say yes, {i.company} gets</b><ul><li>Your name, photo, headline and email</li><li>Your signed work that anyone can see{i.results.length > 0 && <>, starting with {i.results.map((r) => `“${r.title}”`).join(" and ")}</>}</li><li>A chat with you</li></ul><span>Never your private work or what you tell Torch.</span></div>}
      {move === "answer" && <div className="in-go"><button type="button" data-main disabled={busy} onClick={() => run(() => answerIntro(i.id, i.side, true))}>{busy && <Loader2 className="animate-spin" aria-hidden="true" />}Yes, introduce us</button><button type="button" disabled={busy} onClick={() => run(() => answerIntro(i.id, i.side, false))}>Not now</button></div>}
      {move === "pick_time" && !adding && <div className="in-go">{i.times!.map((t) => <button key={t} type="button" disabled={busy} onClick={() => run(() => pickTime(i.id, t))}><LocalTime at={t} /></button>)}<button type="button" data-quiet onClick={() => setAdding(true)}>None of these work</button></div>}
      {/* Times to tap, not date boxes to fill (2026-12-31): the next few working days at the hours calls happen, up to three picked. */}
      {offering && <form className="in-times" onSubmit={(e) => { e.preventDefault(); run(() => offerTimes(i.id, slots)); }}>
        <p>Pick up to three times that work for you, in your own time zone.</p>
        {choices.map((day) => <div key={day.label} className="in-day"><span>{day.label}</span><div role="group" aria-label={day.label}>
          {day.at.map((t) => { const on = picked.includes(t); return <button key={t} type="button" aria-pressed={on} disabled={!on && picked.length >= 3} onClick={() => setPicked(on ? picked.filter((x) => x !== t) : [...picked, t])}><LocalTime at={t} timeOnly /></button>; })}
        </div></div>)}
        <label className="in-other"><span>Another time</span><input type="datetime-local" value={other} onChange={(e) => setOther(e.target.value)} /></label>
        <button type="submit" data-main disabled={busy || !slots.length}>{busy && <Loader2 className="animate-spin" aria-hidden="true" />}{slots.length > 1 ? `Send these ${slots.length} times` : "Send this time"}</button>
      </form>}
      {move === "wait_times" && <ul className="in-sent">{i.times!.map((t) => <li key={t}><LocalTime at={t} /></li>)}</ul>}
      {move === "say" && <div className="in-go">{after.map((s) => <button key={s} type="button" disabled={busy} onClick={() => run(() => sayWhatHappened(i.id, s))}>{SAID[s]}</button>)}</div>}

      <div className="in-foot">
        {i.conversation_id && !inChat && <Link href={`/messages/${i.conversation_id}`}>Open the chat <ArrowRight aria-hidden="true" /></Link>}
        {i.state === "yes" && move !== "say" && move !== "done" && (i.side === "person" ? <Link href={`/copilot?q=${encodeURIComponent(ready)}`}>Get ready with Torch</Link> : <Link href="/employers/matches">Questions and the brief</Link>)}
      </div>
      {move === "answer" && <p className="in-fine">{i.side === "person" ? "Until you say yes they don’t know who you are. Torch is an AI: it suggested this from your signed work and what they asked for. A person there decides." : "A yes opens one chat for you both. A not now just says not now."}</p>}
      {move === "say" && <p className="in-fine">Only you see your answer until you both say you talked.</p>}
      {msg && <p role="alert" className="in-bad">{msg}</p>}
      </div>
    </article>
  );
}

/** Three working days from the day after tomorrow, at 10, 2 and 4 in this browser's time zone, leaving out times the other side already offered. */
function soonSlots(taken: string[]): { label: string; at: string[] }[] {
  // From the day after tomorrow: tomorrow is too soon to offer someone, and it keeps a holiday eve honest.
  const out: { label: string; at: string[] }[] = [], d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 1);
  while (out.length < 3) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    const at = [10, 14, 16].map((h) => { const t = new Date(d); t.setHours(h); return t.toISOString(); }).filter((t) => !taken.includes(t));
    out.push({ label: d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }), at });
  }
  return out;
}
