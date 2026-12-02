import { Check } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/forge";
import type { Tier } from "@/lib/pricing";

// The price list's pieces (lib/pricing.ts). /pricing walks each audience's plans as a journey
// (pricing-tour.tsx); where nothing locks, an audience's plans sit side by side in one panel (TierGrid).
// Server-rendered, no state.
export function TierGrid({ tiers }: { tiers: Tier[] }) {
  return (
    <div className={cn("mt-4 grid grid-cols-1 overflow-hidden rounded-[1.25rem] border border-line bg-surface md:divide-x md:divide-line", tiers.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2")}>
      {tiers.map((t, i) => <TierCard key={t.id} t={t} first={i === 0} />)}
    </div>
  );
}

function TierCard({ t, first }: { t: Tier; first: boolean }) {
  return (
    <div className={cn("flex flex-col p-6 sm:p-8", !first && "border-t border-line md:border-t-0")}>
      <h4 className="text-sm font-medium text-muted">{t.name}</h4>
      <p className="mt-2 text-3xl font-semibold tracking-tight">{t.price}</p>
      <p className="mt-1 text-sm text-muted">{t.note}</p>
      <ul className="mt-6 flex flex-1 flex-col gap-2.5 text-[15px] text-text-2">
        {t.points.map((x) => <li key={x} className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0 text-ok" />{x}</li>)}
      </ul>
      <TierCta t={t} className="mt-8" />
    </div>
  );
}

export function TierCta({ t, className }: { t: Tier; className?: string }) {
  return <Link href={t.cta.href} className={cn("inline-flex h-11 items-center justify-center self-start rounded-lg px-5 text-[15px] font-medium transition", t.featured ? "bg-accent text-on-accent hover:opacity-90" : "border border-line-strong hover:bg-hover", className)}>{t.cta.label}</Link>;
}
