"use client";
import { Loader2, Send } from "lucide-react";
import { useActionState, useState } from "react";
import { localDay } from "@/lib/local-day";
import { askWhoSaw } from "@/lib/quick-ask";
import { RELATIONSHIPS } from "@/lib/vouch-email";
import "./who-saw.css";

const WHO = { professor: "My professor", ta: "My TA", pi: "My lab's PI", manager: "Someone I work with", mentor: "My mentor", other: "Someone who saw it" } satisfies Record<keyof typeof RELATIONSHIPS, string>;

/** The moment after a build goes up (Josh, 2027-01-01: "everything easy, and match the flow"): who saw it? What happened and
 *  the photo are already here, so it takes an email and one tap. `more` is the full form: a club, a link, or no one yet. */
export function WhoSaw({ projectId, waiting = false, photo, link = "", line, name = "", professional, more }: { projectId: string; /** It has a photo to send. Without one, a link is the proof. */ photo: boolean; link?: string; /** Asked already, and nobody has answered yet. */ waiting?: boolean; /** What they already said, as the thing to sign. */ line: string; /** Who they wrote saw it. */ name?: string; professional: boolean; more: React.ReactNode }) {
  const [state, ask, busy] = useActionState(askWhoSaw, { ok: false, message: "" }), [to, setTo] = useState("");
  if (state.ok || waiting) return (
    <section className="ws pane" role="status"><span className="ws-sent"><Send aria-hidden="true" /></span>
      <div><h2>{to ? `Sent to ${to}` : "Waiting for them to sign"}</h2><p>You&apos;ll hear the moment they do, and it goes on your record. Until then, keep building.</p></div></section>
  );
  return (
    <section className="ws pane" aria-labelledby="ws-h">
      <form action={(f) => { f.set("achievedOn", localDay()); setTo(String(f.get("vouchEmail") ?? "")); ask(f); }}>
        <h2 id="ws-h">{name ? `Ask ${name} to sign it` : "Who saw it work?"}</h2>
        <p>One name turns this into proof. They get one email and don&apos;t need an account. {photo ? "Your photo goes with it." : "Your link goes with it."}</p>
        <input type="hidden" name="projectId" value={projectId} />
        <label className="ws-line"><span>They&apos;ll sign</span><textarea name="title" defaultValue={line} required maxLength={120} rows={2} /></label>
        {!photo && <label className="ws-line"><span>A link that shows it</span><input name="evidence" inputMode="url" required maxLength={300} defaultValue={link} placeholder="A pull request, a dashboard, a write-up" autoComplete="off" /></label>}
        <div className="ws-who">
          <label><span className="sr-only">Their email</span><input name="vouchEmail" type="email" required maxLength={254} autoComplete="off" placeholder="Their email" defaultValue={to} /></label>
          <label><span className="sr-only">Who they are</span><select name="vouchRelationship" defaultValue={name ? "other" : professional ? "manager" : "other"}>{Object.entries(WHO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <button type="submit" className="btn-ink" disabled={busy}>{busy && <Loader2 aria-hidden="true" className="animate-spin" />} Ask them to sign</button>
        </div>
        {state.linkedin && <label className="ws-line"><span>Your LinkedIn, so they know it&apos;s you</span><input name="linkedin" inputMode="url" placeholder="linkedin.com/in/yourname" maxLength={200} /></label>}
        {state.message && <p role="alert" className="ws-bad">{state.message}</p>}
        <div className="ws-more"><span>Nobody yet? Keep building and ask later.</span>{more}</div>
      </form>
    </section>
  );
}
