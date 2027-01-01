"use client";
import { WorkVideo } from "@/components/work/work-video";
import { ArrowUpRight, Maximize2, Play } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { curveOf, fileWords, peekKind, readCsv, readNotebook, sealedPage, showsStill } from "@/lib/peek";
import { firstPage } from "@/lib/pdf-first";
import { proofSource } from "@/lib/proof-source";
import "./peek.css";

/** The thing itself on a card, whatever kind it is: a page, code, a test log, a notebook, a paper, a recording. `src` is where its
 *  bytes come from, or the file someone just picked. It's read once it's near the screen. */
export function Peek({ name, src, live = false, onOpen }: { name: string; src: string | File; /** It can be run, played or opened here. */ live?: boolean; onOpen?: () => void }) {
  const kind = peekKind(name), box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(typeof src !== "string"), [text, setText] = useState<string | null>(null), [pic, setPic] = useState(""), [bad, setBad] = useState(false), [run, setRun] = useState(false);
  useEffect(() => {
    if (near || !box.current) return;
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) setNear(true); }, { rootMargin: "400px" });
    io.observe(box.current);
    return () => io.disconnect();
  }, [near]);
  useEffect(() => {
    if (!near || kind === "none") return;
    let on = true, url = "";
    const straight = kind === "image" || kind === "video" || kind === "audio" || kind === "model";
    (async () => {
      if (straight) { if (typeof src === "string") setPic(src); else { url = URL.createObjectURL(src); if (on) setPic(url); } return; }
      const blob = typeof src === "string" ? await fetch(src, { credentials: "same-origin" }).then((r) => (r.ok ? r.blob() : Promise.reject(new Error("no")))) : src;
      if (kind === "pdf") { const p = await firstPage(await blob.arrayBuffer()); if (on) setPic(p); return; }
      if (kind === "drawing") { url = URL.createObjectURL(new Blob([await blob.arrayBuffer()], { type: "image/svg+xml" })); if (on) setPic(url); return; }
      const t = await blob.slice(0, kind === "notebook" || kind === "page" ? 6_000_000 : 400_000).text();
      if (on) setText(t);
    })().catch(() => { if (on) setBad(true); });
    return () => { on = false; if (url) URL.revokeObjectURL(url); };
  }, [near, src, kind]);

  const tag = <p className="pkv-tag glass-over"><b>{name}</b><span>{fileWords(name)}</span></p>;
  const open = live && onOpen && <button type="button" className="pkv-open glass-over" onClick={onOpen}><Maximize2 aria-hidden="true" /> Read it all</button>;
  let body: React.ReactNode = null;
  if (bad) body = <p className="pkv-none">This one couldn&apos;t be opened.</p>;
  else if (kind === "none") body = <p className="pkv-none"><b>{fileWords(name)}</b>It can&apos;t be shown here. Add a picture or a PDF of it so people can see it.</p>;
  else if (kind === "image" || kind === "drawing" || kind === "pdf") body = pic && <Image src={pic} alt={name} fill unoptimized className={kind === "image" ? "object-cover" : kind === "pdf" ? "pkv-sheet" : "object-contain p-6"} />;
  else if (kind === "video") body = pic && <WorkVideo src={pic} alt={name} live={live} />;
  else if (kind === "audio") body = pic && live ? <WorkVideo src={pic} alt={name} live sound={name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ")} /> : pic && <div className="pkv-audio"><b>{name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ")}</b><span><Play aria-hidden="true" /> Recording</span></div>;
  else if (kind === "model") body = <p className="pkv-none"><b>{fileWords(name)}</b>{name}. Add a photo of the real thing and it leads.</p>;
  else if (text === null) body = null;
  else if (kind === "page") body = run || showsStill(text) ? <iframe key={String(run)} title={name} sandbox={run ? "allow-scripts" : ""} srcDoc={sealedPage(text)} loading="lazy" tabIndex={run ? 0 : -1} data-run={run || undefined} /> : <Code text={text} />;
  else if (kind === "table") body = <Table text={text} />;
  else if (kind === "notebook") body = <Notebook text={text} />;
  else if (kind === "code") body = <Code text={text} />;
  else body = <div className="pkv-paper"><Words text={text} /></div>;
  return (
    <div ref={box} className="pkv" data-kind={kind} data-live={live || undefined} aria-busy={!body || undefined}>
      {body}
      {kind === "page" && live && text !== null && !run && <button type="button" className="pkv-run" onClick={() => setRun(true)}><Play aria-hidden="true" /> Run it</button>}
      {!run && kind !== "image" && kind !== "video" && kind !== "model" && kind !== "audio" && live && tag}{!run && kind !== "page" && open}
    </div>
  );
}

function Code({ text }: { text: string }) {
  const lines = text.replace(/\t/g, "  ").split("\n"), from = Math.max(0, lines.findIndex((l) => /\S/.test(l) && !/^\s*(import|from|#include|#!|using|package|\/\/|\/\*|\*|#\s)/.test(l)));
  return <pre className="pkv-code" aria-label="The first lines of the code"><code>{lines.slice(from, from + 22).map((l, i) => <span key={i} data-note={/^\s*(\/\/|#|\*|\/\*|<!--|--)/.test(l) || undefined}><i aria-hidden="true">{from + i + 1}</i>{l || " "}</span>)}</code></pre>;
}
function Words({ text }: { text: string }) {
  return <>{text.trim().split(/\n{2,}/).slice(0, 8).map((p, i) => { const h = /^(#{1,4})\s+(.+)/.exec(p); return h ? <h4 key={i}>{h[2]}</h4> : <p key={i}>{p.replace(/[*_`#>]+/g, "").slice(0, 500)}</p>; })}</>;
}
const near = (n: number) => (Math.abs(n) >= 100 ? Math.round(n).toLocaleString("en-US") : String(Number(n.toPrecision(3))));
function Table({ text }: { text: string }) {
  const t = readCsv(text), c = curveOf(t);
  if (!c) return <div className="pkv-table"><table><thead><tr>{t.head.slice(0, 6).map((h, i) => <th key={i}>{h}</th>)}</tr></thead><tbody>{t.rows.slice(0, 9).map((r, i) => <tr key={i}>{r.slice(0, 6).map((x, n) => <td key={n}>{x}</td>)}</tr>)}</tbody></table></div>;
  const xs = c.points.map((p) => p[0]), ys = c.points.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(0, ...ys), y1 = Math.max(...ys);
  const at = ([x, y]: [number, number]) => [((x - x0) / (x1 - x0 || 1)) * 600, 300 - ((y - y0) / (y1 - y0 || 1)) * 280] as const, p = at(c.peak);
  return (
    <figure className="pkv-curve">
      <figcaption>{c.y}<b>{near(c.peak[1])}</b><span>at the top, {c.x} {near(c.peak[0])}</span></figcaption>
      <svg viewBox="0 0 600 310" preserveAspectRatio="none" role="img" aria-label={`${c.y} against ${c.x}, highest at ${near(c.peak[1])}`}><polyline points={c.points.map((q) => at(q).join(",")).join(" ")} vectorEffect="non-scaling-stroke" /></svg>
      <i style={{ left: `${p[0] / 6}%`, top: `${p[1] / 3.1}%` }} aria-hidden="true" />
      <p><span>{near(x0)}</span><span>{c.x}</span><span>{near(x1)}</span></p>
    </figure>
  );
}
function Notebook({ text }: { text: string }) {
  const n = readNotebook(text);
  if (!n.words && !n.code) return <p className="pkv-none">This notebook has nothing in it yet.</p>;
  return <div className="pkv-note" data-pic={n.picture ? "" : undefined}><div>{n.words && <p>{n.words.split("\n").filter(Boolean).slice(0, 2).join(". ")}</p>}{n.code && <pre><code>{n.code.split("\n").slice(0, 9).join("\n")}</code></pre>}{!n.picture && n.printed && <pre className="pkv-said">{n.printed.split("\n").slice(0, 4).join("\n")}</pre>}</div>{n.picture && <Image src={n.picture} alt="What the notebook drew" width={600} height={450} unoptimized />}</div>;
}

export type RepoCard = { name: string; what: string; language: string; stars: number; pushed: string; topics: string[]; license: string; archived: boolean; readme: string };
/** A public GitHub repository as a card: what it is, its language, stars, last push and the start of its README (api/repo-card).
 *  Read once it's on screen; when GitHub says nothing, it's the plain link. */
export function RepoPeek({ url, name, pic }: { url: string; name: string; pic?: string }) {
  const [card, setCard] = useState<RepoCard | null | undefined>(undefined), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; io.disconnect();
      fetch(`/api/repo-card?url=${encodeURIComponent(url)}`).then((r) => r.json()).then((d: Partial<RepoCard>) => setCard(d.name ? (d as RepoCard) : null)).catch(() => setCard(null)); }, { rootMargin: "300px" });
    io.observe(el); return () => io.disconnect();
  }, [url]);
  if (card === null) return <LinkPeek url={url} name={name} pic={pic} />;
  const when = card?.pushed ? new Date(card.pushed).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "";
  return (
    <div ref={box} className="pkv pkv-repo" data-wait={card ? undefined : ""}>
      <p className="pkv-from">Repository · GitHub</p>
      <b>{card?.name ?? name}</b>
      {card?.what && <p className="pkv-what">{card.what}</p>}
      {card && <p className="pkv-facts">{[card.language, card.stars ? `${card.stars.toLocaleString("en-US")} stars` : "", when ? `pushed ${when}` : "", card.license].filter(Boolean).join(" · ")}{card.archived && " · archived"}</p>}
      {card?.readme && <p className="pkv-readme">{card.readme}</p>}
      {card?.topics.length ? <p className="pkv-topics">{card.topics.map((t) => <span key={t}>{t}</span>)}</p> : null}
      <a href={url} target="_blank" rel="noopener noreferrer nofollow">Open it on GitHub <ArrowUpRight aria-hidden="true" /></a>
    </div>
  );
}

/** A link: its page's own picture and title, and which tool it's from. With no picture, the title carries it. */
export function LinkPeek({ url, name, pic, says, closed, live = true }: { url: string; name: string; pic?: string; says?: string; /** Why it couldn't be read. */ closed?: string; live?: boolean }) {
  const from = proofSource(url), [none, setNone] = useState(!pic);
  const words = <><span className="pkv-from">{from?.label ?? "Link"}</span><b>{name || url.replace(/^https?:\/\//, "")}</b>{(closed || says) && <span>{closed || says}</span>}</>;
  return (
    <div className="pkv pkv-link" data-none={none || undefined} data-from={from?.kind}>
      {!none && pic && <img src={pic} alt="" loading="lazy" onError={() => setNone(true)} /> /* eslint-disable-line @next/next/no-img-element */}
      <div className={none ? "pkv-bare" : "pkv-cap glass-over"}>{words}{live && url && <a href={url} target="_blank" rel="noopener noreferrer nofollow">Open it <ArrowUpRight aria-hidden="true" /></a>}</div>
    </div>
  );
}
