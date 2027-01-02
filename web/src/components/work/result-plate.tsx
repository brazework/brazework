import { BadgeCheck } from "lucide-react";
import { figureOf, type Figure } from "@/lib/result-figure";
import "./result-plate.css";

/** What the signed title says, drawn. It adds nothing the title doesn't say, so a screen reader hears only the title. */
function Draw({ f }: { f: Figure }) {
  if (f.kind === "change") return (
    <div className="rp-change">
      <p><i style={{ width: `${Math.max(f.a * 100, 2)}%` }} /><span>{f.from} {f.unit}</span></p>
      <p data-now><i style={{ width: `${Math.max(f.b * 100, 2)}%` }} /><b>{f.to}<small>{f.unit}</small></b></p>
    </div>
  );
  const big = <b>{f.value}<small>{f.unit}</small></b>;
  if (f.kind === "count") return <div className="rp-count">{big}<p>{Array.from({ length: f.value }, (_, i) => <i key={i} />)}</p></div>;
  if (f.kind === "dial") return (
    <div className="rp-dial">{big}
      <svg viewBox="0 0 100 100">{Array.from({ length: 60 }, (_, i) => <line key={i} x1="50" y1="5" x2="50" y2={i % 5 ? 12 : 16} transform={`rotate(${i * 6} 50 50)`} data-on={i < f.value || undefined} />)}</svg>
    </div>
  );
  return <div className="rp-value">{big}</div>;
}

/** Only the number, drawn, where the title already stands beside it. */
export function ResultFigure({ f }: { f: Figure }) { return <div className="rp rp-only" data-kind={f.kind} aria-hidden="true"><div className="rp-fig"><Draw f={f} /></div></div>; }

/** One signed result with no photo: its number drawn large, what it was, and who saw it and signed. */
export function ResultPlate({ title, by, href, children }: { title: string; by: string; /** Only once the person said yes. */ href?: string; children?: React.ReactNode }) {
  const f = figureOf(title);
  return (
    <div className="rp" data-kind={f?.kind ?? "words"}>
      {f && <div className="rp-fig" aria-hidden="true"><Draw f={f} /></div>}
      <div className="rp-words">
        <p className="rp-title">{href ? <a href={href} target="_blank" rel="noopener">{title}</a> : title}</p>
        {by && <p className="rp-by"><BadgeCheck aria-hidden="true" /><span>{by} saw it and signed</span></p>}
        {children}
      </div>
    </div>
  );
}
