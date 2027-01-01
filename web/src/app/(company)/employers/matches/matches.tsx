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
import { firstNote, type Match, type Need } from "@/lib/matching";
import { askPerson, closeNeed, createNeed, draftNeeds, readNeed, sendQuestions } from "@/lib/matching-actions";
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
      <label>What are you working on?<textarea value={working} onChange={(e) => { setWorking(e.target.value); }} rows={first ? 5 : 6} minLength={20} maxLength={1200} required placeholder="We're building a test stand for a 2 kN engine. We need someone who has measured thrust before and can machine small parts." /></label>
      {draft && <>
        <label>Call it<input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} required minLength={3} maxLength={80} /></label>
        <label><span>Past work to look for <small>one on each line, up to 6</small></span><textarea value={draft.needs} onChange={(e) => setDraft({ ...draft, needs: e.target.value })} rows={5} required /></label>
        <div className="mt-two"><label>Field<select value={field} onChange={(e) => setField(e.target.value)} required><FieldOptions /></select></label><label><span>Where <small>optional</small></span><input value={place} onChange={(e) => setPlace(e.target.value)} maxLength={80} /></label></div>
      </>}
      {msg && <p role="alert" className="text-[max(13px,0.875rem)] text-danger">{msg}</p>}
      <div className="mt-go"><button type="submit" className="btn-ink" disabled={busy}>{busy && <Loader2 className="animate-spin" aria-hidden="true" />}{busy ? (draft ? "Finding people" : "Torch is reading it") : draft ? "Find people" : "Continue"}</button>{!first && <button type="button" onClick={() => setOpen(false)}>Cancel</button>}</div>
      {first && <p className="mt-fine">Only people who asked to be found show up here. Nobody is told anything until you ask to talk.</p>}
    </form>
  );
}

export function Matches({ need, list, company, sent, found, read, pics, like }: { /** Photos behind each signed result. */ pics: Record<string, Pic[]>; /** A public project that's the kind of work this asks for. */ like?: OpenProject; sent: Record<string, { id: string; ready: boolean }>; need: Need; list: Match[]; company: string; found: number; read: boolean }) {
  const router = useRouter(), began = useRef(false);
  const [reading, setReading] = useState(read);
  useEffect(() => {
    if (!read || began.current) return;
    began.current = true;
    readNeed(need.id).then((changed) => { if (changed) router.refresh(); }).catch(() => {}).finally(() => setReading(false));
  }, [read, need.id, router]);
  const close = async () => {
    if (!(await askConfirm({ title: `Close “${need.title}”?`, body: "People stop seeing it. Chats you've started stay open.", confirmLabel: "Close it" }))) return;
    if ((await closeNeed(need.id)).ok) router.push("/employers/matches");
  };
  return (
    <section aria-labelledby="mt-h" className="mt-main">
      <div className="mt-need" data-like={like ? "" : undefined}>{like && <Link href={`/open/${like.slug}`} className="mt-like"><Image src={like.photos[0].src} alt="" fill unoptimized sizes="16rem" style={{ objectPosition: like.focus }} /><span className="glass-over">Work like this: {like.name}</span></Link>}<div><h2 id="mt-h">{need.title}</h2><p>{need.working_on}</p><ul aria-label="Past work to look for">{need.needs.map((n) => <li key={n}>{n}</li>)}</ul><button type="button" onClick={close}>Close this</button></div></div>
      <p className="mt-note" role="status">{reading ? <><Ember size={22} mood="thinking" /> Torch is reading {found} {found === 1 ? "person's" : "people's"} signed work</> : list.length ? `Torch, an AI, read ${found} ${found === 1 ? "person's" : "people's"} signed work and found ${list.length} whose work shows what you need. Each comes with the proof behind it, nothing is ranked, and you decide who to ask.` : ""}</p>
      {!list.length && !reading && <div className="mt-none"><b>{found ? "Nobody's signed work shows this yet" : "Nobody has asked to be found yet"}</b><p>{found ? "Try naming the work more broadly. New signed work is checked each time you open this page." : "People choose to be found by companies from their Openings page. They show up here when they do."}</p><Link href="/employers/roles">Already have a candidate? Send them Torch&apos;s questions</Link></div>}
      <ul className="mt-list">{list.map((m) => <Row key={`${m.person.uid}${m.reasons.map((r) => r.result ?? "-")}`} m={m} need={need} company={company} sent={sent[m.person.uid]} pics={pics} />)}</ul>
    </section>
  );
}

function Row({ m, need, company, sent, pics }: { pics: Record<string, Pic[]>; sent?: { id: string; ready: boolean }; m: Match; need: Need; company: string }) {
  const p = m.person, by = new Map(p.results.map((r) => [r.id, r])), name = `${p.first_name} ${p.last_name}`.trim();
  // Picking a need shows the work that answers it.
  const hits = m.reasons.filter((r) => r.result && by.has(r.result)), [at, setAt] = useState(0), now = by.get(hits[at]?.result ?? "");
  const shots = now ? pics[now.id] ?? [] : [], shot = shots.length ? shots[hits.slice(0, at).filter((r) => r.result === now!.id).length % shots.length] : undefined;
  const missing = m.reasons.filter((r) => !r.result || !by.has(r.result)).map((r) => r.need);
  const [open, setOpen] = useState(false), [note, setNote] = useState(() => firstNote(company, m)), [state, setState] = useState<string>(p.ask?.state ?? ""), [msg, setMsg] = useState({ ok: false, message: "" });
  const [busy, go] = useTransition();
  const ask = () => go(async () => { const r = await askPerson(need.id, p.uid, note, [...new Set(m.reasons.flatMap((x) => x.result ?? []))]); setMsg(r); if (r.ok) { setState("asked"); setOpen(false); } });
  return (
    <li className="mt-row" data-state={state || undefined}>
      <WorkPhoto pic={shot} empty="They haven't added a photo of this">{now && <><b><Link href={evidenceHref(now.id)} target="_blank">{now.title}</Link></b><span>{now.by} saw it and signed</span></>}</WorkPhoto>
      <div className="mt-side2">
      <div className="mt-who">
        <Avatar first={p.first_name} last={p.last_name} size={40} src={p.avatar_path ? mediaUrl(p.avatar_path) : null} />
        <div><h3><Link href={`/u/${p.uid}`}>{name}</Link></h3>{p.headline && <p>{p.headline}</p>}{!!p.open_to?.length && <p className="mt-open">Open to {p.open_to.map(openToLabel).join(", ").toLowerCase()}</p>}</div>
      </div>
      <ul className="mt-why" aria-label="What you need, and the work that shows it">
        {hits.map((r, i) => <li key={r.need}><button type="button" aria-pressed={i === at} onClick={() => setAt(i)}><BadgeCheck aria-hidden="true" /><span><b>{r.need}</b>{r.why || by.get(r.result!)!.title}</span></button></li>)}
        {missing.length > 0 && <li data-none><p><b>Not shown yet</b>{missing.join(", ")}</p></li>}
      </ul>
      <div className="mt-act">
        {state === "yes" ? <>
          <p className="mt-said"><Check aria-hidden="true" /> {p.first_name} wants to talk</p>
          {sent ? <Link href={`/employers/interviews/${sent.id}`} className="btn-ink">{sent.ready ? "Read the brief" : "Questions sent. Open"}</Link> : !msg.ok && <button type="button" className="btn-ink" disabled={busy} onClick={() => go(async () => setMsg(await sendQuestions(need.id, p.uid)))}>{busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />} Send Torch&apos;s questions</button>}
          <Link href={`/messages/new?to=${p.uid}`}><MessageSquare aria-hidden="true" /> Message</Link>
          {!msg.message && !sent && <p className="mt-fine">They explain their work to Torch in about ten minutes, and your interviewer gets one page with what to ask.</p>}
        </> : state === "asked" ? <p className="mt-said">Asked. {p.first_name} decides if they want to talk.</p>
          : state === "offered" ? <p className="mt-said">{p.first_name} asked to be introduced. Answer at the top.</p>
          : state === "no" ? <p className="mt-said">{p.first_name} said not now</p>
          : !open && <button type="button" className="btn-ink" onClick={() => setOpen(true)}>Ask to talk</button>}
        {msg.message && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "mt-fine" : "text-[max(13px,0.875rem)] text-danger"}>{msg.message}</p>}
      </div>
      </div>
      {open && <div className="mt-ask"><label>Your message to {p.first_name}<textarea rows={4} value={note} maxLength={600} onChange={(e) => setNote(e.target.value)} /></label><div className="mt-go"><button type="button" className="btn-ink" disabled={busy || !note.trim()} onClick={ask}>{busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />} Send</button><button type="button" onClick={() => setOpen(false)}>Cancel</button></div></div>}
    </li>
  );
}
