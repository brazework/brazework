import { Seal } from "@/components/home/braid";

// A result being signed as the scroll passes (film.css .ff-sheet): the name writes itself between the two
// shares of the film in `at`, then the signed mark lands. Always an example.
export function SignSheet({ at: [a, b], where, work, signer, role, date }: { at: [number, number]; where: string; work: string; signer: string; role: string; date: string }) {
  const ink = signer.replace(/^(Prof\.|Dr\.) /, "");
  return (
    <figure className="ff-sheet" aria-label="An example of a signed result">
      <p className="ff-sheet-top"><span>{where}</span><span data-on={b + 0.005} className="ff-stamp"><Seal size={18} />Signed</span></p>
      <p className="ff-sheet-work">{work}</p>
      <div className="ff-pen" data-fill={`${a} ${b}`} style={{ "--ink-w": `${(ink.length * 1.07).toFixed(1)}rem` } as React.CSSProperties}><span aria-hidden="true">x</span><b className="bw-script" aria-hidden="true">{ink}</b><i aria-hidden="true" /></div>
      <figcaption><span>{signer}</span><span>{role}</span><span>{date}</span></figcaption>
    </figure>
  );
}
