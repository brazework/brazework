"use client";
import { useState } from "react";
import { MAX_PROOF_MEDIA, type ProofMedia } from "@/lib/proof-media";
import { getBrowserClient } from "@/lib/supabase/client";
import { UploadError, removeUploaded, uploadMedia } from "@/lib/upload";

export const PROOF_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime";
export type AddedMedia = ProofMedia & { name: string };

// Photos and videos added as proof, from the logging form (proof-picker.tsx) or handed to Torch
// (components/copilot/attach.tsx): uploaded to the member's own folder as they're picked.
export function useProofUpload() {
  const [media, setMedia] = useState<AddedMedia[]>([]);
  const [sending, setSending] = useState<number | null>(null); // 0 to 1 while a file goes up
  const [error, setError] = useState("");
  /** Uploads them, and gives back what went up. */
  const add = async (files: Iterable<File> | null): Promise<AddedMedia[]> => {
    const picked = [...(files ?? [])].slice(0, MAX_PROOF_MEDIA - media.length);
    const got: AddedMedia[] = [];
    if (!picked.length) return got;
    setError("");
    setSending(0);
    try {
      const { data: { user } } = await getBrowserClient().auth.getUser();
      if (!user) throw new UploadError("Log in again to add a photo or video.");
      for (const f of picked) {
        const item = await uploadMedia(f, user.id, { onProgress: setSending });
        const one: AddedMedia = { type: item.type, path: item.path, ...(item.poster && { poster: item.poster }), name: f.name };
        got.push(one);
        setMedia((m) => [...m, one]);
      }
    } catch (e) {
      setError(e instanceof UploadError ? e.message : "That didn't upload. Try again, or add a link instead.");
    } finally { setSending(null); }
    return got;
  };
  /** `keep`: take it off the list but leave the file, when a card may already show it. */
  const remove = (m: AddedMedia, keep = false) => {
    setMedia((all) => all.filter((x) => x.path !== m.path));
    if (keep) return;
    void removeUploaded(m.path);
    if (m.poster) void removeUploaded(m.poster);
  };
  /** Empties the list and leaves the files: they're on a card, or on saved work. */
  const clear = () => { setMedia([]); setError(""); };
  return { media, sending, error, setError, add, remove, clear, full: media.length >= MAX_PROOF_MEDIA };
}
export type ProofUpload = ReturnType<typeof useProofUpload>;
