import { BadgeCheck, Circle } from "lucide-react";
import { JORDAN } from "./cases";

// The page a company's engineer reads before a call, as an example: what the person explained and what's still unclear. Torch
// guides; it never hands a company a script of questions (2027-01-01). Jordan and the work are made up.
const TOLD = [
  ["Why batching, and not caching", "Explained", "Prices change by the minute, so a cache would have shown old ones."],
  ["How the 220 ms was measured", "Explained", "The slowest one in a hundred, over a week of real traffic, before and after."],
  ["When the price service goes down", "Still unclear", "They said it retries. They didn’t say what the customer sees while it does."],
] as const;

export function SampleBrief() {
  return (
    <figure className="mx-auto max-w-[56rem]">
      <div className="bw-sheet text-left">
        <p className="text-[max(13px,0.9062rem)] text-[var(--bw-muted)]">{JORDAN.name}, {JORDAN.role.toLowerCase()}</p>
        <h3 className="mt-1 text-[clamp(1.5rem,3vw,2.1rem)] font-medium tracking-[-0.035em]">{JORDAN.work}</h3>
        <ul className="mt-5 border-t border-[var(--bw-hair)]">
          {TOLD.map(([what, how, line]) => { const clear = how === "Explained"; return (
            <li key={what} className="grid gap-x-10 gap-y-1 border-b border-[var(--bw-hair)] py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
              <span className="flex items-start gap-2.5 font-medium">{clear ? <BadgeCheck className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden="true" /> : <Circle className="mt-0.5 size-5 shrink-0 text-[var(--bw-muted)]" aria-hidden="true" />}<span>{what}<small className="block text-[max(13px,0.875rem)] font-normal text-[var(--bw-muted)]">{how}</small></span></span>
              <span className="leading-relaxed text-pretty text-[var(--bw-muted)]">{line}</span>
            </li>); })}
        </ul>
      </div>
      <figcaption className="mt-4 text-center text-[max(13px,0.875rem)] text-[var(--bw-muted)]">Example person and work. No score, and your team decides.</figcaption>
    </figure>
  );
}
