import { Handshake } from "lucide-react";
import { sponsoredBy } from "@/lib/sponsor-badges";

// The "Sponsored by [Company]" chip, beside the other badges on a club or project (Linear BRA-108). Neutral
// ink, not a proof colour: in the app, colour means proof (globals.css).
export function SponsoredChip({ company, compact = false }: { company: string; compact?: boolean }) {
  return (
    <span title={sponsoredBy(company)} className={`inline-flex max-w-full items-center gap-1 rounded-md border border-border bg-surface-2 px-2 font-medium text-text-2 ${compact ? "text-[11px] leading-5" : "text-[12px] leading-6"}`}>
      <Handshake className={compact ? "size-3" : "size-3.5"} aria-hidden />
      <span className="truncate">{sponsoredBy(company)}</span>
    </span>
  );
}
