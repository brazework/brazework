"use client";
import { Check, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Seam } from "@/components/app/seam";
import { answerMatch } from "@/lib/matching-actions";

export type Ask = { id: string; state: "asked" | "yes" | "no"; note: string; company: string; title: string; working_on: string; needs: string[]; place: string; results: { id: string; title: string }[]; asked_by: string; asker: string };
export type Fit = { id: string; company: string; title: string; working_on: string; place: string; shows: { need: string; id: string; title: string }[]; missing: string[] };
export type Me = { name: string; headline: string; results: { id: string; title: string; by: string }[] };

/** Companies that asked to talk, before anything else on the page. Answered ones fold to a line. */
export function Asked({ asks, me }: { asks: Ask[]; me: Me }) {
  const live = asks.filter((a) => a.state === "asked"), yes = asks.filter((a) => a.state === "yes");
  if (!live.length && !yes.length) return null;
  return (
    <section id="asked" aria-label="Companies that want to talk" className="ak scroll-mt-24">
      {live.map((a) => <AskCard key={a.id} a={a} me={me} />)}
      {yes.map((a) => <p key={a.id} className="ak-yes pane"><Check aria-hidden="true" /><span><b>{a.company}</b> You said yes to talking about {a.title}.</span><Link href="/messages">Open the chat</Link></p>)}
    </section>
  );
}

function AskCard({ a, me }: { a: Ask; me: Me }) {
  const [state, setState] = useState(a.state), [chat, setChat] = useState(""), [msg, setMsg] = useState("");
  const [busy, go] = useTransition(), read = me.results.find((r) => r.id === a.results[0]?.id);
  const answer = (yes: boolean) => go(async () => { const r = await answerMatch(a.id, yes); if (r.ok) { setState(yes ? "yes" : "no"); setChat(r.id ?? ""); } else setMsg(r.message); });
  return (
    <article className="ak-card" data-state={state}>
      <p className="ak-tag">{a.company} wants to talk to you</p>
      <h2>{a.title}</h2>
      <p className="ak-doing">{a.working_on}</p>
      {read && <Seam title={read.title} by={read.by} href={`/v/${read.id}`} />}
      {a.note && <blockquote>{a.note}<cite>{a.asker}</cite></blockquote>}
      {state === "asked" ? <><div className="ak-go"><button type="button" disabled={busy} onClick={() => answer(true)}>{busy && <Loader2 className="animate-spin" aria-hidden="true" />}Yes, let&apos;s talk</button><button type="button" disabled={busy} onClick={() => answer(false)}>Not now</button></div><p className="ak-fine">Yes opens a chat and gives them your email.</p></>
        : state === "yes" ? <div className="ak-go"><Link href={chat ? `/messages/${chat}` : "/messages"}>Open the chat</Link></div> : <p className="ak-fine">You said not now. They only see that.</p>}
      {msg && <p role="alert">{msg}</p>}
    </article>
  );
}
