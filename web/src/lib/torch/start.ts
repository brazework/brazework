// For someone staring at "What did you build, fix or figure out?" with nothing in mind: four easier questions
// that jog the memory. Torch never makes up a project or a task for them, since the whole point is work they did.
export type Way = { id: string; q: string; hint: string; eg: string };

export const WAYS: Way[] = [
  { id: "fixed", q: "What broke, and you fixed it?", hint: "A machine, some code, a bike, a test that kept failing.", eg: "Pump that kept resetting our board" },
  { id: "made", q: "What did you make for a class, club or team?", hint: "Your own part counts, even a small one.", eg: "Wiring for our club's drone" },
  { id: "tested", q: "What did you test or measure?", hint: "A lab result, a load test, a survey.", eg: "Why our lab's blanks showed a signal" },
  { id: "easier", q: "What did you make easier at work?", hint: "A spreadsheet, a script, a better way to do a job.", eg: "Spreadsheet that catches late orders" },
];

/** The last whole day a link surely works, wherever they are: the day before it runs out, in UTC. */
export function backBy(expires: string): string {
  const t = Date.parse(expires);
  return Number.isNaN(t) ? "" : new Date(t - 86_400_000).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
}
