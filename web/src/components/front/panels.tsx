import { Check, Link2 } from "lucide-react";
import { Seal } from "@/components/home/braid";
import { JORDAN } from "./cases";

// The card a candidate keeps after they talk to Torch: a raised white sheet like the homepage's signed work.
export function CardPanel() {
  return (
    <figure>
      <div className="bw-sheet text-left">
        <p className="flex items-center justify-between gap-3 text-[13px] text-[var(--bw-muted)]">
          <span>{JORDAN.name}, {JORDAN.role.toLowerCase()}</span>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-[var(--accent-bw)]"><Seal size={16} />Explained to Torch</span>
        </p>
        <p className="mt-3 text-[clamp(1.4rem,2.6vw,1.9rem)] leading-[1.15] font-[420] tracking-[-0.03em]">{JORDAN.work}</p>
        <ul className="mt-5 text-[15.5px] leading-[1.45]">
          {JORDAN.held.map((h) => <li key={h} className="flex gap-2.5 border-t border-[var(--bw-hair)] py-3.5"><Check aria-hidden="true" className="mt-[0.2rem] size-4 shrink-0 text-ok" />{h}</li>)}
        </ul>
        <p className="flex items-center gap-2 border-t border-[var(--bw-hair)] pt-4 text-[14px] text-[var(--bw-muted)]"><Link2 aria-hidden="true" className="size-4 shrink-0" />Shared with two companies. Turn a link off at any time.</p>
      </div>
      <figcaption className="mt-4 text-center text-[12.5px] text-[var(--bw-muted)]">Example card</figcaption>
    </figure>
  );
}
