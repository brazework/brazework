import { Check, Minus } from "lucide-react";
import { cn } from "@/lib/forge";
import "./brief.css";

// The progress bar: one track per question Torch asked. A track fills with copper where the candidate
// explained their work, stays an open outline where they didn't, and runs a light while they're on it.
// It is the brief's picture (company), the candidate's progress while they answer, and the site's
// example, all the same drawing (brief.css). The words say everything the drawing does.
export type Joint = { label: string; state: "joined" | "open" | "waiting" | "now"; note: string };

export function Seam({ joints, label, className, still }: { joints: Joint[]; label: string; className?: string; still?: boolean }) {
  return (
    <ol className={cn("prog", still && "is-still", className)} aria-label={label}>
      {joints.map((j, i) => (
        <li key={i} data-joint={j.state} style={{ "--i": i } as React.CSSProperties}>
          <span className="prog-word">{j.label}</span>
          <span className="prog-track" aria-hidden="true"><i /></span>
          <span className="prog-note">
            {j.state === "joined" ? <Check aria-hidden="true" /> : j.state === "open" ? <Minus aria-hidden="true" /> : null}{j.note}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** The same bar in a list row. The row says the count in words. */
export function MiniSeam({ answers }: { answers: (boolean | null)[] }) {
  return <span className="prog-mini" aria-hidden="true">{answers.map((a, i) => <i key={i} data-joint={a ? "joined" : a === false ? "open" : "waiting"} />)}</span>;
}
