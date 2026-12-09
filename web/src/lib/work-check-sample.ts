import type { WorkCheckReport } from "./work-check-report";

// The sample report on /companies and /companies/sample (Linear BRA-130). A made-up applicant at Demo
// University, the example school (docs/demo-university.md): never a real person, project or repository,
// and the page labels it as a sample everywhere it shows. Numbers are invented to read like a real check.
export const SAMPLE_REPORT: WorkCheckReport = {
  applicant: "Ava Moreno",
  role: "Embedded Software Engineer",
  checkedOn: "Dec 2026",
  project: {
    name: "Rover motor controller",
    summary: "Firmware for a six-wheel rover's drive motors: speed control, current limits and a CAN bus link to the main computer.",
    where: "GitHub · a public repository she shared",
  },
  result: "green",
  reasons: [
    "She wrote 87% of the code herself, steadily over five months, not all at once.",
    "Her lab supervisor confirmed she built the motor controller and fixed its overheating.",
    "She explained her design choices clearly, and her answers match the code.",
  ],
  authorship: { theirs: 212, total: 244, from: "2025-10-06", to: "2026-03-19", proven: true },
  vouch: {
    name: "Dr. Lena Ortiz",
    role: "Associate Professor, Robotics Lab",
    org: "Demo University",
    domain: "demo.edu",
    saw: "Ava built the drive controller for our rover over two semesters. I watched her track down the overheating in the field tests and redesign the current limiting.",
  },
  questions: [
    {
      q: "Your current limit drops in two steps instead of cutting straight to zero. Why?",
      answer: "Cutting to zero made the rover lurch on slopes and it once rolled back. Two steps let it hold position while the motor cools.",
      matches: true,
      note: "Matches the two-step limiter in current_limit.c and the commit that added it after a field test.",
    },
    {
      q: "You moved from polling the encoders to interrupts in February. What went wrong with polling?",
      answer: "At full speed the main loop missed encoder ticks, so the speed reading jumped. Interrupts fixed the missed counts.",
      matches: true,
      note: "Matches the February commits and the note in the README about missed ticks.",
    },
    {
      q: "What would you change if the rover needed twice the speed?",
      answer: "The PWM frequency would need to go up, and I'd move the speed loop to a timer so it doesn't jitter.",
      matches: true,
      note: "Sensible for this code: the speed loop runs in the main loop today.",
    },
  ],
  flags: [],
};
