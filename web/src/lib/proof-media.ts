import { isMediaUrl, isMediaVideoUrl, mediaUrl } from "@/lib/media";

// Photos and videos of the work, uploaded as evidence. New ones are saved as evidence_items with a path in
// the member's own media folder (supabase/verification.sql, evidence_ok). Setup's first photo is saved as
// a link to that same folder, so both shapes are read here.
export type ProofMedia = { type: "image" | "video"; path: string; poster?: string };
export type ShownMedia = { type: "image" | "video"; url: string; poster?: string };

export const MAX_PROOF_MEDIA = 4;
const FILE = /^[A-Za-z0-9._-]+$/;
const IMAGE = /\.(webp|png|jpe?g|gif)$/i;
const VIDEO = /\.(mp4|webm|mov)$/i;

/** What the form sent, checked: only files in this member's own folder, of the right kind, once each. */
export function parseProofMedia(raw: unknown, ownerId: string): ProofMedia[] {
  let list: unknown;
  try { list = typeof raw === "string" && raw ? JSON.parse(raw) : []; } catch { return []; }
  if (!Array.isArray(list)) return [];
  const own = (p: unknown): p is string => typeof p === "string" && p.length <= 300 && p.startsWith(`${ownerId}/`) && FILE.test(p.slice(ownerId.length + 1));
  const seen = new Set<string>();
  const out: ProofMedia[] = [];
  for (const x of list as Record<string, unknown>[]) {
    if (!x || typeof x !== "object" || !own(x.path) || seen.has(x.path)) continue;
    if (x.type === "image" && IMAGE.test(x.path)) out.push({ type: "image", path: x.path });
    else if (x.type === "video" && VIDEO.test(x.path)) out.push({ type: "video", path: x.path, ...(own(x.poster) && IMAGE.test(x.poster) && { poster: x.poster }) });
    else continue;
    seen.add(x.path);
  }
  return out.slice(0, MAX_PROOF_MEDIA);
}

type Item = { type?: string; url?: string; path?: string; poster?: string; after_signing?: boolean };

/**
 * The photos and videos to show, and the links left over. One added after signing stays a link, with its
 * label: shown as a picture it would look like something the signer saw.
 */
export function splitProof<L extends { url: string; after_signing?: boolean }>(items: Item[], links: L[]): { media: ShownMedia[]; links: L[] } {
  const kind = (l: L) => (l.after_signing ? null : isMediaUrl(l.url) ? "image" : isMediaVideoUrl(l.url) ? "video" : null);
  const fromItems = items.flatMap((e): ShownMedia[] => (e.type === "image" || e.type === "video") && e.path && !e.after_signing
    ? [{ type: e.type, url: mediaUrl(e.path), ...(e.type === "video" && e.poster && { poster: mediaUrl(e.poster) }) }] : []);
  const fromLinks = links.flatMap((l): ShownMedia[] => { const k = kind(l); return k ? [{ type: k, url: l.url }] : []; });
  const media = [...fromItems, ...fromLinks].filter((m, i, all) => all.findIndex((x) => x.url === m.url) === i);
  return { media, links: links.filter((l) => !kind(l)) };
}

/**
 * How uploaded proof is saved. A video says it may show on the public page, because the upload told the
 * member so. One without the mark was added when videos were for the signer only, and stays that way
 * (supabase/proof-page.sql, public_verify).
 */
export const savedMedia = (media: ProofMedia[]): (ProofMedia & { public?: true })[] => media.map((m) => (m.type === "video" ? { ...m, public: true as const } : m));

/** Said wherever a photo or video is added. */
export const MEDIA_PUBLIC = "Photos and videos show on the public page if you share this once it's signed.";

/** What Torch is told about files handed to it: that they're the proof, and whether it can see them. `seen`: how many pictures came with the message (lib/ask-photos.ts). */
export function attachedLine(media: ProofMedia[], seen = 0): string {
  const n = (t: ProofMedia["type"], word: string) => { const c = media.filter((m) => m.type === t).length; return c ? `${c} ${word}${c === 1 ? "" : "s"}` : ""; };
  const what = [n("image", "photo"), n("video", "video")].filter(Boolean).join(" and ");
  return what ? `The member attached ${what} of the work. They go on the milestone or signature card by themselves, as its proof, so don't ask for a link. ${seen ? `You can see ${seen === media.length ? "them" : `${seen} of them`}${media.some((m) => m.type === "video") ? " (a video as one still picture)" : ""}: use what is plainly there to name the work, and never guess a number, a result, a place or who anyone is from a picture.` : "You haven't seen them: never say what they show, and go only by the member's words."}` : "";
}

/** The attached files as a request sends them; nothing when there are none. */
export const wireMedia = (media: ProofMedia[]): { media?: ProofMedia[] } => (media.length ? { media: media.map(({ type, path, poster }) => ({ type, path, ...(poster && { poster }) })) } : {});
/** A confirmed milestone or signature card took the attached files with it. */
export const usedMedia = (o: { state: string; kind?: string }) => o.state === "confirmed" && (o.kind === "milestone" || o.kind === "signature");
