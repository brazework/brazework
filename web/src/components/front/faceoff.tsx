import { JORDAN } from "./cases";

// "Assume they used AI": the same question put to two people, one who did the work and one who prepared an
// answer. The first answers sound alike on purpose, because they do. The two moves after it are the ones
// every brief carries (lib/torch/brief.ts, deeper and show). Example answers, and the page says so.
const q = JORDAN.brief.questions[0];
const ROWS = [
  { you: "You ask", say: q.ask, did: "It retries once. If that fails too, we hold the order and say so.", read: "It retries with backoff. If that fails, the order is held and the customer sees a clear error.", note: "Both sound right." },
  { you: "You change one thing", say: q.deeper!, did: "That was the worse one. Slow calls kept the page hanging, so we cut them off at 800 ms.", read: "We’d follow the same approach, with retries and good monitoring in place." },
  { you: "You ask to see it", say: q.show!, did: "Sure. This drop is the release. That spike is the day I got the timeout wrong.", read: "I don’t have it to hand, but the numbers improved a lot." },
];

export function Faceoff() {
  return (
    <div className="face">
      <div className="face-heads" aria-hidden="true"><span /><span>Did the work</span><span>Prepared an answer</span></div>
      <ol>
        {ROWS.map((r, i) => (
          <li key={r.you} className="face-row" data-row={i + 1}>
            <div className="face-ask"><p>{r.you}</p><p className="face-say">{r.say}</p></div>
            <div className="face-a is-did"><p className="face-who">Did the work</p><p>&ldquo;{r.did}&rdquo;</p></div>
            <div className="face-a is-read"><p className="face-who">Prepared an answer</p><p>&ldquo;{r.read}&rdquo;</p></div>
            {r.note && <p className="face-note">{r.note}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}
