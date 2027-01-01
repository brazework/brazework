"use client";
import { ArrowRight, Globe2, Lock, Trash2 } from "lucide-react";
import { useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { BrandLogo } from "@/components/brand-logos";
import { ToolMenu } from "@/components/app/tool-menu";
import { askDeleteProject } from "@/components/projects/ask-delete";
import { deleteProject, setProjectPrivate } from "@/lib/projects";
import { Seam } from "@/components/app/seam";
import { WorkLook } from "@/components/app/work-look";
import { LogBox, type Start } from "@/components/work/log-box";
import { WaysIn } from "@/components/work/ways-in";
import { withoutTitle, sentences } from "@/lib/in-short";
import type { Look } from "../feed/look";
import "./board.css";

export type Mine = { id: string; title: string; summary: string; private: boolean; look: Look | null; signed: { id: string; title: string; by: string; role: string; open: boolean } | null; signedCount: number; waiting: string | null; latest: string };

/** Your projects under the one box that adds to them (components/work/log-box.tsx). */
export function Board({ projects, files, torch, start }: { projects: Mine[]; files: boolean; torch: boolean; /** Shared from another app or the browser button. */ start?: string }) {
  const top = useRef<HTMLDivElement>(null), calm = useReducedMotion();
  const [given, setGiven] = useState<Start | undefined>(start ? { text: start, n: 0 } : undefined);
  const hand = (project: string, list?: FileList) => { setGiven((g) => ({ project, files: list ? [...list] : undefined, n: (g?.n ?? 0) + 1 })); top.current?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" }); };
  return (
    <>
      <div ref={top} className="pane"><LogBox projects={projects} files={files} start={given} extra={torch ? <Link className="ab-pick" href="/copilot?q=Import%20my%20GitHub%20repo%20as%20a%20project"><BrandLogo mark="github" className="size-4" /> From GitHub</Link> : undefined} /></div>
      <WaysIn />
      {projects.length > 0 ? (
        <section aria-label="Your projects">
          <ul className="pb">{projects.map((p) => <Card key={p.id} p={p} files={files} onAdd={() => hand(p.id)} onFiles={(l) => hand(p.id, l)} />)}</ul>
        </section>
      ) : <p className="pb-none">It becomes a page with your photo, what it is, and room for the person who saw it to sign. Anything counts: a part, an experiment, a program, a repair.</p>}
    </>
  );
}

function Card({ p, files, onAdd, onFiles }: { p: Mine; files: boolean; onAdd: () => void; onFiles: (l: FileList) => void }) {
  const router = useRouter(), [pending, start] = useTransition(), [msg, setMsg] = useState("");
  const run = (fn: () => Promise<{ ok: boolean; message: string }>) => start(async () => { const r = await fn(); setMsg(r.ok ? "" : r.message); if (r.ok) router.refresh(); });
  const [over, setOver] = useState(false), line = sentences(withoutTitle(p.title, p.summary))[0] || (p.latest !== p.title ? p.latest : "");
  return (
    <li data-over={over || undefined} aria-busy={pending || undefined} onDragOver={(e) => { if (files && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }} onDrop={(e) => { if (files) { e.preventDefault(); setOver(false); onFiles(e.dataTransfer.files); } }}>
      <div className="pb-look">{p.look ? <Link href={`/projects/${p.id}`} tabIndex={-1} aria-hidden="true"><span inert><WorkLook look={p.look} alt="" /></span></Link> : <button type="button" onClick={onAdd}>Add a photo</button>}</div>
      <div className="glass-over pb-in">
        <h2><Link href={`/projects/${p.id}`}>{p.title}</Link>{p.private && <Lock aria-label="Only you can see this" />}</h2>
        {line && <p className="pb-line">{line}</p>}
        {p.signed ? <Seam title={p.signed.title} by={p.signed.by} role={p.signed.role} href={p.signed.open ? `/v/${p.signed.id}` : `/projects/${p.id}#milestones`} /> : p.waiting ? <p className="pb-wait"><i aria-hidden="true" /><span><b>{p.waiting}</b>Waiting for a signature</span></p> : null}
        <div className="pb-do">{!p.signed && !p.waiting && <Link href={`/projects/${p.id}?ask=1#milestones`}>Ask someone to sign <ArrowRight aria-hidden="true" /></Link>}<button type="button" onClick={onAdd} aria-label={`Add an update to ${p.title}`}>Add an update</button>
          <ToolMenu label={`More for ${p.title}`} className="pb-more" tools={[
            { label: p.private ? "Make public" : "Make private", icon: p.private ? <Globe2 /> : <Lock />, off: pending, run: () => run(() => setProjectPrivate(p.id, !p.private)) },
            { label: "Delete project", danger: true, icon: <Trash2 />, off: pending, run: async () => { if (await askDeleteProject(p.title, p.signed ? p.signedCount : 0, p.private)) run(() => deleteProject(p.id)); } },
          ]} /></div>
        {msg && <p role="alert" className="text-xs text-danger">{msg}</p>}
      </div>
    </li>
  );
}
