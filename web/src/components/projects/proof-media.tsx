import type { ShownMedia } from "@/lib/proof-media";
import { cn } from "@/lib/forge";

// Uploaded evidence as the person signing sees it: the photo or video itself, whole. A video never plays
// by itself, and it downloads nothing until it's tapped (lib/media.ts).
export function ProofMediaList({ media, className }: { media: ShownMedia[]; className?: string }) {
  if (!media.length) return null;
  return (
    <div className={cn("flex flex-col items-start gap-3", className)}>
      {media.map((m) => m.type === "video"
        ? <video key={m.url} src={m.url} poster={m.poster} controls playsInline preload="none" aria-label="Video of the work" className="max-h-80 w-full rounded-lg border border-line bg-black object-contain" />
        // eslint-disable-next-line @next/next/no-img-element
        : <img key={m.url} src={m.url} alt="Photo of the work" className="max-h-80 w-auto rounded-lg border border-line object-contain" />)}
    </div>
  );
}
