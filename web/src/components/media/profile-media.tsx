"use client";
import { Camera, ImagePlus, Loader2, Trash2 } from "lucide-react";
import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import { Avatar } from "@/components/ui";
import { cn } from "@/lib/forge";
import { mediaUrl } from "@/lib/media";
import { setProfileMedia } from "@/lib/projects";
import { UploadError, removeUploaded, uploadMedia } from "@/lib/upload";

// A cover banner, editable on your own profile. Card pass (2026-12-01): the top of the profile's hero
// card, full-bleed, taller, with a soft shade at the foot of a photo so the card below reads as one
// piece. Until they add a photo it's a soft light in the theme's own colours (.cover-empty).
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
  const chip = onPhoto ? "border-white/20 bg-black/35 text-white hover:bg-black/55" : "border-[var(--card-edge)] bg-surface/80 text-text shadow-[var(--shadow)] hover:bg-surface";
  return (
    <div className={cn("group relative h-24 overflow-hidden rounded-xl border border-line sm:h-32", className)}>
      {path ? <Image src={mediaUrl(path)} alt="" fill sizes="(min-width: 1024px) 1100px, 100vw" className="object-cover" priority /> : <div aria-hidden="true" className="cover-empty absolute inset-0" />}
      {path && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/25 to-transparent" />}
      {editable && (
        <>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pick(f); }} />
          <div className="absolute top-3 right-3 z-20 flex gap-1.5">
            <button type="button" onClick={() => input.current?.click()} disabled={busy} className={cn("inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[12px] font-medium backdrop-blur-md transition active:scale-95", chip)}>
              {busy ? <Loader2 className="size-3.5 animate-spin" /> : <ImagePlus className="size-3.5" />} {path ? "Change cover" : "Add a cover"}
            </button>
            {path && !busy && (
              <button type="button" aria-label="Remove cover" onClick={() => start(async () => { await setProfileMedia("cover", ""); })} className={cn("grid size-8 place-items-center rounded-lg border backdrop-blur-md transition", chip)}><Trash2 className="size-3.5" /></button>
            )}
          </div>
          {error && <p role="alert" className="absolute top-3 left-3 z-20 rounded-lg bg-bg/90 px-2.5 py-1 text-xs text-danger">{error}</p>}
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
      <Avatar first={first} last={last} size={size} src={path ? mediaUrl(path) : null} className={size < 72 ? "border border-line text-xl" : "border-4 border-surface text-3xl shadow-[0_2px_6px_rgb(0_0_0/0.08),0_12px_28px_-10px_rgb(0_0_0/0.25)]"} />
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
