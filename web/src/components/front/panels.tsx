import { Check, Link2, TriangleAlert } from "lucide-react";
import { BriefSeam } from "@/components/torch/brief-view";
import { JORDAN } from "./cases";

// What stands on the warm panel at the top of /hire and /engineers: the same example interview from each
// side. The company sees what was left unclear and what to ask; the candidate sees the card they keep.
const ask = JORDAN.brief.questions[0];
const Head = ({ note }: { note: string }) => <><p className="talk-who">{note}</p><p className="mt-1.5 text-[clamp(1.9rem,3vw,2.6rem)] leading-[1.05] font-[400] tracking-[-0.038em]">{JORDAN.work}</p></>;

export function BriefPanel() {
  return (
    <figure>
      <Head note={`${JORDAN.name}, ${JORDAN.role.toLowerCase()}`} />
      <div className="mt-7 mb-7"><BriefSeam brief={JORDAN.brief} /></div>
      <div className="talk-card">
        <p className="talk-tag">Ask this first</p>
        <p className="talk-ask">{ask.ask}</p>
        <div className="talk-hear"><p><b><Check aria-hidden="true" />Good answer</b>{ask.good}</p><p><b><TriangleAlert aria-hidden="true" />Worry if</b>{ask.worry}</p></div>
      </div>
      <figcaption className="talk-eg">Example person and work</figcaption>
    </figure>
  );
}

export function CardPanel() {
  return (
    <figure>
      <div className="talk-card">
        <p className="talk-tag">Explained to Torch</p>
        <p className="talk-ask">{JORDAN.work}</p>
        <p className="mt-1.5 text-[16px] text-[#51473f]">{JORDAN.name}, {JORDAN.role.toLowerCase()}</p>
        <ul className="mt-5 border-t border-[#ebe2d8] text-[16px] leading-[1.42]">
          {JORDAN.held.map((h) => <li key={h} className="flex gap-2.5 border-b border-[#ebe2d8] py-3.5"><Check aria-hidden="true" className="mt-[0.2rem] size-4 shrink-0 text-[#15703a]" />{h}</li>)}
        </ul>
        <p className="mt-4 flex items-center gap-2 text-[15px] text-[#51473f]"><Link2 aria-hidden="true" className="size-4 shrink-0" />Shared with two companies. Turn a link off at any time.</p>
      </div>
      <figcaption className="talk-eg">Example card</figcaption>
    </figure>
  );
}
