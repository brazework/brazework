import { Check, FileCode, Table2 } from "lucide-react";
import { MARKS } from "@/lib/torch/brief";
import "@/components/torch/brief.css";
import { JORDAN } from "./cases";
import { StepDemo } from "./step-demo";

// How a Torch interview goes, on one panel: what they share, what Torch asks, the brief, and the marks after. It follows the
// same made-up engineer as the hero's software scene and the company's sample report (cases.ts).
const [first, second] = JORDAN.talk, ask = JORDAN.brief.questions[0];
const STEPS = [
  { title: "They tell Torch about their work", body: "One thing they built: a photo, a report or a few sentences. No account.", view: (
    <>
      <p className="fp-doc-t">{JORDAN.work}</p>
      <p className="fp-doc-b">{JORDAN.said}</p>
      <ul className="fp-files">
        <li><FileCode aria-hidden="true" />{JORDAN.files[0]}</li>
        <li><Table2 aria-hidden="true" />{JORDAN.files[1]}</li>
      </ul>
    </>
  ) },
  { title: "Torch asks three questions", body: "About their own decisions, one at a time. About ten minutes in all.", view: (
    <>
      <p className="fp-q"><span>Torch</span>{first[0]}</p>
      <p className="fp-a"><span>Jordan</span>{first[1]}</p>
      <p className="fp-q"><span>Torch</span>{second[0]}</p>
    </>
  ) },
  { title: "Your engineer gets the brief", body: "What was explained, what wasn't, two questions to ask, and one thing to change. Two minutes to read.", view: (
    <>
      <p className="fp-tag">Ask this</p>
      <p className="fp-doc-t">{ask.ask}</p>
      <div className="wells"><p className="well is-good"><b><Check aria-hidden="true" />Good answer</b>{ask.good}</p></div>
      <div className="turn"><p><b>Then change one thing</b>{ask.deeper}</p></div>
    </>
  ) },
  { title: "You mark how it went", body: "One press for each question after the call. Over time, you see which questions tell you the most.", view: (
    <>
      <p className="fp-tag">After the call: how did they answer?</p>
      <p className="fp-doc-t">{ask.ask}</p>
      <div className="mark-track mt-6!" aria-hidden="true">{MARKS.map((m) => <span key={m.id} className="mark-key grid place-items-center text-center" aria-pressed={m.id === "held_up" ? "true" : undefined}>{m.label}</span>)}</div>
      <p className="fp-doc-b text-[15px]!">Only your team sees this. The candidate never does.</p>
    </>
  ) },
];

export function InterviewDemo() {
  return <StepDemo id="interview" label="How a Torch interview goes" steps={STEPS} />;
}
