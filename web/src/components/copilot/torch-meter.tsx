import Link from "next/link";
import { EMBER_DAILY_LIMIT } from "@/lib/pricing";
import { cn } from "@/lib/forge";

/** Today's Torch use as a small meter: "9 of 15 left today", with a way on when it's used up. */
export function torchLimit(remaining: number): number {
  return remaining > EMBER_DAILY_LIMIT.free ? EMBER_DAILY_LIMIT.plus : EMBER_DAILY_LIMIT.free;
}

export function TorchMeter({ remaining, className }: { remaining: number; className?: string }) {
  const limit = torchLimit(remaining);
  const left = Math.max(0, Math.min(remaining, limit));
  const pct = Math.round((left / limit) * 100);
  const low = left > 0 && left <= Math.ceil(limit / 5);
  return (
    <div className={cn("flex items-center gap-2 text-xs", className)} data-torch-meter>
      <span role="meter" aria-label="Torch left today" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={left}
        className="relative h-1.5 w-16 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--text)_10%,transparent)]">
        <span className={cn("absolute inset-y-0 left-0 rounded-full transition-[width] duration-500", left === 0 ? "bg-transparent" : low ? "bg-[#d97706]" : "bg-accent")} style={{ width: `${pct}%` }} />
      </span>
      {left === 0
        ? <span className="text-muted">Used up today · refills at midnight UTC · <Link href="/plus" className="font-medium whitespace-nowrap text-text underline-offset-2 hover:underline">More with Plus</Link></span>
        : <span className="tabular-nums text-muted">{left} of {limit} left today</span>}
    </div>
  );
}
