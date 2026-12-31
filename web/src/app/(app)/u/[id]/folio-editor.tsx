"use client";
import { ArrowDown, ArrowUp, Loader2, SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ADD_ENTRY, IMPORT_ENTRIES } from "@/components/folio/add-entry";
import { pdfText } from "@/lib/pdf-text";
import { MAX_ENTRIES, MAX_LEAD, SECTIONS, TONES, handleFrom, type Arranged, type Entry, type Section } from "@/lib/portfolio";
import { importEntries, publishPortfolio, savePortfolio } from "@/lib/portfolio-actions";

/** Arrange your own portfolio: its colour, the projects that lead, the order of its parts, where you worked and studied,
 *  and one public address anyone can open. */
export function FolioEditor({ start, projects, results, first, last, site }: { start: Arranged; projects: { id: string; title: string; signed: number; hidden: boolean }[]; results: { id: string; title: string }[]; first: string; last: string; site: string }) {
  const box = useRef<HTMLDialogElement>(null), router = useRouter();
  const [a, setA] = useState(start), [handle, setHandle] = useState(start.handle ?? handleFrom(first, last));
  const [live, setLive] = useState(start.public), [note, setNote] = useState(""), [pubNote, setPubNote] = useState(""), [copied, setCopied] = useState(false);
  const [busy, go] = useTransition();
  const set = (x: Partial<Arranged>) => setA((v) => ({ ...v, ...x }));
  const show = () => { setA(start); setNote(""); setPubNote(""); box.current?.showModal(); };
  // "Add a job or team" on the page itself opens this with one ready to fill in.
  useEffect(() => {
    const open = (e: Event) => {
      const kind = (e as CustomEvent<Entry["kind"]>).detail, id = crypto.randomUUID();
      setA({ ...start, entries: [...start.entries, { id, kind, title: "", place: "", from: "", to: "", text: "", proof: [] }].slice(0, MAX_ENTRIES), sections: start.sections.includes(kind === "work" ? "experience" : "education") ? start.sections : [...start.sections, kind === "work" ? "experience" : "education"] });
      setNote(""); setPubNote(""); box.current?.showModal();
      requestAnimationFrame(() => { const last = [...(box.current?.querySelectorAll<HTMLElement>(".fe-entry") ?? [])].at(-1); last?.scrollIntoView({ block: "center" }); last?.querySelector("input")?.focus(); });
    };
    const openImport = () => { setA(start); setNote(""); setPubNote(""); setImporting(true); box.current?.showModal(); requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(".fe-import textarea")?.focus()); };
    window.addEventListener(ADD_ENTRY, open); window.addEventListener(IMPORT_ENTRIES, openImport);
    return () => { window.removeEventListener(ADD_ENTRY, open); window.removeEventListener(IMPORT_ENTRIES, openImport); };
  }, [start]);
  // Bring in from LinkedIn or a résumé: pasted text, or a PDF read here, sorted by Torch into entries the member checks and saves.
  const [importing, setImporting] = useState(false), [pasted, setPasted] = useState(""), [reading, setReading] = useState(""), [importNote, setImportNote] = useState("");
  const bringIn = (text: string) => go(async () => {
    setImportNote(""); const r = await importEntries(text);
    if (!r.ok || !r.entries) return setImportNote(r.message);
    const have = new Set(a.entries.map((e) => `${e.title}|${e.place}`.toLowerCase())), fresh = r.entries.filter((e) => !have.has(`${e.title}|${e.place}`.toLowerCase()));
    const kinds = new Set(fresh.map((e) => (e.kind === "work" ? "experience" : "education") as Section));
    set({ entries: [...a.entries, ...fresh].slice(0, MAX_ENTRIES), sections: [...a.sections, ...[...kinds].filter((k) => !a.sections.includes(k))] });
    setPasted(""); setImportNote(fresh.length ? `${fresh.length} added below, unsigned. Check them, then Save.` : "Those are already here.");
  });
  const readPdf = async (f: File | undefined) => { if (!f) return; setReading(f.name); try { const t = await pdfText(await f.arrayBuffer()); setPasted(t); if (t.length < 20) setImportNote("That PDF has no text to read. Paste the words instead."); } catch { setImportNote("That PDF couldn't be read. Paste the words instead."); } finally { setReading(""); } };
  const save = () => go(async () => { const r = await savePortfolio(a); setNote(r.message); if (r.ok) { box.current?.close(); router.refresh(); } });
  const publish = (on: boolean) => go(async () => { const r = await publishPortfolio(on, handle); setPubNote(r.message); if (r.ok) { setLive(on); if (on) setHandle(handle.toLowerCase().trim()); router.refresh(); } });
  const lead = (id: string) => set({ lead: a.lead.includes(id) ? a.lead.filter((x) => x !== id) : [...a.lead, id].slice(0, MAX_LEAD) });
  const move = <T,>(list: T[], i: number, by: number) => { const l = [...list]; [l[i], l[i + by]] = [l[i + by], l[i]]; return l; };
  const entry = (id: string, x: Partial<Entry>) => set({ entries: a.entries.map((e) => (e.id === id ? { ...e, ...x } : e)) });
  const add = (kind: Entry["kind"]) => set({ entries: [...a.entries, { id: crypto.randomUUID(), kind, title: "", place: "", from: "", to: "", text: "", proof: [] }] });
  const order: { id: string; title: string; signed: number; hidden: boolean }[] = [...a.lead.flatMap((id) => projects.find((p) => p.id === id) ?? []), ...projects.filter((p) => !a.lead.includes(p.id))];
  const parts: Section[] = [...a.sections, ...SECTIONS.map((s) => s.id).filter((s) => !a.sections.includes(s))];
  return (
    <>
      <button type="button" onClick={show} className="btn-line inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[max(12px,0.8125rem)] font-medium"><SlidersHorizontal className="size-3.5" aria-hidden="true" /> Arrange</button>
      <dialog ref={box} className="fe" aria-labelledby="fe-h">
        <header><h2 id="fe-h">Arrange your portfolio</h2><button type="button" className="fe-x" aria-label="Close" onClick={() => box.current?.close()}><X aria-hidden="true" /></button></header>
        <div className="fe-in">
          <section>
            <h3>One link for anyone</h3><p>{live ? "This page is public. Anyone with the link can open it without an account." : "Off until you turn it on. It shows your public projects with their photos and files, and your signed results. Never private or waiting work."}</p>
            <div className="fe-addr"><span>{site}/by/</span><input aria-label="Your address" value={handle} onChange={(e) => setHandle(e.target.value)} maxLength={40} autoCapitalize="none" autoCorrect="off" spellCheck={false} /></div>
            <div className="fe-add">
              {live ? <>
                <button type="button" onClick={() => { void navigator.clipboard.writeText(`${window.location.origin}/by/${start.handle ?? handle}`); setCopied(true); }}>{copied ? "Copied" : "Copy link"}</button>
                {handle !== start.handle && <button type="button" disabled={busy} onClick={() => publish(true)}>Change address</button>}
                <button type="button" disabled={busy} onClick={() => publish(false)}>Turn it off</button>
              </> : <button type="button" disabled={busy || handle.trim().length < 3} onClick={() => publish(true)}>Make it public</button>}
            </div>
            {pubNote && <p role="alert" className="mt-2 text-danger">{pubNote}</p>}
          </section>
          <fieldset><legend className="contents"><h3>Colour</h3></legend>
            <div className="fe-tones">{TONES.map((t) => <label key={t.id} data-tone={t.id}><input type="radio" name="tone" className="sr-only" checked={a.tone === t.id} onChange={() => set({ tone: t.id })} /><i aria-hidden="true" />{t.label}</label>)}</div>
          </fieldset>
          <section>
            <h3>Projects that lead</h3><p>Pick up to {MAX_LEAD}. With none picked, your signed ones lead.</p>
            <ul className="fe-list">{order.map((p) => { const i = a.lead.indexOf(p.id); return (
              <li key={p.id}><label><input type="checkbox" checked={i >= 0} disabled={i < 0 && a.lead.length >= MAX_LEAD} onChange={() => lead(p.id)} /><span>{p.title}{p.hidden ? <small className="!text-muted"> Private, only you see it</small> : p.signed > 0 && <small> {p.signed} signed</small>}</span></label>
                {i >= 0 && a.lead.length > 1 && <Move name={p.title} up={i > 0 ? () => set({ lead: move(a.lead, i, -1) }) : undefined} down={i < a.lead.length - 1 ? () => set({ lead: move(a.lead, i, 1) }) : undefined} />}</li>
            ); })}</ul>
            {!projects.length && <p className="mt-2 text-muted">You have no projects yet.</p>}
          </section>
          <section>
            <h3>Order of the page</h3>
            <ul className="fe-list">{parts.map((s) => { const i = a.sections.indexOf(s), label = SECTIONS.find((x) => x.id === s)!.label; return (
              <li key={s}><label><input type="checkbox" checked={i >= 0} disabled={i >= 0 && a.sections.length === 1} onChange={() => set({ sections: i >= 0 ? a.sections.filter((x) => x !== s) : [...a.sections, s] })} /><span>{label}</span></label>
                {i >= 0 && <Move name={label} up={i > 0 ? () => set({ sections: move(a.sections, i, -1) }) : undefined} down={i < a.sections.length - 1 ? () => set({ sections: move(a.sections, i, 1) }) : undefined} />}</li>
            ); })}</ul>
          </section>
          <section>
            <h3>Experience and education</h3><p>Your own words. Tie a signed result to one, and people can check it.</p>
            {a.entries.map((e) => (
              <div key={e.id} className="fe-entry" role="group" aria-label={e.title || (e.kind === "study" ? "A school or course" : "A job or team")}>
                <label className="w">{e.kind === "study" ? "What you studied" : "What you did"}<input value={e.title} maxLength={100} onChange={(x) => entry(e.id, { title: x.target.value })} placeholder={e.kind === "study" ? "BS, Mechanical engineering" : "Test engineering intern"} /></label>
                <label className="w">Where<input value={e.place} maxLength={100} onChange={(x) => entry(e.id, { place: x.target.value })} /></label>
                <label>From<input type="month" value={e.from.length === 7 ? e.from : ""} onChange={(x) => entry(e.id, { from: x.target.value })} /></label>
                <label>To (empty if it&apos;s now)<input type="month" value={e.to.length === 7 ? e.to : ""} onChange={(x) => entry(e.id, { to: x.target.value })} /></label>
                <label className="w">What you worked on<textarea rows={3} value={e.text} maxLength={600} onChange={(x) => entry(e.id, { text: x.target.value })} /></label>
                {results.length > 0 && <fieldset className="w"><legend className="text-[max(12px,0.8438rem)] font-semibold">Signed results from it</legend>{results.slice(0, 12).map((r) => <label key={r.id} className="k"><input type="checkbox" checked={e.proof.includes(r.id)} disabled={!e.proof.includes(r.id) && e.proof.length >= 4} onChange={() => entry(e.id, { proof: e.proof.includes(r.id) ? e.proof.filter((x) => x !== r.id) : [...e.proof, r.id] })} />{r.title}</label>)}</fieldset>}
                <button type="button" className="fe-quiet w justify-self-start" onClick={() => set({ entries: a.entries.filter((x) => x.id !== e.id) })}>Remove</button>
              </div>
            ))}
            {a.entries.length < MAX_ENTRIES && <div className="fe-add"><button type="button" onClick={() => add("work")}>Add a job or team</button><button type="button" onClick={() => add("study")}>Add a school or course</button></div>}
            <details className="fe-import" open={importing} onToggle={(e) => setImporting(e.currentTarget.open)}>
              <summary>Bring in from LinkedIn or a résumé</summary>
              <p>Copy the Experience and Education parts of your LinkedIn profile and paste them here, or choose your résumé as a PDF. Torch sorts them into entries; nothing is saved until you press Save, and nothing here counts as signed.</p>
              <textarea rows={6} value={pasted} maxLength={16000} placeholder="Paste here" onChange={(e) => setPasted(e.target.value)} aria-label="Text from LinkedIn or your résumé" />
              <div className="fe-add"><button type="button" className="btn-ink" disabled={busy || pasted.trim().length < 20} onClick={() => bringIn(pasted)}>{busy ? <><Loader2 className="mr-1.5 inline size-4 animate-spin" aria-hidden="true" />Reading</> : "Sort it into entries"}</button>
                <label className="fe-quiet"><input type="file" accept="application/pdf" className="sr-only" onChange={(e) => void readPdf(e.target.files?.[0])} />{reading ? `Reading ${reading}` : "Choose a PDF"}</label></div>
              {importNote && <p role="status">{importNote}</p>}
            </details>
          </section>
        </div>
        <footer>{note && <p role="alert">{note}</p>}<button type="button" className="fe-quiet" onClick={() => box.current?.close()}>Cancel</button><button type="button" className="btn-ink" disabled={busy} onClick={save}>{busy && <Loader2 className="mr-1.5 inline size-4 animate-spin" aria-hidden="true" />}Save</button></footer>
      </dialog>
    </>
  );
}
function Move({ name, up, down }: { name: string; up?: () => void; down?: () => void }) {
  return <><button type="button" className="fe-x" disabled={!up} onClick={up} aria-label={`Move ${name} up`}><ArrowUp aria-hidden="true" /></button><button type="button" className="fe-x" disabled={!down} onClick={down} aria-label={`Move ${name} down`}><ArrowDown aria-hidden="true" /></button></>;
}
