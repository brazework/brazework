import { Check, CircleDashed, Eye, Link2, X } from "lucide-react";
import Image from "next/image";
import { Ember } from "@/components/ember/ember";
import { cn } from "@/lib/forge";
import type { Checked } from "@/lib/torch-check-words";
import "./check.css";

// What Torch saw when it read a milestone's evidence (lib/torch-check.ts), the same on the milestone, the
// sign page and the proof card. Colour is only ever what was seen: green seen, amber in part, grey not.
// Torch is an AI and says so here; it checked, a person signs.

const ICON = { yes: Check, partly: CircleDashed, no: X } as const;
const WORD = { yes: "Seen", partly: "In part", no: "Not seen" } as const;

export type Shot = { src: string; label: string; href?: string };
export function CheckedCard({ c, small = false, className, shots = [] }: { c: Checked; /** On a row: the claims only. */ small?: boolean; className?: string; /** The photos and links it was shown, as themselves. */ shots?: Shot[] }) {
  const when = c.checked_at ? new Date(c.checked_at).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
  const what = [c.counts.photos ? `${c.counts.photos} photo${c.counts.photos === 1 ? "" : "s"}` : "", c.counts.links ? `${c.counts.links} link${c.counts.links === 1 ? "" : "s"}` : "", c.counts.github ? "GitHub" : ""].filter(Boolean).join(", ");
  return (
    <section aria-label="What Torch checked" className={cn("tck", small && "tck-small", className)} data-small={small || undefined}>
      <header className="tck-top">
        <Ember size={small ? 22 : 28} mood="idle" />
        <div><b>Torch read the evidence{when ? ` · ${when}` : ""}</b><span>{what ? `Looked at ${what}. ` : ""}It checks; a person who saw it signs.</span></div>
      </header>
      {shots.length > 0 && <ul className="tck-shots" aria-label="What Torch looked at">{shots.map((x, i) => <li key={i}>{x.src ? <Image src={x.src} alt="" width={208} height={148} unoptimized /> : <span className="tck-link"><Link2 aria-hidden="true" /></span>}<small>{x.label}</small></li>)}</ul>}
      <ol className="tck-claims">
        {c.claims.map((x, i) => { const I = ICON[x.seen]; return (
          <li key={i} data-seen={x.seen}>
            <i aria-hidden="true"><I /></i>
            <div><p className="tck-claim">{x.claim}</p>{(x.saw || x.where) && <p className="tck-saw"><b>{WORD[x.seen]}{x.where ? ` · ${x.where}` : ""}.</b> {x.saw}</p>}</div>
          </li>
        ); })}
      </ol>
      {!small && c.read.length > 0 && <ul className="tck-read" aria-label="What was read">{c.read.map((r, i) => <li key={i}><Eye aria-hidden="true" /><span><b>{r.what}</b> {r.shows}</span></li>)}</ul>}
      {c.missing.length > 0 && <p className="tck-missing"><b>Nothing attached shows:</b> {c.missing.join(". ")}.</p>}
      <p className="tck-line">{c.line} <span>Torch is an AI. It doesn&apos;t sign.</span></p>
    </section>
  );
}
