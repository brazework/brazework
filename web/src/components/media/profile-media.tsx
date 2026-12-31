"use client";
import { Camera, ImagePlus, Loader2, Trash2 } from "lucide-react";
import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/ui";
import { cn } from "@/lib/forge";
import { mediaUrl } from "@/lib/media";
import { setProfileMedia } from "@/lib/projects";
import { UploadError, removeUploaded, uploadMedia } from "@/lib/upload";

// A cover banner, editable on your own profile (Record, sleek pass 2026-11-30): a slim strip with the
// workspace's 1px edge. Until they add a photo it's a soft surface in the theme's own colours.
export function CoverBanner({ path, editable, userId, className }: { path?: string; editable: boolean; userId: string; className?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const pick = async (file: File) => {
    setError("");
    setBusy(true);
    try {
      const item = await uploadMedia(file, userId, { maxSide: 2400 });
      if (item.type !== "image") { await removeUploaded(item.path); throw new UploadError("Covers have to be photos."); }
      start(async () => { const r = await setProfileMedia("cover", item.path); if (!r.ok) { setError(r.message); await removeUploaded(item.path); } setBusy(false); });
    } catch (e) {
      setError(e instanceof UploadError ? e.message : "Upload failed.");
      setBusy(false);
    }
  };
  // Buttons sit on the photo (dark glass) or on the plain surface (the theme's own surface).
  const onPhoto = Boolean(path);
  const chip = onPhoto ? "border-white/15 bg-black/45 text-white hover:bg-black/60" : "border-line bg-surface/90 text-text hover:bg-hover";
  return (
    <div className={cn("group relative h-24 overflow-hidden rounded-xl border border-line sm:h-32", className)}>
      {path ? <Image src={mediaUrl(path)} alt="" fill sizes="(min-width: 768px) 768px, 100vw" className="object-cover" priority /> : <div aria-hidden="true" className="cover-empty absolute inset-0" />}
      {editable && (
        <>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pick(f); }} />
          <div className="absolute top-2.5 right-2.5 z-20 flex gap-1.5">
            <button type="button" onClick={() => input.current?.click()} disabled={busy} className={cn("inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[max(12px,0.75rem)] font-medium backdrop-blur transition active:scale-95", chip)}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : <ImagePlus className="size-3.5" />} {path ? "Change cover" : "Add a cover"}
            </button>
            {path && !busy && (
              <button type="button" aria-label="Remove cover" onClick={() => start(async () => { await setProfileMedia("cover", ""); })} className={cn("grid size-8 place-items-center rounded-md border backdrop-blur transition", chip)}><Trash2 className="size-3.5" /></button>
            )}
          </div>
          {error && <p role="alert" className="absolute top-2.5 left-2.5 z-20 rounded-md bg-bg/90 px-2.5 py-1 text-xs text-danger">{error}</p>}
        </>
      )}
    </div>
  );
}

// The profile photo, with a camera button on your own profile.
export function ProfilePhoto({ path, first, last, editable, userId, size = 84 }: { path?: string; first: string; last: string; editable: boolean; userId: string; size?: number }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const pick = async (file: File) => {
    setError("");
    setBusy(true);
    try {
      const item = await uploadMedia(file, userId, { maxSide: 640 });
      if (item.type !== "image") { await removeUploaded(item.path); throw new UploadError("Profile photos have to be photos."); }
      start(async () => { const r = await setProfileMedia("avatar", item.path); if (!r.ok) { setError(r.message); await removeUploaded(item.path); } setBusy(false); });
    } catch (e) {
      setError(e instanceof UploadError ? e.message : "Upload failed.");
      setBusy(false);
    }
  };
  return (
    <div className="relative inline-flex">
      <Avatar first={first} last={last} size={size} src={path ? mediaUrl(path) : null} className={size < 72 ? "border border-line text-xl" : "border-4 border-surface text-3xl"} />
      {editable && (
        <>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pick(f); }} />
          <button type="button" onClick={() => input.current?.click()} disabled={busy} aria-label={path ? "Change profile photo" : "Add a profile photo"} className={cn("absolute grid place-items-center rounded-full border-2 border-surface bg-accent-grad text-on-accent shadow-lg transition hover:scale-110 active:scale-95", size < 72 ? "-right-1 -bottom-1 size-7 [&_svg]:size-3.5" : "right-0 bottom-0 size-9 [&_svg]:size-4")}>
            {busy ? <Loader2 className="animate-spin" /> : <Camera />}
          </button>
          {error && <p role="alert" className="absolute top-full left-0 mt-2 w-56 text-xs text-danger">{error}</p>}
        </>
      )}
    </div>
  );
}
