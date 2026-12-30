import type Anthropic from "@anthropic-ai/sdk";
import type { ProofMedia } from "@/lib/proof-media";
import { LIMITS, typeOf } from "@/lib/torch/files";

// The photos handed to Torch with "here's what I did", so it can see the work it's writing up. Up to three
// of the member's own files (parseProofMedia already kept only those); a video goes as its still picture.
// A file's own first bytes say what it is, as in lib/torch/files.ts: one that isn't a picture would fail
// the whole question. Anything that can't be loaded is left out, and Torch is told it hasn't seen it.
export const MAX_SEEN = 3;

type Download = (path: string) => Promise<Blob | null>;

export async function askPhotos(media: ProofMedia[], download: Download): Promise<Anthropic.ImageBlockParam[]> {
  const paths = media.map((m) => (m.type === "image" ? m.path : m.poster)).filter((p): p is string => !!p).slice(0, MAX_SEEN);
  const files = await Promise.all(paths.map(async (p) => {
    try {
      const blob = await download(p);
      if (!blob || blob.size > LIMITS.photo) return null;
      const bytes = Buffer.from(await blob.arrayBuffer());
      const type = typeOf(bytes);
      return type && type !== "application/pdf" ? { type, data: bytes.toString("base64") } : null;
    } catch { return null; }
  }));
  return files.flatMap((f) => (f ? [{ type: "image" as const, source: { type: "base64" as const, media_type: f.type, data: f.data } }] : []));
}
