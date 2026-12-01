import Link from "next/link";
import { cn } from "@/lib/forge";

// The record as chips you can open (Home redesign, 2026-12-01; feed/home-band.tsx): one look for every
// page head that says where someone stands, on Home, School and a class. Proof's colours: signed is a
// green dot, waiting a dashed one, a streak copper (the brand's one warm note, docs/design/app.md).

export type ChipTone = "signed" | "waiting" | "streak" | "neutral";

const DOT: Record<ChipTone, string> = {
  signed: "size-2 rounded-full bg-[var(--ok)]",
  waiting: "size-2 rounded-full border border-dashed border-text-2",
  streak: "size-2 rounded-full bg-[var(--brand)]",
  neutral: "size-2 rounded-full bg-text-2/40",
};

/** One chip: a dot, a bold number and its words ("4 signed", "2 waiting for you", "3-week streak").
 *  `icon` stands in for the dot on a chip that's a fact rather than a count ("Private to the class"). */
export function RecordChip({ tone, n, children, href, icon, className }: { tone: ChipTone; n?: number | string; children: React.ReactNode; href?: string; icon?: React.ReactNode; className?: string }) {
  const cls = cn(
    "inline-flex h-7 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[13px] whitespace-nowrap text-text-2 shadow-[0_1px_2px_rgb(0_0_0/0.04)]",
    href && "transition hover:border-line-strong hover:text-text",
    className,
  );
  const body = (
    <>
      {icon ? <span aria-hidden="true" className="grid place-items-center [&_svg]:size-3.5">{icon}</span> : <span aria-hidden="true" className={DOT[tone]} />}
      <span>{n !== undefined && <b className={cn("font-semibold tabular-nums", tone === "streak" ? "text-[var(--brand)]" : "text-text")}>{n}</b>}{n !== undefined && tone !== "streak" ? " " : ""}{children}</span>
    </>
  );
  return href ? <Link href={href} className={cls}>{body}</Link> : <span className={cls}>{body}</span>;
}

/** The quiet line above a page head's title: a copper dot and where you are. */
export function HeadEyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-[12px] font-medium tracking-[0.01em] text-muted">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-[var(--brand)]" />
      {children}
    </p>
  );
}

/** The page head's title, Home's size: bigger than a section's, never a hero. */
export const headTitleCls = "mt-2 text-[1.75rem] leading-tight font-semibold tracking-[-0.03em] text-balance break-words sm:text-[2rem]";
