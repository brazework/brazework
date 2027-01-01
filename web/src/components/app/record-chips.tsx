import { BadgeCheck, Circle, Flame, Hourglass } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/forge";
import { Gem, type GemTone } from "@/components/app/gem";

// The record as chips you can open, for the page heads of School and a class (Home has its own stat
// strip, feed/home-band.tsx). Premium pass (BRA-43/44): each chip is a raised pill with its mark on a
// lit tile in proof's colour: signed green, waiting amber (dashed), a streak copper; never a flat dot.

export type ChipTone = "signed" | "waiting" | "streak" | "neutral";

const TONE: Record<ChipTone, { gem: GemTone; icon: React.ReactNode }> = {
  signed: { gem: "ok", icon: <BadgeCheck /> },
  waiting: { gem: "wait", icon: <Hourglass /> },
  streak: { gem: "brand", icon: <Flame /> },
  neutral: { gem: "neutral", icon: <Circle /> },
};

/** One chip: a lit tile, a bold number and its words ("4 signed", "2 waiting for you", "3-week streak").
 *  `icon` stands in for the tone's own mark on a chip that's a fact rather than a count ("Private to the class"). */
export function RecordChip({ tone, n, children, href, icon, className }: { tone: ChipTone; n?: number | string; children: React.ReactNode; href?: string; icon?: React.ReactNode; className?: string }) {
  const cls = cn(
    "inline-flex h-7 items-center gap-1.5 rounded-full border border-line bg-surface pr-3 pl-1 text-[max(12px,0.8125rem)] whitespace-nowrap text-text-2 shadow-[inset_0_1px_0_var(--raised-top),var(--raised-shadow)]",
    href && "transition hover:border-line-strong hover:text-text",
    className,
  );
  const body = (
    <>
      <Gem tone={TONE[tone].gem} size="xs" className="rounded-full">{icon ?? TONE[tone].icon}</Gem>
      <span>{n !== undefined && <b className={cn("font-semibold tabular-nums", tone === "streak" ? "text-text" : "text-text")}>{n}</b>}{n !== undefined && tone !== "streak" ? " " : ""}{children}</span>
    </>
  );
  return href ? <Link href={href} className={cls}>{body}</Link> : <span className={cls}>{body}</span>;
}

/** The quiet line above a page head's title: where you are (Home's head, feed/home-band.tsx). */
export function HeadEyebrow({ children }: { children: React.ReactNode }) {
  return <p className="flex flex-wrap items-center gap-1.5 text-[max(12px,0.8125rem)] font-medium text-muted">{children}</p>;
}

/** The page head's title, Home's size: bigger than a section's, never a hero. */
export const headTitleCls = "mt-1.5 text-[2.125rem] leading-[1.04] font-[400] tracking-[-0.042em] text-balance break-words sm:text-[2.875rem]";
