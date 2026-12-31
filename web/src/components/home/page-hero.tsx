import { cn } from "@/lib/forge";
import { Forge } from "./forge";

// The top of every page around the landing page (2026-12-28): the homepage's own opening. The words sit
// centred in the glowing band, and whatever the page is about (`children`: a deck, a card, a form) rises
// out of it across the seam, as the signed work does on the homepage. `kicker` says who the page is for.
export function PageHero({ id = "top", hid, kicker, title, lead, actions, note, children }: {
  id?: string;
  hid: string;
  kicker?: React.ReactNode;
  title: React.ReactNode;
  lead?: React.ReactNode;
  actions?: React.ReactNode;
  note?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={hid} className="bw-hero bw-page-hero relative isolate">
      <div className="bw-hero-glow" aria-hidden="true" />
      <Forge>
        <div className={cn("relative mx-auto flex w-full max-w-5xl flex-col items-center px-5 pt-[calc(6.5rem+env(safe-area-inset-top))] text-center sm:px-6 md:pt-[calc(8.5rem+env(safe-area-inset-top))]", children ? "pb-36 md:pb-48" : "pb-20 md:pb-28")}>
          {kicker && <p className="bw-rise text-[max(13px,0.875rem)] font-medium text-[var(--film-hot)]">{kicker}</p>}
          <h1 id={hid} className="bw-display bw-rise mt-4 max-w-[18ch] text-[clamp(2.7rem,6.6vw,5.5rem)]">{title}</h1>
          {lead && <p className="bw-rise mt-5 max-w-[38rem] text-[clamp(1.05rem,1.5vw,1.2rem)] leading-relaxed text-pretty text-[var(--film-soft)]" style={{ "--i": 1 } as React.CSSProperties}>{lead}</p>}
          {actions && <div className="bw-rise mt-8 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:items-center" style={{ "--i": 2 } as React.CSSProperties}>{actions}</div>}
          {note && <p className="bw-rise mt-4 max-w-[34rem] text-[max(12px,0.8438rem)] text-[var(--film-soft)]" style={{ "--i": 2 } as React.CSSProperties}>{note}</p>}
        </div>
      </Forge>
      {children && <div className="bw-page-lift">{children}</div>}
    </section>
  );
}
