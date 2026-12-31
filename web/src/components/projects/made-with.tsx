"use client";
import { WorkVideo } from "@/components/work/work-video";
import { ArrowUpRight, Box, Code2, FileText, Gauge, Image as Pic, LineChart, Wrench, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DocViewer } from "@/components/projects/doc-viewer";
import { ModelViewer } from "@/components/projects/model-viewer";
import { streamableKind, viewUrl } from "@/lib/file-view";
import type { Made, MadeItem, MadeKind } from "@/lib/made-with";
import "./made-with.css";

const ICON: Record<MadeKind, typeof Box> = { cad: Box, code: Code2, data: LineChart, pictures: Pic, papers: FileText, parts: Gauge, tools: Wrench };

/** What a project was made with, in one place: open a part, a drawing or a file right here, or go to where the rest lives. */
export function MadeWith({ made }: { made: Made[] }) {
  const [open, setOpen] = useState<MadeItem | null>(null), box = useRef<HTMLDialogElement>(null);
  const kind = open ? streamableKind(open.name) : null, paper = kind === "pdf" || kind === "text", src = open?.file ? viewUrl(open.file) : "";
  useEffect(() => { if (open && !paper) box.current?.showModal(); }, [open, paper]);
  return (
    <section aria-labelledby="mw-h" className="mw" id="made">
      <h2 id="mw-h">Made with</h2>
      <ul>{made.map((g) => { const I = ICON[g.kind]; return (
        <li key={g.kind} className="pane" data-k={g.kind}><h3><I aria-hidden="true" /> {g.label}</h3><ul>{g.items.slice(0, 6).map((i) => <li key={`${i.name}${i.href ?? i.file ?? ""}`}>
          {i.file && streamableKind(i.name) ? <button type="button" onClick={() => setOpen(i)}><b>{i.name}</b><span>{i.from}</span></button>
            : i.href?.startsWith("#") ? <a href={i.href}><b>{i.name}</b></a>
            : i.href ? <a href={i.href} target="_blank" rel="noopener noreferrer nofollow"><b>{i.name} <ArrowUpRight aria-hidden="true" /></b><span>{i.from}</span></a>
            : <p>{g.kind === "parts" && <span>{i.from}</span>}<b>{i.name}</b></p>}
        </li>)}</ul>{g.items.length > 6 && <a className="mw-all" href="#files">{g.items.length - 6} more in files</a>}</li>
      ); })}</ul>
      <dialog ref={box} className="mw-open" aria-label={open?.name} onClose={() => setOpen(null)} onClick={(e) => { if (e.target === e.currentTarget) box.current?.close(); }}>
        {open && !paper && <div><header><b>{open.name}</b><button type="button" aria-label="Close" onClick={() => box.current?.close()}><X aria-hidden="true" /></button></header>
          {kind === "model" ? <ModelViewer url={src} name={open.name} className="mw-stage" /> : kind === "image" ? <img src={src} alt={open.name} /> // eslint-disable-line @next/next/no-img-element
            : kind === "video" ? <WorkVideo src={src} alt={open.name} live frame /> : null}</div>}
      </dialog>
      <DocViewer file={open?.file && paper ? { id: open.file, name: open.name } : null} onClose={() => setOpen(null)} />
    </section>
  );
}
