import { cn } from "@/lib/forge";

// An icon on a raised, tinted tile (globals.css .gem), in place of flat dots and plain glyphs.
// `tone` keeps proof's colours: ok is signed, wait is waiting (always dashed), brand is the streak.
export type GemTone = "neutral" | "ok" | "wait" | "brand" | "info" | "tag";

const SIZE = { xs: "size-5 rounded-md [&_svg]:size-3", sm: "size-7 rounded-lg [&_svg]:size-3.5", md: "size-8 rounded-[10px] [&_svg]:size-4", lg: "size-10 rounded-xl [&_svg]:size-5" } as const;

export function Gem({ children, tone = "neutral", size = "md", className }: { children: React.ReactNode; tone?: GemTone; size?: keyof typeof SIZE; className?: string }) {
  return (
    <span aria-hidden="true" data-dashed={tone === "wait" ? "" : undefined} className={cn("gem", tone !== "neutral" && `gem-${tone}`, SIZE[size], className)}>
      {children}
    </span>
  );
}
