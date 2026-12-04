import { BadgeCheck } from "lucide-react";
import Link from "next/link";
import { Gem } from "@/components/app/gem";
import { HeadEyebrow } from "@/components/app/record-chips";

// The top of Your school (BRA-79), in the landing page's manner: the school's name in light display
// type, then what the school has to show for itself in one sentence of real numbers (signed results,
// the students and places behind them), the chips for what's waiting, and, for the people who run
// it, the latest signature as a signed card: the work, who did it and where, and the signer's name in
// a pen hand over the printed one. Every number comes from the page's own queries; nothing here is
// sample data.

export type LatestSigned = { title: string; who: string; where: string; signer: string; role?: string; on?: string | null; href?: string };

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
        {latest && <SignedCard s={latest} />}
      </div>
    </section>
  );
}

// The latest signature, as on the landing page's signed cards: the work, then the signer's hand.
function SignedCard({ s }: { s: LatestSigned }) {
  const on = s.on ? new Date(`${s.on}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : null;
  const body = (
    <>
      <div className="flex items-center gap-2 text-[12px] text-muted">
        <Gem tone="ok" size="xs" className="rounded-full"><BadgeCheck /></Gem>
        <span>Latest signed{on ? `, ${on}` : ""}</span>
      </div>
      <p className="mt-3 line-clamp-2 text-[16px] leading-snug font-medium tracking-[-0.01em] text-text">{s.title}</p>
      <p className="mt-1 truncate text-[13px] text-muted">{s.who} · {s.where}</p>
      <div className="mt-4 border-t border-line pt-2">
        <p className="sig truncate text-[28px] leading-none text-text" aria-hidden="true">{s.signer}</p>
        <p className="mt-1.5 text-[12px] text-faint">Signed by <span className="text-text-2">{s.signer}</span>{s.role ? `, ${s.role}` : ""}</p>
      </div>
    </>
  );
  const cls = "panel-raised block rounded-2xl p-5 lg:rotate-[-1deg] lg:transition-transform lg:duration-300 motion-reduce:transform-none";
  return s.href
    ? <Link href={s.href} className={`${cls} hover:rotate-0`}>{body}</Link>
    : <div className={cls}>{body}</div>;
}
