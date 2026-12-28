// The example work the public site tells its story with, in one place, so the conversation, the sample
// interview, the card and the company's brief all say the same thing. Every person is made up.
import type { Brief } from "@/lib/torch/brief";
import type { Field } from "@/lib/torch/rules";

/** One question Torch might ask in every field it takes (lib/torch/rules.ts FIELDS). The type makes a new
 *  field need its question here, so the site's list and the product's can't drift apart. */
export const FIELD_ASKS: Record<Exclude<Field, "lab_science" | "other">, string> = {
  biology: "What would have made you throw a plate out?", chemistry: "The yield went up. How do you know it wasn't leftover solvent?", physics: "How did you rule out a second star causing the dip?",
  environment: "How did you tell the trend apart from one wet year?", medicine: "Who did you leave out of the study, and why?",
  software: "You batched the price lookups. Why not cache them?", data: "What do the defects it still misses have in common?", security: "How did you know the attacker was really out?",
  aerospace: "What accounts for the last 0.4 m of the landing?", chemical: "What changed between the bench and the plant?", civil: "How much room did you leave for the base to move?", electrical: "Why a second filter, and not a bigger capacitor?",
  materials: "Where did the crack start, and how could you tell?", mechanical: "Why 24 teeth on the sun gear, and not 25?", robotics: "What does it do when a sensor goes quiet?",
  math: "How close is that route to the best possible one?", technician: "How did you find the fault?",
};

/** Jordan's checkout, followed from the first conversation through the interview to the page a company reads. */
export const JORDAN = {
  name: "Jordan Ellis", role: "Backend engineer", work: "A faster checkout",
  said: "Batched the price lookups at checkout. At peak, p95 went from 900 ms to 220 ms.",
  files: ["price-batching.diff", "checkout-latency.csv"],
  talk: [
    [FIELD_ASKS.software, "Prices change through the day, and a cached one could charge someone the wrong amount. One batched call was fast enough without that risk."],
    ["How did you measure the 900 and the 220?"],
  ] as [string, string?][],
  held: ["Traced the slow checkout to price lookups made one at a time, and batched them", "Said how the 900 ms and 220 ms were measured: p95 at peak, a week either side of the release", "Explained why a cache could have charged people the wrong price"],
  brief: {
    by: "torch",
    answers: [
      { topic: "batching, not caching", clear: true, line: "Explained why a cache could have charged people the wrong price" },
      { topic: "measuring the 220 ms", clear: true, line: "Said how the 900 ms and 220 ms were measured" },
      { topic: "when the price call fails", clear: false, line: "Said it retries, and stopped there" },
    ],
    questions: [
      { ask: "The batched price call times out at checkout. What does the customer see?", why: "Jordan told Torch it retries, but not what happens if the retry fails too.",
        good: "One behavior they chose, such as holding the order or showing a clear error, and why.", worry: "“It wouldn’t fail,” or a list of things you could do.",
        deeper: "Now it’s slow, not down. What changes?", show: "Could you show me the graph you watched?", kind: "problem", about: 3 },
      { ask: "Take me back to finding it. What were you looking at when you knew?", why: "The fix was explained well. How it was found wasn’t.",
        good: "Something on the screen: a trace, a count of calls, and what they’d ruled out first.", worry: "Jumps straight to the fix.",
        deeper: "Say the lookups had been fine. Where would you have looked next?", show: "Could you sketch what the page was calling, and in what order?", kind: "steps", about: 1 },
    ],
  } satisfies Brief as Brief,
};
