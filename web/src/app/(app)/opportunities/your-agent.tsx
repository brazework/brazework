"use client";
import { BadgeCheck, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Ember } from "@/components/ember/ember";
import { WorkPhoto } from "@/components/work/work-photo";
import { putMeForward } from "@/lib/intro-actions";
import { setFindable } from "@/lib/matching-actions";
import type { Pic } from "@/lib/pictures";
import type { Fit, Me } from "./found";
import "./your-agent.css";

// Your agent (Josh, 2026-12-31): Torch knows your signed work and puts you forward to companies, but only
// when you say so. It shows here as one live card: the work it carries, what it found, the switch. Torch
// is an AI and says so. It never ranks you, never applies for you, and nobody sees you until you turn it on.

export function YourAgent({ findable, fits, me, pics }: { findable: boolean; fits: Fit[]; me: Me; /** Photos behind each signed result. */ pics: Record<string, Pic[]> }) {
  const [on, setOn] = useState(findable), [msg, setMsg] = useState(""), [busy, go] = useTransition(), signed = me.results.length;
  const flip = () => go(async () => { const to = !on; setOn(to); const r = await setFindable(to); if (!r.ok) { setOn(!to); setMsg(r.message); } });
  const shown = me.results.slice(0, 3);
  return (
    <section aria-label="Your agent" className="ya pane" data-on={on || undefined}>
      <header className="ya-top">
        <Ember size={40} mood={on ? "happy" : "idle"} />
        <div>
          <h2>{on ? "Torch is carrying your signed work to companies" : "Your agent, Torch"}</h2>
          <p>{signed ? `It knows your ${signed} signed result${signed === 1 ? "" : "s"}, and who signed ${signed === 1 ? "it" : "them"}. ` : "It carries signed work only; nothing is signed yet. "}
            {on ? "Verified companies' agents can read them and ask to talk. You answer every ask yourself." : signed ? "Turn it on and verified companies' agents can read them. Nobody sees you until you do, and you answer every ask yourself." : "Get one result signed and it has something to carry."}</p>
        </div>
        {signed || on ? <button type="button" role="switch" aria-checked={on} aria-label="Let companies' agents find you" disabled={busy} onClick={flip}><i /></button> : <Link href="/projects" className="btn-ink">Get one signed</Link>}
      </header>
      {shown.length > 0 && (
        <ul className="ya-work" aria-label="What it carries">
          {shown.map((r) => { const pic = pics[r.id]?.[0]; return (
            <li key={r.id}>
              {pic ? <WorkPhoto pic={pic}><b>{r.title}</b><span>Signed by {r.by.split(" and ")[0]}</span></WorkPhoto>
                : <Link href={`/v/${r.id}`} prefetch={false} className="ya-plain"><BadgeCheck aria-hidden="true" /><b>{r.title}</b><span>Signed by {r.by}</span></Link>}
            </li>
          ); })}
          {signed > 3 && <li className="ya-more"><Link href="/profile">and {signed - 3} more</Link></li>}
        </ul>
      )}
      {on && fits.length > 0 && (
        <div className="ya-found">
          <h3>It found {fits.length === 1 ? "a company" : `${fits.length} companies`} working on what your signed work shows</h3>
          <ul>{fits.map((f) => <Found key={f.id} f={f} />)}</ul>
        </div>
      )}
      {on && !fits.length && signed > 0 && <p className="ya-quiet">No company on Brazework is asking for this work right now. Torch looks again each time a company says what it&apos;s working on.</p>}
      <p className="ya-fine">Torch is an AI. It reads and carries; it doesn&apos;t rank you, apply for you or sign anything. A company sees your name, headline and signed public results, never your email, until you both say yes.</p>
      {msg && <p role="alert" className="text-[max(13px,0.875rem)] text-danger">{msg}</p>}
    </section>
  );
}

function Found({ f }: { f: Fit }) {
  const [msg, setMsg] = useState(""), [busy, go] = useTransition(), ids = [...new Set(f.shows.map((s) => s.id))];
  return (
    <li>
      <div><b>{f.company} · {f.title}</b><p>{f.working_on.length > 150 ? `${f.working_on.slice(0, 148).replace(/\s+\S*$/, "")}...` : f.working_on}</p><p className="ya-why">They need {f.shows[0].need}. Your <em>{f.shows[0].title}</em> shows it.</p></div>
      <div className="ya-go">{msg ? <p role="status">{msg}</p> : <button type="button" className="btn-ink" disabled={busy} onClick={() => go(async () => { const r = await putMeForward(f.id, "", ids); setMsg(r.ok ? "Torch is asking them. If they say yes, it opens a chat for you both." : r.message); })}>{busy && <Loader2 className="animate-spin" aria-hidden="true" />}{busy ? "Asking" : "Yes, introduce me"}</button>}</div>
    </li>
  );
}
