import { Check } from "lucide-react";
import Link from "next/link";

// Companies on the homepage (who it's for, quiet.tsx): the work check, as /companies sells it today. The example is the
// made-up applicant of the sample report there, and says so.
const SAYS = [
  ["Is the work theirs?", "She wrote the code herself, steadily, over five months."],
  ["Did someone see them do it?", "Her lab supervisor confirmed she built it and fixed its overheating."],
  ["Can they explain it?", "Her answers match the code."],
];

export function Hiring() {
  return (
    <div className="bw-hire">
      <div className="bw-hire-in">
        <h3 className="bw-h2">Hiring?</h3>
        <p className="mt-4 max-w-[26rem] text-[1.0625rem] leading-relaxed text-[var(--bw-muted)]">Send an applicant one link. In about five minutes they show a real project and answer three questions about it. You read a clear report before you spend an interview.</p>
        <p className="mt-7"><Link href="/companies" className="bw-btn">See how a work check works</Link></p>
      </div>
      <div className="bw-hire-ask">
        <p className="bw-hire-t">Work check, example applicant</p>
        <p className="mt-1 text-[1.35rem] leading-snug tracking-[-0.02em]">Rover motor controller</p>
        <dl className="bw-hire-says">
          {SAYS.map(([q, a]) => <div key={q}><dt><Check aria-hidden="true" />{q}</dt><dd>{a}</dd></div>)}
        </dl>
        <p className="mt-auto pt-6 text-[max(13px,0.9062rem)] text-[var(--bw-muted)]">Torch never rejects anyone. Your team decides.</p>
      </div>
    </div>
  );
}
