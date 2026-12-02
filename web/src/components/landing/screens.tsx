import { ChevronLeft, Plus } from "lucide-react";
import { cn } from "@/lib/forge";

// The pieces the story screens are drawn with (sticky-story.tsx, inside iphone.tsx): an app bar, rows,
// people and buttons in the app's own look. A screen is 300 × 652 px, scaled onto the iPhone's glass;
// its top 46 px sit under the status bar and Dynamic Island, its bottom 26 px around the home
// indicator. Example content only.

export function Screen({ title, sub, children, className }: { title: string; sub?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className="flex h-full flex-col">
      <div className="px-4 pt-[56px] pb-3">
        <p className="text-[24px] leading-tight font-bold tracking-[-0.02em]">{title}</p>
        {sub && <p className="mt-0.5 text-[12px] text-muted">{sub}</p>}
      </div>
      <div className={cn("min-h-0 flex-1 overflow-hidden px-3.5 pt-1 pb-[30px]", className)}>{children}</div>
    </div>
  );
}

// A conversation, the way Messages draws one: the other side's picture and name centred under the
// island, the thread anchored to the bottom so new messages push older ones up, and the compose bar.
export function Chat({ face, name, children }: { face: React.ReactNode; name: string; children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <div className="relative z-10 flex flex-col items-center gap-1 border-b border-line bg-surface/85 pt-[50px] pb-2.5 backdrop-blur-md">
        <ChevronLeft className="absolute top-[60px] left-2.5 size-5 text-brand" aria-hidden="true" />
        {face}
        <p className="text-[11px] font-medium">{name}</p>
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-end gap-2 overflow-hidden px-3 pb-2">{children}</div>
      <div className="flex items-center gap-2 px-2.5 pt-1 pb-[30px]">
        <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-2 text-muted"><Plus className="size-4" /></span>
        <span className="flex h-8 min-w-0 flex-1 items-center rounded-lg border border-line px-3 text-[13px] text-faint">Message {name}</span>
      </div>
    </div>
  );
}

export function Face({ name, tone = 0 }: { name: string; tone?: number }) {
  const initials = name.replace(/^(Prof\.|Dr\.)\s*/, "").split(/\s+/).map((w) => w[0]).slice(0, 2).join("");
  const tints = ["#e8946a", "#7aa7ff", "#7fd1a8", "#d9a6ff", "#f2c46d"];
  return <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full text-[10px] font-semibold text-[#14151a]" style={{ background: tints[tone % tints.length] }}>{initials}</span>;
}

export function Row({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex items-center gap-2.5 rounded-xl border border-line bg-surface-2/60 px-3 py-2.5 text-[13px]", className)}>{children}</div>;
}

export function Pill({ children, on }: { children: React.ReactNode; on?: boolean }) {
  return <span className={cn("inline-flex h-6 items-center rounded-full border px-2.5 text-[11px] whitespace-nowrap", on ? "border-transparent bg-brand text-bg" : "border-line text-text-2")}>{children}</span>;
}

export function Bubble({ me, children, className }: { me?: boolean; children: React.ReactNode; className?: string }) {
  return <div className={cn("max-w-[85%] rounded-[18px] px-3 py-2 text-[13px] leading-snug", me ? "ml-auto rounded-br-[5px] bg-accent text-on-accent" : "rounded-bl-[5px] bg-surface-2", className)}>{children}</div>;
}
