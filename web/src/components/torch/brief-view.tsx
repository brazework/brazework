import { Check, TriangleAlert } from "lucide-react";
import { KINDS, type Brief, type BriefQuestion, type Marked } from "@/lib/torch/brief";
import { MarkQuestion } from "./mark-question";
import { Seam, type Joint } from "./seam";

// The brief a company's engineer reads before their interview: the seam (what was explained, what
// wasn't), then the two questions standing on it. Read in about two minutes; marked in ten seconds.
export const jointsOf = (b: Brief): Joint[] => b.answers.map((a) => ({
  label: a.topic, state: a.clear ? "joined" : a.clear === false ? "open" : "waiting", note: a.clear ? "Explained" : a.clear === false ? "Unclear" : "Not judged yet",
}));

/** Before there's a brief: how far the candidate's link has got. */
export const BriefSeam = ({ brief, still }: { brief: Brief; still?: boolean }) => <Seam joints={jointsOf(brief)} label="What they explained to Torch" still={still} />;

/** The two cards. `id` turns marking on (a real interview); without it they're for reading only. */
export function Asks({ questions, answers, id, marks = [], heading = "h2" }: { questions: BriefQuestion[]; answers?: Brief["answers"]; id?: string; marks?: Marked[]; heading?: "h2" | "h3" }) {
  const H = heading;
  return (
    <div className="asks-box">
      <div className="asks" data-testid="brief-questions">
        {questions.map((q, i) => {
          const from = q.about ? answers?.[q.about - 1] : null;
          return (
            <section key={q.ask} className="lift ask" aria-label={`Question ${i + 1} to ask`}>
              <div className="ask-top"><span className="ask-n" aria-hidden="true">{i + 1}</span><span>{KINDS[q.kind]}{from ? <> · about {from.topic}</> : null}</span></div>
              <H className="ask-q">{q.ask}</H>
              <p className="ask-why">{q.why}</p>
              <div className="wells">
                <p className="well is-good"><b><Check aria-hidden="true" />Good answer</b>{q.good}</p>
                <p className="well is-worry"><b><TriangleAlert aria-hidden="true" />Worry if</b>{q.worry}</p>
              </div>
              {q.deeper ? (
                <div className="turn">
                  <p><b>Then change one thing</b>{q.deeper}</p>
                  {q.show && <p><b>Ask to see it</b>{q.show}</p>}
                </div>
              ) : <span aria-hidden="true" />}
              {id ? <MarkQuestion id={id} question={i + 1} saved={marks.find((m) => m.question === i + 1)} /> : <span aria-hidden="true" />}
            </section>
          );
        })}
      </div>
    </div>
  );
}
