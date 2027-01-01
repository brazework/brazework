import { Asks, BriefSeam } from "@/components/torch/brief-view";
import { JORDAN } from "./cases";

// The brief a company's engineer reads, as an example: the real page's own parts (components/torch), so the
// site can't promise a brief the product doesn't make. Jordan and the work are made up.
export function SampleBrief() {
  return (
    <figure className="fp-brief">
      <div className="bench">
        <div className="bench-in pb-[5.25rem]!">
          <p className="bench-s">{JORDAN.name}, {JORDAN.role.toLowerCase()}. Example brief.</p>
          <p className="bench-h mt-2">{JORDAN.work}</p>
          <div className="mt-7"><BriefSeam brief={JORDAN.brief} still /></div>
        </div>
      </div>
      <Asks questions={JORDAN.brief.questions} answers={JORDAN.brief.answers} heading="h3" />
      <figcaption className="sr-only">An example brief. The person and the work are made up.</figcaption>
    </figure>
  );
}
