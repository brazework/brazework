import { KINDS, type Brief, type BriefQuestion, type Marked } from "@/lib/torch/brief";
import { WorkPhoto } from "@/components/work/work-photo";
import type { Pic } from "@/lib/pictures";
import { MarkQuestion } from "@/components/torch/mark-question";

// One candidate's brief as one sheet (2026-12-30), read in under a minute: what they explained, a line each, then the
// two questions, large, with what a good answer sounds like beside them. The rest is folded until it's needed.

const STATE = (clear: boolean | null) => (clear ? ["explained", "Explained"] : clear === false ? ["unclear", "Unclear"] : ["waiting", "Not judged yet"]);

export function Explained({ answers }: { answers: Brief["answers"] }) {
  return (
    <ul className="bf-said" aria-label="What they explained to Torch">
      {answers.map((a) => { const [id, word] = STATE(a.clear); return <li key={a.topic} data-s={id}><b>{a.topic}</b><span>{word}</span>{a.line && <p>{a.line}</p>}</li>; })}
    </ul>
  );
}

export function Questions({ questions, answers, id, marks = [], beside = [] }: { /** The signed work a question is about. */ beside?: ({ pic: Pic; title: string; by: string } | null)[]; questions: BriefQuestion[]; answers?: Brief["answers"]; /** Turns marking on. */ id?: string; marks?: Marked[] }) {
  return (
    <ol className="bf-asks" data-testid="brief-questions">
      {questions.map((q, i) => {
        const from = q.about ? answers?.[q.about - 1] : null;
        return (
          <li key={q.ask}>
            <section aria-label={`Question ${i + 1} to ask`} data-pic={beside[i] ? "" : undefined}>
              {beside[i] && <WorkPhoto pic={beside[i]!.pic}><b>{beside[i]!.title}</b><span>{beside[i]!.by} saw it and signed</span></WorkPhoto>}
              <div className="bf-ask">
                <p className="bf-kind"><i aria-hidden="true">{i + 1}</i>{KINDS[q.kind]}{from && <> · about {from.topic}</>}</p>
                <h2>{q.ask}</h2>
                {q.why && <p className="bf-why">{q.why}</p>}
              </div>
              <div className="bf-hear">
                <p data-k="good"><b>Good answer</b>{q.good}</p>
                <p data-k="worry"><b>Worry if</b>{q.worry}</p>
                {q.deeper && <details><summary>If they answer it well</summary><p><b>Then change one thing</b>{q.deeper}</p>{q.show && <p><b>Ask to see it</b>{q.show}</p>}</details>}
              </div>
              {id && <div className="bf-mark"><MarkQuestion id={id} question={i + 1} saved={marks.find((m) => m.question === i + 1)} /></div>}
            </section>
          </li>
        );
      })}
    </ol>
  );
}
