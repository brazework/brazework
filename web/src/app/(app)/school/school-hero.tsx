import { HeadEyebrow } from "@/components/app/record-chips";
import { SignedResult } from "@/components/app/signed-result";

// The top of Your school (BRA-79), in the landing page's manner: the school's name in light display
// type, then what the school has to show for itself in one sentence of real numbers (signed results,
// the students and places behind them), the chips for what's waiting, and, for the people who run
// it, the latest signature as a signed card: the work, who did it and where, and the signer's name in
// a pen hand over the printed one. Every number comes from the page's own queries; nothing here is
// sample data.

export type LatestSigned = { title: string; outcome?: string | null; who: string; where: string; signer: string; role?: string; on?: string | null; href?: string };

/** A number in the impact sentence: ink, the rest of the sentence muted. */
export function N({ children }: { children: React.ReactNode }) {
  return <b className="font-[520] text-text tabular-nums">{children}</b>;
}

export function SchoolHero({ eyebrow, name, impact, chips, latest }: { eyebrow: React.ReactNode; name: string; impact?: React.ReactNode; chips?: React.ReactNode; latest?: LatestSigned | null }) {
  return (
    <section aria-label="Where you stand" className="mb-8 pt-1">
      <div className="grid grid-cols-1 items-end gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_19.5rem]">
        <div className="min-w-0">
          <HeadEyebrow>{eyebrow}</HeadEyebrow>
          <h1 className="mt-2 text-[2.375rem] leading-[1.02] font-[380] tracking-[-0.045em] text-balance break-words text-text sm:text-[3.25rem]">{name}</h1>
          {impact && <p className="mt-4 max-w-[38rem] text-[1.1875rem] leading-[1.4] font-[380] tracking-[-0.015em] text-pretty text-muted sm:text-[1.375rem]">{impact}</p>}
          {chips && <div className="mt-4 flex flex-wrap items-center gap-2">{chips}</div>}
        </div>
        {/* The latest signature, as the same signed-result card School, Record and Talent share (BRA-100). */}
        {latest && <SignedResult variant="card" eyebrow="Latest signed" title={latest.title} outcome={latest.outcome} who={latest.who} where={latest.where}
          signer={latest.signer} role={latest.role} on={latest.on} href={latest.href} className="lg:rotate-[-1deg] motion-reduce:transform-none" />}
      </div>
    </section>
  );
}
