"use client";
import { ArrowRight, Check, Copy, Download, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { QrCode } from "@/components/qr-code";
import { pickUrl, sendWays, type CardFacts } from "@/lib/work-card";
import { makeCard, turnCard } from "@/lib/work-cards";
import { CardFace } from "./face";

export type Shelf = { id: string; facts: CardFacts; photos: string[]; hidden: boolean; /** They explained it to Torch, and what was clear. */ explained: string[]; interview: string | null };
export type Sent = { id: string; title: string; for: string; views: number; seen: string; when: string; off: boolean; url: string };

/** Your work as cards, ready to pick up. Pick one, make it theirs, and send it as a link, a picture or a code to scan. */
export function CardShelf({ cards, sent, can }: { cards: Shelf[]; sent: Sent[]; can: boolean }) {
  const [at, setAt] = useState<string | null>(null), now = cards.find((c) => c.id === at);
  return (
    <>
      <ul className="wc-shelf" data-n={Math.min(cards.length, 4)}>
        {cards.map((c, i) => <li key={c.id}>
          <button type="button" className="wc-pick" aria-label={c.hidden ? `${c.facts.title}, only you can see this` : `Send ${c.facts.title}`} onClick={() => can && setAt(c.id)}><CardFace c={c.facts} eager={i < 3} /></button>
          <p className="wc-under">{c.hidden ? <span>Only you can see this project</span> : !c.facts.photo ? <Link href={`/projects/${c.id}#files`}>Add a photo</Link> : !c.facts.by && !c.facts.waiting ? <Link href={`/projects/${c.id}?ask=1#milestones`}>Ask someone to sign</Link> : c.interview ? <Link href={`/work/receipts/${c.interview}`}>What you explained</Link> : <span />}{!c.hidden && can && <button type="button" onClick={() => setAt(c.id)}>Send <ArrowRight aria-hidden="true" /></button>}</p>
        </li>)}
      </ul>
      {sent.length > 0 && <section className="wc-sent" aria-labelledby="wc-sent"><h2 id="wc-sent">Cards you made</h2><ul>{sent.map((s) => <SentRow key={s.id} s={s} />)}</ul></section>}
      {now && <Studio key={now.id} c={now} onClose={() => setAt(null)} />}
    </>
  );
}

function SentRow({ s }: { s: Sent }) {
  const [busy, go] = useTransition(), [note, setNote] = useState(""), router = useRouter();
  return <li data-off={s.off || undefined}><span><b>{s.for || "Anyone with the link"}</b>{s.title}</span><span>{s.off ? "Link is off" : s.views ? `Opened ${s.views === 1 ? "once" : `${s.views} times`}, last ${s.seen}` : `Made ${s.when}, not opened yet`}</span>
    <span className="wc-do">{!s.off && <><button type="button" onClick={() => { void navigator.clipboard.writeText(s.url).then(() => setNote("Copied")); }}>{note || "Copy link"}</button><a href={new URL(s.url).pathname} target="_blank" rel="noopener">Look at it</a></>}<button type="button" disabled={busy} onClick={() => go(async () => { const r = await turnCard(s.id, s.off); setNote(r.message); router.refresh(); })}>{s.off ? "Turn on" : "Turn off"}</button></span></li>;
}

function Studio({ c, onClose }: { c: Shelf; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), router = useRouter();
  const [photo, setPhoto] = useState(c.photos[0] ?? ""), [name, setName] = useState(""), [note, setNote] = useState(""), [look, setLook] = useState<"light" | "dark">("light"), [tell, setTell] = useState(false);
  const [made, setMade] = useState<{ id: string; url: string } | null>(null), [bad, setBad] = useState(""), [copied, setCopied] = useState(false), [busy, go] = useTransition();
  const face: CardFacts = { ...c.facts, photo: photo ? pickUrl(photo) : null }, about = `${c.facts.title}, by ${c.facts.who}`;
  const make = () => go(async () => { setBad(""); const r = await makeCard({ project: c.id, photo, for: name, note, look, explained: tell }); if (!r.ok) return setBad(r.message); setMade(r); await navigator.clipboard?.writeText(r.url).then(() => setCopied(true), () => undefined); router.refresh(); });
  return (
    <dialog ref={(d) => { box.current = d; if (d && !d.open) d.showModal(); }} className="wx" aria-labelledby="wx-h" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) box.current?.close(); }}>
      <div className="wx-in">
        <div className="wx-see" data-look={look}>
          <p className="wx-cap">What they&apos;ll see</p>
          {(name || note) && <div className="wx-note"><p>{note || `${name.split(" ")[0]}, here's something I made.`}</p><span>{c.facts.first}{name && `, to ${name}`}</span></div>}
          <CardFace c={face} look={look} eager />
        </div>
        <div className="wx-do">
          <button type="button" className="wx-x" aria-label="Close" onClick={() => box.current?.close()}><X aria-hidden="true" /></button>
          {made ? <>
            <h2 id="wx-h">Your card is ready</h2><p className="wx-lead">{copied ? "The link is copied. Paste it anywhere." : "Here's your link."} You can turn it off any time.</p>
            <div className="wx-link"><input readOnly aria-label="Your card's link" value={made.url} onFocus={(e) => e.target.select()} /><button type="button" onClick={() => { void navigator.clipboard.writeText(made.url).then(() => setCopied(true)); }}>{copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}{copied ? "Copied" : "Copy"}</button></div>
            <p className="wx-ways">{sendWays(made.url, about).map((w) => <a key={w.name} href={w.href} target={w.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">{w.name}</a>)}<a href={`/w/${made.id}`} target="_blank" rel="noopener">Look at it</a></p>
            <div className="wx-qr"><QrCode value={made.url} size={132} label="Code that opens your card" /><div><b>In person</b><p>They point a phone at this, and your card opens.</p><a href={`/w/${made.id}/image`} download={`${c.facts.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}-card.png`}><Download aria-hidden="true" /> Save as a picture</a></div></div>
          </> : <form onSubmit={(e) => { e.preventDefault(); make(); }}>
            <h2 id="wx-h">Make it theirs</h2>
            <label>Who is it for?<input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Priya at Acme Aerospace" /></label>
            <label>A line to them<textarea rows={3} value={note} maxLength={280} onChange={(e) => setNote(e.target.value)} placeholder="You mentioned your test cell. This is the stand we fired at 1.2 kN." /></label>
            {c.photos.length > 1 && <div role="group" aria-label="Photo"><p className="wx-lab">Photo</p><div className="wx-photos">{c.photos.map((p, i) => <button key={p} type="button" aria-pressed={p === photo} aria-label={`Photo ${i + 1}`} onClick={() => setPhoto(p)}><img src={pickUrl(p)} alt="" /></button> /* eslint-disable-line @next/next/no-img-element */)}</div></div>}
            <div role="group" aria-label="Look" className="wx-look">{(["light", "dark"] as const).map((l) => <button key={l} type="button" aria-pressed={l === look} data-look={l} onClick={() => setLook(l)}>{l === "light" ? "Light" : "Dark"}</button>)}</div>
            {c.explained.length > 0 ? <label className="wx-tick"><input type="checkbox" checked={tell} onChange={(e) => setTell(e.target.checked)} /><span>Add what you explained to Torch<em>{c.explained[0]}</em></span></label> : <p className="wx-more"><Link href={`/work/receipts?new=${encodeURIComponent(c.facts.title)}`}>Explain it to Torch</Link> and the card can show that too.</p>}
            {!c.facts.by && <p className="wx-more">Nobody has signed this yet, and the card says so. <Link href={`/projects/${c.id}?ask=1#milestones`}>Ask someone who saw it</Link></p>}
            {bad && <p role="alert" className="wx-bad">{bad}</p>}
            <button type="submit" className="wx-make" disabled={busy}>{busy ? "Making it" : "Make the card"}</button>
            <p className="wx-more">Nothing is sent until you send it. {c.facts.by ? "They can check the signature themselves." : ""}</p>
          </form>}
        </div>
      </div>
    </dialog>
  );
}
export const AddCard = () => <button type="button" className="btn-ink wc-new" onClick={() => window.dispatchEvent(new CustomEvent("log:open", { cancelable: true, detail: {} }))}><Plus aria-hidden="true" /> Add work</button>;
