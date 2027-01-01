import { JORDAN } from "./cases";

// The interview a visitor runs on /companies (interview-room.tsx): two people with the same line on their
// résumé, one who did the work and one who prepared an answer. The first answers sound alike on purpose,
// because they do. The two moves after it are the ones every brief carries (lib/torch/brief.ts, deeper and
// show). Everyone here is made up, and the page says so. `did`: which candidate did the work.
export type Room = { id: string; field: string; claim: string; did: 0 | 1; rows: { move: string; ask: string; a: [string, string] }[]; tell: string };

const q = JORDAN.brief.questions[0];
const MOVES = ["Ask about the work", "Change one thing", "Ask to see it"] as const;

export const ROOMS: Room[] = [
  { id: "software", field: "Software", claim: "Cut checkout time from 900 ms to 220 ms.", did: 1,
    rows: [
      { move: MOVES[0], ask: q.ask, a: ["It retries with backoff. If that fails, the order is held and the customer sees a clear error.", "It retries once. If that fails too, we hold the order and say so."] },
      { move: MOVES[1], ask: q.deeper!, a: ["We’d follow the same approach, with retries and good monitoring in place.", "That was the worse one. Slow calls kept the page hanging, so we cut them off at 800 ms."] },
      { move: MOVES[2], ask: q.show!, a: ["I don’t have it to hand, but the numbers improved a lot.", "Sure. This drop is the release. That spike is the day I got the timeout wrong."] },
    ],
    tell: "They named a limit they picked, and the day they got it wrong." },
  { id: "mechanical", field: "Mechanical", claim: "Fixed a bracket that kept cracking.", did: 0,
    rows: [
      { move: MOVES[0], ask: "Where did the crack begin, and how could you tell?", a: ["At the edge of the bolt hole. The marks on the broken face fan out from there.", "Near the hole, where the stress is highest. It was a fatigue crack."] },
      { move: MOVES[1], ask: "Say you can’t move the hole. What now?", a: ["Then I’d round the edge. Not thicker plate. I tried that, and it put the weight at the end of the arm.", "I’d go back over the loads and choose the best option for the part."] },
      { move: MOVES[2], ask: "Could you show me the broken one?", a: ["Here. See the smooth half? It grew slowly there, then snapped.", "We didn’t keep it, but the new one has held up well."] },
    ],
    tell: "They’d tried the obvious fix, and knew why it didn’t work." },
  { id: "biology", field: "Biology", claim: "Ran forty plates of a drug test.", did: 1,
    rows: [
      { move: MOVES[0], ask: "When did you throw a plate out?", a: ["Whenever the controls were off. We kept to a strict cutoff.", "Plate six. Its controls had drifted apart, so I couldn’t trust the rest of it."] },
      { move: MOVES[1], ask: "Plate seven drifted half as far. Do you keep it?", a: ["It would depend on the data, but I’d be careful with it.", "I kept it. I’d set the cutoff before the run, and it was just inside. I marked it, though."] },
      { move: MOVES[2], ask: "Could you show me the two plates?", a: ["Those files are with my old lab.", "Sure. On six, the bottom row fades. I think that edge dried out."] },
    ],
    tell: "They’d set the cutoff before the run, and stuck to it." },
];
