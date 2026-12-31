import { Globe } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { OpenProject } from "@/lib/open-projects";
import "./open.css";

/** Torch lays out how to build something like this open project, toward the person's own goal. */
export const buildLikeHref = (p: OpenProject) => `/copilot?q=${encodeURIComponent(`Help me build something like “${p.title}” (${p.maker}${p.tools.length ? `, built with ${p.tools.slice(0, 4).join(", ")}` : ""}), aimed at my own goal. Lay out the steps, the parts and tools, what each step would prove, and what to log and get signed along the way. Then offer to start it as a project on my record, with this plan as its first update and a note that the plan was drafted with Torch, so what I build and explain myself stays separate from what the AI wrote.`)}`;

export const OpenMark = () => <span className="op-mark"><Globe aria-hidden="true" /> Open project, from the web</span>;

/** A real public project in the feed: its photos, the one thing worth knowing, and whose it is. */
export function OpenCard({ p }: { p: OpenProject }) {
  const more = p.photos.slice(1, 4);
  return (
    <article className="sc oq" aria-label={`Open project: ${p.title}`}>
      <Link prefetch={false} href={`/open/${p.slug}`} className="pc-stage oq-look" data-more={more.length > 1 || undefined} tabIndex={-1} aria-hidden="true">
        <span><Image src={p.photos[0].src} alt="" fill unoptimized sizes="(min-width: 40rem) 40rem, 100vw" /></span>
        {more.length > 1 && more.slice(0, 2).map((x) => <span key={x.src}><Image src={x.src} alt="" fill unoptimized sizes="14rem" /></span>)}
      </Link>
      <div className="sc-card glass-over">
        <OpenMark />
        <h3 className="sc-title"><Link prefetch={false} href={`/open/${p.slug}`}>{p.title}</Link></h3>
        <p className="oq-line">{p.line}</p>
        <p className="oq-by">{p.maker}</p>
      </div>
    </article>
  );
}

const hostOf = (href: string) => { try { return new URL(href).hostname.toLowerCase(); } catch { return ""; } };
const isHost = (host: string, site: string) => host === site || host.endsWith(`.${site}`);
const fromOf = (p: OpenProject) => { const h = hostOf(p.source.href); return isHost(h, "github.com") ? "GitHub" : isHost(h, "nasa.gov") ? "NASA" : h.replace(/^www\./, ""); };
/** "NASA image, public domain" is "Public domain" once the source is named beside it. */
const licenceOf = (p: OpenProject) => { const x = p.licence.name.split(", ").at(-1)!; return x[0].toUpperCase() + x.slice(1); };

/** The same in Explore: smaller, in a row of others. */
export function OpenTile({ p, big = false, wide = false }: { p: OpenProject; big?: boolean; wide?: boolean }) {
  return (
    <Link prefetch={false} href={`/open/${p.slug}`} className="ot" data-big={big || undefined} data-wide={wide || undefined}>
      <Image src={p.photos[0].src} alt="" fill unoptimized sizes={big ? "60vw" : "30vw"} style={big ? undefined : { objectPosition: p.focus }} />
      <span className="ot-say glass-over"><b>{big ? p.title : p.name}</b><span>{p.maker}</span><span className="ot-from"><Globe aria-hidden="true" /> Open project · {fromOf(p)} · {licenceOf(p)}</span></span>
    </Link>
  );
}
