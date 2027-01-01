"use client";
import { BadgeCheck, Check, Loader2, MessageSquare, Plus, Send } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { askConfirm } from "@/components/app/confirm-dialog";
import { Ember } from "@/components/ember/ember";
import { FieldOptions } from "@/components/torch/field-options";
import { Avatar } from "@/components/ui";
import { mediaUrl } from "@/lib/media";
import type { Pic } from "@/lib/pictures";
import { WorkPhoto } from "@/components/work/work-photo";
import type { OpenProject } from "@/lib/open-projects";
import { firstNote, unnamed, type Match, type Need } from "@/lib/matching";
import type { HireTerms } from "@/lib/hire-terms";
import { AgreeTerms } from "./terms";
import { askPerson, closeNeed, createNeed, draftNeeds, readNeed, sendQuestions } from "@/lib/matching-actions";
import { HIRE } from "@/lib/pricing";
import { openToLabel } from "@/lib/profile-meta";
import { evidenceHref } from "@/lib/signed-result";

/** What you're working on, in your words; Torch turns it into the kinds of past work to look for, which you can change. */
export function NewNeed({ first = false }: { first?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(first), [working, setWorking] = useState(""), [draft, setDraft] = useState<{ title: string; needs: string } | null>(null);
  const [field, setField] = useState(""), [place, setPlace] = useState(""), [msg, setMsg] = useState("");
  const [busy, go] = useTransition();
  const next = () => go(async () => { const d = await draftNeeds(working); setDraft({ title: d.title, needs: d.needs.join("\n") }); });
  const find = () => go(async () => {
    const r = await createNeed({ title: draft!.title, working, field, needs: draft!.needs.split(/\n/).map((s) => s.trim()).filter(Boolean), place });
    setMsg(r.message);
    if (r.ok) { setOpen(first); setDraft(null); setWorking(""); router.push(`/employers/matches?n=${r.id}`); }
  });
  if (!open) return <button type="button" className="mt-new" onClick={() => setOpen(true)}><Plus aria-hidden="true" /> Something else</button>;
  return (
    <form className="mt-form" data-first={first || undefined} onSubmit={(e) => { e.preventDefault(); if (draft) find(); else next(); }}>
      <label>What do you need?<textarea value={working} onChange={(e) => { setWorking(e.target.value); }} rows={first ? 5 : 6} minLength={20} maxLength={1200} required placeholder="We're moving forty services to one deploy pipeline. We need someone who has run a migration like that and kept it up." /></label>
      {draft && <>
        <label>Call it<input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} required minLength={3} maxLength={80} /></label>
        <label><span>Past work to look for <small>one on each line, up to 6</small></span><textarea value={draft.needs} onChange={(e) => setDraft({ ...draft, needs: e.target.value })} rows={5} required /></label>
        <div className="mt-two"><label>Field<select value={field} onChange={(e) => setField(e.target.value)} required><FieldOptions /></select></label><label><span>Where <small>optional</small></span><input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={80} /></label></div>
      </>}
      {msg && <p role="alert" className="text-[max(13px,0.875rem)] text-danger">{msg}</p>}
      <div className="mt-go"><button type="submit" className="btn-ink" disabled={busy}>{busy && <Loader2 className="animate-spin" aria-hidden="true" />}{busy ? (draft ? "Finding people" : "Torch is reading it") : draft ? "Find three people" : "Continue"}</button>{!first && <button type="button" onClick={() => setOpen(false)}>Cancel</button>}</div>
      {first && <p className="mt-fine">Meeting people is free. You pay {HIRE.line} only when you hire one, and you agree the amount before you ask anyone.</p>}
    </form>
  );
}

export function Matches({ need, list, company, sent, found, read, pics, like, terms, waiting }: { /** Someone put themselves forward and waits for an answer. */ waiting: boolean; /** The hiring fee, while this company hasn't agreed it. Nobody is asked before it does. */ terms?: HireTerms; /** Photos behind each signed result. */ pics: Record<string, Pic[]>; /** A public project that's the kind of work this asks for. */ like?: OpenProject; sent: Record<string, { id: string; ready: boolean }>; need: Need; list: Match[]; company: string; found: number; read: boolean }) {
  const router = useRouter(), began = useRef(false);
  const [reading, setReading] = useState(read);
  useEffect(() => {
    if (!read || began.current) return;
    began.current = true;
    readNeed(need.id).then((changed) => { if (changed) router.refresh(); }).catch(() => {}).finally(() => setReading(false));
  }, [read, need.id, router]);
  // Three at a time. Who's shown first is whoever's signed work shows more of what was asked for, and the page says so;
  // everyone else who fits is one press away, so nobody is left out quietly.
  const [all, setAll] = useState(false), open = list.filter((m) => m.person.ask?.state !== "no"), three = open.slice(0, 3), shown = all ? list : three;
  const toAsk = three.filter((m) => !m.person.ask), [asking, startAsk] = useTransition(), [said, setSaid] = useState("");
  // The work comes first: the fee shows when they go to ask someone, or when someone is already waiting on their yes.
  const [agreeing, setAgreeing] = useState(waiting), toTerms = () => { setAgreeing(true); document.getElementById("terms-h")?.focus(); };
  const askThree = async () => {
    if (terms) return toTerms();
    if (!(await askConfirm({ title: toAsk.length === 2 ? "Ask both to talk?" : "Ask all three to talk?", body: "Each gets a short note from you about their own work. You see who they are when they say yes.", confirmLabel: "Ask them" }))) return;
    startAsk(async () => {
      const failed: string[] = [];
      for (const m of toAsk) { const r = await askPerson(need.id, m.person.uid, firstNote(company, m), [...new Set(m.reasons.flatMap((x) => x.result ?? []))]); if (!r.ok) failed.push(r.message); }
      setSaid([...new Set(failed)].join(" ")); router.refresh();
    });
  };
  const close = async () => {
    if (!(await askConfirm({ title: `Close “${need.title}”?`, body: "People stop seeing it. Chats you've started stay open.", confirmLabel: "Close it" }))) return;
    if ((await closeNeed(need.id)).ok) router.push("/employers/matches");
  };
  return (
    <section aria-labelledby="mt-h" className="mt-main">
      <div className="mt-need" data-like={like ? "" : undefined}>{like && <Link href={`/open/${like.slug}`} className="mt-like"><Image src={like.photos[0].src} alt="" fill unoptimized sizes="16rem" style={{ objectPosition: like.focus }} /><span className="glass-over">Work like this: {like.name}</span></Link>}<div><h2 id="mt-h">{need.title}</h2><p>{need.working_on}</p><ul aria-label="Past work to look for">{need.needs.map((n) => <li key={n}>{n}</li>)}</ul><button type="button" onClick={close}>Close this</button></div></div>
      <p className="mt-note" role="status">{reading ? <><Ember size={22} mood="thinking" /> Torch is reading {found} {found === 1 ? "person's" : "people's"} signed work</> : list.length ? `${all ? `Everyone whose signed work shows it, ${list.length} in all.` : three.length === 1 ? "One person whose signed work shows it." : `${three.length === 2 ? "Two" : "Three"} people whose signed work shows it.`} Torch, our AI agent, suggests. You decide who to ask.` : ""}</p>
      {toAsk.length > 1 && !reading && !all && <div className="mt-three"><button type="button" className="btn-ink" disabled={asking} onClick={askThree}>{asking && <Loader2 className="animate-spin" aria-hidden="true" />} Ask {toAsk.length === 2 ? "both" : "all three"} to talk</button><span>Or ask one at a time below.</span></div>}
      {said && <p role="alert" className="text-[max(13px,0.875rem)] text-danger">{said}</p>}
      {!list.length && !reading && <div className="mt-none"><b>{found ? "Nobody's signed work shows this yet" : "Nobody has asked to be found yet"}</b><p>{found ? "Try naming the work more broadly. New signed work is checked each time you open this page." : "People choose to be found by companies from their Openings page. They show up here when they do."}</p><Link href="/employers/roles">Already have a candidate? Send them Torch&apos;s questions</Link></div>}
      {terms && agreeing && <AgreeTerms asked={!waiting} terms={terms} company={company} />}
      <ul className="mt-list">{shown.map((m) => <Row first={terms && toTerms} key={`${m.person.uid}${m.person.ask?.state ?? ""}${m.reasons.map((r) => r.result ?? "-")}`} m={m} need={need} company={company} sent={sent[m.person.uid]} pics={pics} />)}</ul>
      {list.length > three.length && <button type="button" className="mt-all" onClick={() => setAll(!all)}>{all ? "Show three at a time" : `See everyone whose work fits (${list.length})`}</button>}
    </section>
  );
}

function Row({ m, need, company, sent, pics, first }: { /** Set while the fee isn't agreed: asking goes there first. */ first?: () => void; pics: Record<string, Pic[]>; sent?: { id: string; ready: boolean }; m: Match; need: Need; company: string }) {
  const p = m.person, by = new Map(p.results.map((r) => [r.id, r])), name = `${p.first_name} ${p.last_name}`.trim(), hidden = unnamed(p), they = p.first_name || "They";
  // Picking a need shows the work that answers it.
  const hits = m.reasons.filter((r) => r.result && by.has(r.result)), [at, setAt] = useState(0), now = by.get(hits[at]?.result ?? "");
  const shots = now ? pics[now.ref ?? ""] ?? [] : [], shot = shots.length ? shots[hits.slice(0, at).filter((r) => r.result === now!.id).length % shots.length] : undefined;
  const missing = m.reasons.filter((r) => !r.result || !by.has(r.result)).map((r) => r.need);
  const [open, setOpen] = useState(false), [note, setNote] = useState(() => firstNote(company, m)), [state, setState] = useState<string>(p.ask?.state ?? ""), [msg, setMsg] = useState({ ok: false, message: "" });
  const [busy, go] = useTransition();
  const ask = () => go(async () => { const r = await askPerson(need.id, p.uid, note, [...new Set(m.reasons.flatMap((x) => x.result ?? []))]); setMsg(r); if (r.ok) { setState("asked"); setOpen(false); } });
  return (
    <li className="mt-row" data-state={state || undefined}>
      {!shot && now ? <div className="mt-signed"><b>{hidden ? now.title : <Link href={evidenceHref(now.ref!)} target="_blank">{now.title}</Link>}</b><p>{now.by}<span>saw it and signed</span></p></div> : <WorkPhoto pic={shot}>{now && <><b>{hidden ? now.title : <Link href={evidenceHref(now.ref!)} target="_blank">{now.title}</Link>}</b><span>{now.by} saw it and signed</span></>}</WorkPhoto>}
      <div className="mt-side2">
      {hidden ? <p className="mt-hidden">{state === "asked" ? "They have your note." : state === "no" ? "They said not now, so they stay unnamed." : "You see who they are when they say yes."}{!!p.open_to?.length && <span>Open to {p.open_to.map(openToLabel).join(", ").toLowerCase()}</span>}</p> : <div className="mt-who">
        <Avatar first={p.first_name} last={p.last_name} size={40} src={p.avatar_path ? mediaUrl(p.avatar_path) : null} />
        <div><h3><Link href={`/u/${p.ask?.uid}`}>{name}</Link></h3>{p.headline && <p>{p.headline}</p>}{!!p.open_to?.length && <p className="mt-open">Open to {p.open_to.map(openToLabel).join(", ").toLowerCase()}</p>}</div>
      </div>}
      <ul className="mt-why" aria-label="What you need, and the work that shows it">
        {hits.map((r, i) => <li key={r.need}><button type="button" aria-pressed={i === at} onClick={() => setAt(i)}><BadgeCheck aria-hidden="true" /><span><b>{r.need}</b>{r.why || by.get(r.result!)!.title}</span></button></li>)}
        {missing.length > 0 && <li data-none><p><b>Not shown yet</b>{missing.join(", ")}</p></li>}
      </ul>
      <div className="mt-act">
        {state === "yes" ? <>
          <p className="mt-said"><Check aria-hidden="true" /> {p.first_name} wants to talk</p>
          {sent ? <Link href={`/employers/interviews/${sent.id}`} className="btn-ink">{sent.ready ? "Read the brief" : "Questions sent. Open"}</Link> : !msg.ok && <button type="button" className="btn-ink" disabled={busy} onClick={() => go(async () => setMsg(await sendQuestions(need.id, p.ask!.uid!)))}>{busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />} Send Torch&apos;s questions</button>}
          <Link href={`/messages/new?to=${p.ask?.uid}`}><MessageSquare aria-hidden="true" /> Message</Link>
          {!msg.message && !sent && <p className="mt-fine">They explain their work to Torch in about ten minutes, and your interviewer gets one page with what to ask.</p>}
        </> : state === "asked" ? <p className="mt-said">Asked. They decide if they want to talk.</p>
          : state === "offered" ? <p className="mt-said">{p.first_name} asked to be introduced. Answer at the top.</p>
          : state === "no" ? <p className="mt-said">{they} said not now</p>
          : !open && <button type="button" className="btn-ink" onClick={() => (first ? first() : setOpen(true))}>Ask to talk</button>}
        {msg.message && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "mt-fine" : "text-[max(13px,0.875rem)] text-danger"}>{msg.message}</p>}
      </div>
      </div>
      {open && <div className="mt-ask"><label>Your message{hidden ? "" : ` to ${p.first_name}`}<textarea rows={4} value={note} maxLength={600} onChange={(e) => setNote(e.target.value)} /></label><div className="mt-go"><button type="button" className="btn-ink" disabled={busy || !note.trim()} onClick={ask}>{busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />} Send</button><button type="button" onClick={() => setOpen(false)}>Cancel</button></div></div>}
    </li>
  );
}
