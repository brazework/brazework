"use client";
import { WorkVideo } from "@/components/work/work-video";
import { Box, Check, Loader2, Lock, Plus, Upload } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ModelViewer } from "@/components/projects/model-viewer";
import { cn } from "@/lib/forge";
import { ACCEPT_ATTR } from "@/lib/project-file-types";
import { checkFiles, notAdded, sendFiles } from "@/lib/work-files";
import "./home.css";
import type { Piece } from "./my-work";

/** A signed result on a project, for a page other people read. */
export type Signed = { id: string; title: string; by: string; role: string };

/** One piece of work. On a profile (`signed`) it says what was signed and by whom, and someone else's (`own` false) can't be added to. */
export function WorkCard({ p, own = true, signed, big = false }: { p: Piece; own?: boolean; signed?: Signed[]; big?: boolean }) {
  const router = useRouter();
  const pick = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [in3d, setIn3d] = useState(false);
  const add = async (list: FileList | null) => {
    const { ok, no } = await checkFiles(list);
    setNote(no.length ? notAdded(no) : "");
    if (!ok.length) return;
    setBusy("Uploading…");
    const failed = await sendFiles(p.id, ok, setBusy).catch(() => ok.map((f) => f.name));
    setBusy("");
    if (failed.length) setNote(`${failed.join(", ")} didn't upload. Try again.`);
    router.refresh();
  };
  const show3d = p.model && (in3d || !p.cover);
  return (
    <li className="hm-card" data-big={big || undefined} data-over={over || undefined}
      onDragOver={!own ? undefined : (e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
      onDrop={!own ? undefined : (e) => { e.preventDefault(); setOver(false); if (!busy) void add(e.dataTransfer.files); }}>
      <input ref={pick} type="file" multiple accept={ACCEPT_ATTR} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { const el = e.target; void add(el.files).then(() => { el.value = ""; }); }} />
      <div className="hm-cover">
        {show3d ? <ModelViewer url={p.model!.src} name={p.model!.name} className="size-full" />
          : p.cover?.kind === "image" ? <Link href={`/projects/${p.id}`} tabIndex={-1} aria-hidden="true" className="absolute inset-0"><Image src={p.cover.src} alt="" fill sizes="(min-width: 1280px) 340px, (min-width: 640px) 45vw, 92vw" className="object-cover" /></Link>
          : p.cover ? <WorkVideo src={p.cover.src} alt={p.cover.name} live />
          : !own ? <p className="hm-words">{signed?.[0]?.title ?? p.title}</p>
          : <button type="button" onClick={() => pick.current?.click()} disabled={!!busy} className="hm-empty"><Upload aria-hidden="true" /><b>Add a photo, video or 3D model</b><span>Or drop any file here</span></button>}
        {(busy || over) && <div className="hm-veil" role="status">{busy ? <><Loader2 className="size-4 animate-spin" aria-hidden="true" /> {busy}</> : <>Drop to add to this project</>}</div>}
      </div>
      <div className="hm-card-in">
        <Link href={`/projects/${p.id}`} className="hm-title">{p.hidden && <Lock className="size-3.5 text-faint" aria-label="Private" />}<span className="truncate">{p.title}</span></Link>
        <div className="flex items-center gap-1">
          {p.model && p.cover && <button type="button" onClick={() => setIn3d(!in3d)} aria-pressed={in3d} className="hm-icon" aria-label={in3d ? "Show the photo" : "View in 3D"} title={in3d ? "Show the photo" : "View in 3D"}><Box aria-hidden="true" /></button>}
          {own && p.files > 0 && <button type="button" onClick={() => pick.current?.click()} disabled={!!busy} className="hm-icon" aria-label={`Add files to ${p.title}`} title="Add files"><Plus aria-hidden="true" /></button>}
        </div>
        {signed ? signed.length ? (
          <div className="hm-signed">
            {signed.slice(0, big ? 2 : 1).map((r) => <p key={r.id}><Link href={`/v/${r.id}`} prefetch={false}>{r.title}</Link><span>Signed by {r.by}{r.role ? `, ${r.role}` : ""}</span></p>)}
          </div>
        ) : <p className="hm-meta">{p.waiting && own ? "Waiting for a signature" : "Not signed yet"}</p> : (
        <p className="hm-meta">
          <span className={cn(p.signed ? "text-ok" : p.waiting ? "text-text-2" : "")}><i data-s={p.signed ? "signed" : p.waiting ? "waiting" : "none"} aria-hidden="true" />{p.signed ? `${p.signed} signed` : p.waiting ? `${p.waiting} waiting` : "Not signed yet"}</span>
          {p.explained && <span><Check aria-hidden="true" />Explained</span>}
          {p.files > 0 && <span>{p.files} {p.files === 1 ? "file" : "files"}</span>}
        </p>
        )}
      </div>
      {note && <p role="alert" className="px-3.5 pb-3 text-[max(12px,0.8125rem)] text-danger">{note}</p>}
    </li>
  );
}
