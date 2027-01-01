"use client";
import { Camera, Loader2, Video, X } from "lucide-react";
import { useRef } from "react";
import { PROOF_ACCEPT, type ProofUpload } from "@/components/projects/use-proof-upload";
import { cn } from "@/lib/forge";

// A photo or video handed to Torch with what you did. It goes on the card Torch prepares as the proof;
// Torch looks at up to three of them to write the card (lib/ask-photos.ts).
export function AttachButton({ up, label = "Choose a photo or video for Torch", className }: { up: ProofUpload; label?: string; className?: string }) {
  const file = useRef<HTMLInputElement>(null);
  const busy = up.sending !== null;
  return (
    <>
      <input ref={file} type="file" accept={PROOF_ACCEPT} multiple className="sr-only" tabIndex={-1} aria-label={label} onChange={(e) => { void up.add(e.target.files); e.target.value = ""; }} />
      <button type="button" disabled={busy || up.full} onClick={() => file.current?.click()} aria-label="Add a photo or video" title="Add a photo or video"
        className={cn("grid size-8 shrink-0 place-items-center rounded-full text-muted transition hover:bg-hover hover:text-text disabled:opacity-50", className)}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
      </button>
    </>
  );
}

/** What's attached, each one removable. `sent`: a card may already show them, so the files stay. */
export function AttachedList({ up, sent = false, className }: { up: ProofUpload; sent?: boolean; className?: string }) {
  if (!up.media.length && !up.error && up.sending === null) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5 text-xs", className)}>
      {up.media.length > 0 && (
        <ul aria-label="Attached for Torch" className="flex flex-wrap gap-1.5">
          {up.media.map((m) => (
            <li key={m.path} className="inline-flex max-w-56 items-center gap-1.5 rounded-full border border-line bg-surface py-1 pr-1 pl-2.5 text-text-2">
              {m.type === "video" ? <Video className="size-3.5 shrink-0 text-muted" /> : <Camera className="size-3.5 shrink-0 text-muted" />}
              <span className="truncate">{m.name}</span>
              <button type="button" aria-label={`Remove ${m.name}`} onClick={() => up.remove(m, sent)} className="grid size-6 shrink-0 place-items-center rounded-full text-faint hover:bg-hover hover:text-text"><X className="size-3.5" /></button>
            </li>
          ))}
        </ul>
      )}
      {up.sending !== null && <span role="status" className="text-muted">Uploading{up.sending > 0 ? ` ${Math.round(up.sending * 100)}%` : ""}</span>}
      {up.error && <span role="alert" className="text-danger">{up.error}</span>}
    </div>
  );
}
