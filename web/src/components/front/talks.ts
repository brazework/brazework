import { JORDAN } from "./cases";

// The front page's conversations: what Torch asks someone about their work, what they say, what that leaves
// out, and what the company's engineer asks next. One per kind of work, so a visitor can pick their own.
// Everyone here is made up and the page says so. The software one is Jordan's (cases.ts), whose whole brief
// is further down the page.
export type Talk = { id: string; field: string; work: string; who: string; q: string; a: string; left: string; ask: string; good: string; worry: string };

const slow = JORDAN.brief.questions[0];
export const TALKS: Talk[] = [
  { id: "software", field: "Software", work: JORDAN.work, who: "Jordan, backend engineer",
    q: "What happens at checkout when the price call fails?", a: "It retries once. If that fails too, we hold the order and say so.",
    left: "Jordan didn’t say what happens when it’s slow.", ask: slow.deeper!, good: "A time limit they picked, and why.", worry: "“We’d monitor it,” and no number." },
  { id: "mechanical", field: "Mechanical", work: "A bracket that stopped cracking", who: "Sam, mechanical engineer",
    q: "The bracket kept cracking. Why move the hole instead of using thicker plate?", a: "Thicker plate stopped the crack, but it put more weight at the end of the arm.",
    left: "Sam didn’t say how they found where the crack began.", ask: "Where did the crack begin, and how could you tell?", good: "Marks on the broken face, and what they ruled out.", worry: "“It was fatigue,” and nothing they saw." },
  { id: "biology", field: "Biology", work: "The plate I threw out", who: "Priya, lab scientist",
    q: "You threw out plate six. Why?", a: "Its controls had drifted apart, so I couldn’t trust anything else on it.",
    left: "Priya didn’t say where the cutoff was.", ask: "Plate seven drifted half as far. Do you keep it?", good: "A cutoff set before the run, and why there.", worry: "“It depends,” and no cutoff." },
  { id: "civil", field: "Civil", work: "A hospital on bearings", who: "Amara, structural engineer",
    q: "Why put the hospital on bearings instead of stiffening the frame?", a: "A stiffer frame shakes the equipment harder. On bearings, the ground moves and the building mostly doesn’t.",
    left: "Amara didn’t say what happens where the pipes come in.", ask: "The ground moves 20 cm. What happens to the pipes?", good: "Joints that flex, and the gap left around them.", worry: "Talks only about the frame." },
  { id: "data", field: "Data", work: "Spotting scratched parts", who: "Nadia, data scientist",
    q: "Your model still misses 4% of defects. What do they have in common?", a: "Mostly scratches under glare. The camera washes them out.",
    left: "Nadia didn’t say who labeled the photos.", ask: "Half the labels turn out wrong. How would you have noticed?", good: "Two people labeling the same parts, and how often they agreed.", worry: "“The labels were fine.”" },
];
