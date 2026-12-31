"use client";
import { LostFile } from "@/components/work/lost-file";
import { WorkVideo } from "@/components/work/work-video";
import { AppWindow, AudioLines, Box, FileArchive, FileCode2, FileImage, FileSpreadsheet, FileText, FileVideo, FolderOpen, GitBranch, Link2, Presentation, Ruler, Trash2 } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LinkPeek, Peek, RepoPeek } from "@/components/work/peek";
import { ModelViewer } from "@/components/projects/model-viewer";
import { DocViewer } from "@/components/projects/doc-viewer";
import { viewableKind, viewUrl, type FileSource } from "@/lib/file-view";
import { PhotoViewer } from "@/components/media/photo-viewer";
import { cn, timeAgo } from "@/lib/forge";
import { peekKind } from "@/lib/peek";
import { extOf, githubRepo, kindOfFile, sizeLabel, type FileKind } from "@/lib/project-file-types";
import { removeProjectFile } from "@/lib/project-files";
import { removePostFile } from "@/lib/post-files";

export type ProjectFileItem = { id: number; kind: "file" | "link"; name: string; size: number | null; url: string | null; added_by: string; created_at: string; post_id?: string | null; src?: string | null; source?: FileSource };
// Where a file's bytes come from: its signed preview link when the page made one (a project's photos and
// videos), otherwise the app's viewing route for that kind of file (lib/file-view.ts).
const srcOf = (it: ProjectFileItem) => it.src ?? viewUrl(it.id, it.source ?? "project");
const viaRoute = (it: ProjectFileItem) => !it.src;

const ICONS: Record<FileKind, typeof FileText> = { image: FileImage, video: FileVideo, model: Box, pdf: FileText, doc: FileText, sheet: FileSpreadsheet, slides: Presentation, cad: Ruler, code: FileCode2, archive: FileArchive, text: FileText, page: AppWindow, audio: AudioLines };

// Files and links attached to a project's updates. Shown two ways: under each update (just that
// update's attachments), and as the project's Files (everything, newest first). Adding happens in
// "Post an update"; here you look, and whoever added a file (or the owner) can remove it.
//
// Someone else's work is for looking at, not taking (supabase/project-files-view-only.sql): a 3D model
// shows in the viewer you can turn, and a PDF or text file opens in a reader on the page. Only the
// Nothing here downloads, for anyone: there are no download buttons, and outside the team Storage
// won't hand over the original either.
// projectId is null for a post that isn't a project update: its files are the post's own (post-files.sql),
// and ownerId is the post's author.
export function ProjectFiles({ projectId, items, me, ownerId, variant = "folder" }: { projectId: string | null; items: ProjectFileItem[]; me: string; ownerId: string; variant?: "folder" | "update" }) {
  const router = useRouter();
  const [note, setNote] = useState<string | null>(null);
  const models = items.filter((i) => i.kind === "file" && kindOfFile(i.name) === "model");
  // A 3D part is a file like any other: it opens in the viewer when someone asks for it, and closes again.
  const [shown, setShown] = useState<number | null>(null);
  const featured = models.find((m) => m.id === shown);
  const [reading, setReading] = useState<{ id: number; name: string; source?: FileSource } | null>(null);
  // A video that never finished uploading: whoever added it is offered another go, and nobody else sees it.
  const [lost, setLost] = useState<number[]>([]);
  const media = items.filter((i) => i.kind === "file" && (!lost.includes(i.id) || i.added_by === me) && (kindOfFile(i.name) === "image" || kindOfFile(i.name) === "video" || (variant === "folder" && kindOfFile(i.name) === "audio")));
  const docs = items.filter((i) => i.kind === "file" && !["model", "image", "video", ...(variant === "folder" ? ["audio"] : [])].includes(kindOfFile(i.name) ?? ""));
  const links = items.filter((i) => i.kind === "link");
  // On an update, the first file or link with nothing better to look at is shown as what it is, at full size.
  const seen = variant === "update" && !models.length && !media.length ? docs.find((d) => peekKind(d.name) !== "none") ?? links[0] ?? docs[0] : undefined;
  // Pictures open in the pop-up viewer (FIX-247), stepping through this list's pictures.
  const pictures = media.filter((m) => kindOfFile(m.name) === "image");
  const [viewing, setViewing] = useState<number | null>(null);
  if (!items.length) return null;

  const remove = async (it: ProjectFileItem) => {
    if (!confirm(`Remove "${it.name}" from this project?`)) return;
    const r = it.source === "post" || !projectId ? await removePostFile(it.id) : await removeProjectFile(projectId, it.id);
    if (r.ok) router.refresh(); else setNote(r.message);
  };
  const canRemove = (it: ProjectFileItem) => it.added_by === me || ownerId === me;
  const removeBtn = (it: ProjectFileItem, className?: string) => canRemove(it) ? (
    <button type="button" onClick={() => remove(it)} aria-label={`Remove ${it.name}`} title="Remove" className={cn("grid size-8 shrink-0 place-items-center rounded-full text-faint transition hover:bg-hover hover:text-danger", className)}><Trash2 className="size-4" /></button>
  ) : null;

  const body = (
    <>
      {/* 3D parts, each one click away. */}
      {models.length > 0 && (
        <div className={variant === "folder" ? "mt-5" : ""}>
          {featured && <div onContextMenu={(e) => e.preventDefault()}><ModelViewer key={`${featured.source ?? "project"}-${featured.id}`} url={viewUrl(featured.id, featured.source ?? "project")} name={featured.name} className="aspect-[5/4] sm:aspect-[16/10]" /></div>}
          <div className={cn("flex flex-wrap items-center gap-1.5", featured && "mt-2")}>
            {models.map((m) => (
              <span key={m.id} className={cn("inline-flex items-center gap-1 rounded-full border pr-1 pl-3 text-xs", m.id === featured?.id ? "border-text bg-hover" : "border-line")}>
                <button type="button" onClick={() => setShown(m.id === shown ? null : m.id)} aria-pressed={m.id === featured?.id} title={m.id === featured?.id ? "Close the 3D view" : "View in 3D"} className="inline-flex h-9 items-center gap-1.5"><Box className="size-3.5" /> <span className="max-w-48 truncate">{m.name}</span> <span className="text-muted">{m.id === featured?.id ? "Close" : "Open in 3D"}</span></button>
                {removeBtn(m, "size-6")}
              </span>
            ))}
          </div>
        </div>
      )}

      {media.length > 0 && (
        <ul className={cn("grid grid-cols-3 gap-2 sm:grid-cols-4", (variant === "folder" || models.length > 0) && "mt-4")}>
          {media.map((m) => (
            <li key={m.id} className={cn("group relative overflow-hidden rounded-2xl", ["video", "audio"].includes(kindOfFile(m.name) ?? "") ? "col-span-full" : "aspect-square border border-line bg-surface-2")}>
              {kindOfFile(m.name) === "image" ? (
                // A small resized copy through the image optimizer, not the full original (FIX-75).
                <button type="button" onClick={() => setViewing(pictures.findIndex((p) => p.id === m.id))} aria-label={`Open picture ${pictures.findIndex((p) => p.id === m.id) + 1} of ${pictures.length}`} className="relative size-full"><Image src={srcOf(m)} alt={m.name} fill sizes="(min-width: 640px) 160px, 33vw" unoptimized={viaRoute(m)} className="object-cover" /></button>
              ) : ["video", "audio"].includes(kindOfFile(m.name) ?? "") ? (
                lost.includes(m.id) ? (projectId ? <LostFile project={projectId} id={m.id} /> : null) : <WorkVideo src={srcOf(m)} alt={m.name} live frame onLost={() => setLost((l) => [...l, m.id])} sound={kindOfFile(m.name) === "audio" ? m.name : ""} />
              ) : (
                <span className="grid size-full place-items-center p-2 text-center text-xs text-muted">{m.name}</span>
              )}
              {removeBtn(m, "absolute top-1 right-1 bg-black/50 text-white opacity-0 group-hover:opacity-100 focus:opacity-100")}
            </li>
          ))}
        </ul>
      )}

      {seen && <div className="pf-stage">{seen.kind === "link" ? (githubRepo(seen.url ?? "") ? <RepoPeek url={seen.url ?? ""} name={seen.name} pic={`/api/link-picture/${seen.id}`} /> : <LinkPeek url={seen.url ?? ""} name={seen.name} pic={`/api/link-picture/${seen.id}`} />) : <Peek name={seen.name} src={viewUrl(seen.id, seen.source ?? "project")} live onOpen={viewableKind(seen.name) ? () => setReading({ id: seen.id, name: seen.name, source: seen.source }) : undefined} />}{removeBtn(seen, "absolute top-2 right-2 bg-black/50 text-white")}</div>}
      {docs.length + links.length > (seen ? 1 : 0) && (
        <ul className={cn("divide-y divide-line rounded-2xl border border-line", (variant === "folder" || models.length > 0 || media.length > 0 || seen) && "mt-4")}>
          {links.filter((l) => l !== seen).map((l) => {
            const repo = l.url ? githubRepo(l.url) : null;
            return (
              <li key={l.id} className="flex items-center gap-3 px-3 py-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2">{repo ? <GitBranch className="size-4" /> : <Link2 className="size-4 text-muted" />}</span>
                <a href={l.url ?? "#"} target="_blank" rel="noopener noreferrer nofollow" className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium hover:underline">{l.name}</span>
                  <span className="block truncate text-xs text-muted">{repo ? "GitHub repository" : l.url?.replace(/^https?:\/\//, "")}</span>
                </a>
                {removeBtn(l)}
              </li>
            );
          })}
          {docs.filter((d) => d !== seen).map((d) => {
            const Icon = ICONS[kindOfFile(d.name) ?? "text"];
            const readable = !!viewableKind(d.name);
            const meta = [extOf(d.name).toUpperCase(), sizeLabel(d.size), variant === "folder" ? timeAgo(d.created_at) : ""].filter(Boolean).join(" · ");
            const label = (
              <>
                <span className={cn("block truncate text-sm font-medium", readable && "hover:underline")}>{d.name}</span>
                <span suppressHydrationWarning className="block truncate text-xs text-muted">{readable ? meta : `${meta} · No preview for this file type`}</span>
              </>
            );
            return (
              <li key={d.id} className="flex items-center gap-3 px-3 py-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2"><Icon className="size-4 text-muted" /></span>
                {/* Read it on the page when it can be shown. */}
                {readable ? (
                  <button type="button" onClick={() => setReading({ id: d.id, name: d.name, source: d.source })} aria-label={`Read ${d.name}`} className="min-w-0 flex-1 text-left">{label}</button>
                ) : (
                  <span className="min-w-0 flex-1">{label}</span>
                )}
                {removeBtn(d)}
              </li>
            );
          })}
        </ul>
      )}
      {note && <p role="alert" className="mt-2 text-xs text-danger">{note}</p>}
      <DocViewer file={reading} onClose={() => setReading(null)} />
      <PhotoViewer count={pictures.length} index={viewing} onIndex={setViewing} onClose={() => setViewing(null)}>
        {viewing !== null && pictures[viewing] && (
          <div className="relative mx-auto h-[min(80dvh,900px)] w-full">
            <Image src={srcOf(pictures[viewing])} alt={pictures[viewing].name} fill sizes="92vw" unoptimized={viaRoute(pictures[viewing])} className="object-contain" />
          </div>
        )}
      </PhotoViewer>
    </>
  );

  if (variant === "update") return <div aria-label="Attachments" className={seen ? "pf-seen" : "-mt-2 rounded-3xl border border-line bg-surface/50 p-3"}>{body}</div>;
  return (
    <section aria-labelledby="files-title" className="glass-card rounded-3xl p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="files-title" className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight"><FolderOpen className="size-5 text-muted" /> Files</h2>
        <span className="text-xs text-muted">{items.length} item{items.length === 1 ? "" : "s"}, from the project&apos;s updates</span>
      </div>
      {body}
    </section>
  );
}
