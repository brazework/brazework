"use client";
import { BadgeCheck, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { spark } from "@/components/light/backdrop";
import { Flame } from "@/components/light/flame";
import { WorkPhoto } from "@/components/work/work-photo";
import { putMeForward } from "@/lib/intro-actions";
import { setFindable } from "@/lib/matching-actions";
import { setMilestoneVisible } from "@/lib/milestones";
import type { Pic } from "@/lib/pictures";
import type { Fit, Me } from "./found";
import "./your-agent.css";

// Your agent (Josh, 2026-12-31): Torch knows your signed work and puts you forward to companies, but only
// when you say so. It shows here as one live card: the work it carries, what it found, the switch. Torch
// is an AI and says so. It never ranks you, never applies for you, and nobody sees you until you turn it on.

export function YourAgent({ findable, fits, me, pics, plus = false, talking = false, kept }: { /** Signed, but still private (new results start that way), when nothing else is signed: Torch can't carry it until it's shown. */ kept?: { id: string; title: string }; /** An introduction is open above this card. */ talking?: boolean; /** On Plus: introductions wait until it ends (supabase/hiring-loop.sql plus_on). */ plus?: boolean; findable: boolean; fits: Fit[]; me: Me; /** Photos behind each signed result. */ pics: Record<string, Pic[]> }) {
  const [on, setOn] = useState(findable && !plus), [msg, setMsg] = useState(""), [busy, go] = useTransition(), signed = me.results.length, router = useRouter();
  const flip = () => go(async () => { const to = !on; setOn(to); if (to) spark(); const r = await setFindable(to); if (!r.ok) { setOn(!to); setMsg(r.message); } });
  // Nothing new to answer: one line, so the openings are the first thing to look at. All of it is still here, opened.
  const shown = me.results.slice(0, 3), quiet = on && !fits.length && signed > 0;
  const work = shown.length > 0 && (
        <ul className="ya-work" aria-label="What it carries">
          {shown.map((r) => { const pic = pics[r.id]?.[0]; return (
            <li key={r.id}>
              {pic ? <WorkPhoto pic={pic}><b>{r.title}</b><span>Signed by {r.by.split(" and ")[0]}</span></WorkPhoto>
                : <Link href={`/v/${r.id}`} prefetch={false} className="ya-plain"><BadgeCheck aria-hidden="true" /><b>{r.title}</b><span>Signed by {r.by}</span></Link>}
            </li>
          ); })}
          {signed > 3 && <li className="ya-more"><Link href="/profile">and {signed - 3} more</Link></li>}
        </ul>
  );
  const found = on && fits.length > 0 && (
        <div className="ya-found">
          <h3>It found {fits.length === 1 ? "a company" : `${fits.length} companies`} working on what your signed work shows</h3>
          <ul>{fits.map((f) => <Found key={f.id} f={f} />)}</ul>
        </div>
  );
  const fine = <p className="ya-fine">Torch is an AI. It suggests you to companies and uses what it asks about your work to do that; people decide. A company reads your signed results and the role of whoever signed. It learns who you are only when you say yes to that company. Never your answers to Torch. Introductions are free, and open to anyone not on Plus. Not open yet in Colorado, Massachusetts or New Jersey.</p>;
  return (
    <section aria-label="Your agent" className="ya on-dark" data-on={on || undefined} data-quiet={quiet || undefined}>
      <header className="ya-top">
        <Flame size={104} dark busy={busy} className="ya-flame" />
        <div>
          <h2>{on ? "Torch is carrying your signed work to companies" : "Your agent, Torch"}</h2>
          {plus ? <p>You have Plus, so Torch works on your record and introductions are off. They open again when Plus ends. <Link href="/settings#plan">Your plan</Link></p> : quiet ? <p>{signed} signed {signed === 1 ? "result" : "results"}, and who signed {signed === 1 ? "it" : "them"}. {talking ? "Your introduction is above, and Torch keeps looking." : "Nobody is asking for this right now, and Torch keeps looking."}</p> : <p>{signed ? `It knows your ${signed} signed result${signed === 1 ? "" : "s"}, and who signed ${signed === 1 ? "it" : "them"}. ` : kept ? "" : "It carries signed work only; nothing is signed yet. "}
            {on ? "Verified companies' agents can read them and ask to talk. You say yes to each one before it learns who you are." : signed ? "Turn it on and verified companies' agents can read them. You say yes to each one before it learns who you are." : kept ? <>&ldquo;{kept.title}&rdquo; is signed, but only you can see it. Show it on your record and Torch can carry it.</> : "Get one result signed and it has something to carry."}</p>}
        </div>
        {plus ? null : signed || on ? <button type="button" role="switch" aria-checked={on} aria-label="Let companies' agents find you" disabled={busy} onClick={flip}><i /></button> : kept ? <button type="button" className="btn-ink" disabled={busy} onClick={() => go(async () => { const r = await setMilestoneVisible(kept.id, true); if (r.ok) router.refresh(); else setMsg(r.message); })}>Show it on my record</button> : <Link href="/projects" className="btn-ink">Get one signed</Link>}
      </header>
      {quiet ? <details className="ya-open"><summary>See what it carries, and what a company sees</summary>{work}{fine}</details> : <>{work}{found}{fine}</>}
      {msg && <p role="alert" className="text-[max(13px,0.875rem)] text-danger">{msg}</p>}
    </section>
  );
}

function Found({ f }: { f: Fit }) {
  const [msg, setMsg] = useState(""), [busy, go] = useTransition(), ids = [...new Set(f.shows.map((s) => s.id))];
  return (
    <li>
      <div><b>{f.company} · {f.title}</b><p>{f.working_on.length > 150 ? `${f.working_on.slice(0, 148).replace(/\s+\S*$/, "")}...` : f.working_on}</p><p className="ya-why">They need {f.shows[0].need}. Your <em>{f.shows[0].title}</em> shows it.</p><p className="ya-why">They’d get your name, photo, headline and this signed work. Your email only if they say yes.</p></div>
      <div className="ya-go">{msg ? <p role="status">{msg}</p> : <button type="button" className="btn-ink" disabled={busy} onClick={() => go(async () => { const r = await putMeForward(f.id, "", ids); setMsg(r.ok ? "Torch is asking them. If they say yes, it opens a chat for you both." : r.message); })}>{busy && <Loader2 className="animate-spin" aria-hidden="true" />}{busy ? "Asking" : "Yes, introduce me"}</button>}</div>
    </li>
  );
}
