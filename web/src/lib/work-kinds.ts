// What kind of work something is, from plain words: a role's title, a goal, a field, a build. An opening is only ever picked
// for someone when its kind is theirs, so a platform engineer isn't shown hardware security and a mechanical engineer isn't
// shown databases. Pure (tests/work-kinds.test.ts).
import type { Field } from "@/lib/torch/rules";

export const KINDS = {
  platform: { label: "platform", is: /\b(platform (engineer\w*|team|infrastructure)|^platform$|infrastructure|dev ?ops|SREs?|site reliability|reliability engineer\w*|cloud|kubernetes|back-?end|distributed systems?|databases?|networking|production engineer\w*|observability|storage|compute|systems software|deploys|deploy(ment)? pipelines?|CI\/CD|release engineer\w*)\b/i },
  software: { label: "software", is: /\b(software|front-?end|full[- ]?stack|web|mobile|iOS|android|product engineer\w*|developer|programming|computer science|apps?|compilers?)\b/i },
  security: { label: "security", is: /\b(security|cyber ?security|offensive|penetration|appsec|cryptograph\w*)\b/i },
  ai: { label: "AI", is: /\b(machine learning|ML|AI|LLMs?|language models?|deep learning|computer vision|reinforcement learning|neural networks?|applied scientist|inference|pre-?training)\b/i },
  data: { label: "data", is: /\b(data (engineer\w*|scien\w*|platform|pipelines?|analy\w*)|analytics|statistics)\b/i },
  embedded: { label: "embedded", is: /\b(embedded|firmware|FPGAs?|microcontrollers?|RTOS)\b/i },
  electrical: { label: "electrical", is: /\b(electrical|electronics?|hardware|PCBs?|RF|avionics|ASIC|silicon|chips?|VLSI|power (electronics|systems)|circuits?)\b/i },
  robotics: { label: "robotics", is: /\b(robot\w*|autonom\w*|controls|perception|GNC|mechatronic\w*|motion planning|drones?)\b/i },
  mechanical: { label: "mechanical", is: /\b(mechanical|structur(es|al)|thermal|mechanisms?|CAD)\b/i },
  make: { label: "manufacturing", is: /\b(manufactur\w*|machinists?|machining|weld\w*|tooling|CNC|additive|fabricat\w*|3d print\w*)\b/i },
  aero: { label: "aerospace", is: /\b(aerospace|propulsion|rocket\w*|spacecraft|satellites?|cubesats?|launch|flight|aerodynamic\w*)\b/i },
  civil: { label: "civil", is: /\b(civil|geotechnical|construction|bridges?)\b/i },
  bio: { label: "biology", is: /\b(biolog\w*|bioengineer\w*|biotech\w*|biomedical|genom\w*|CRISPR|neuroscien\w*|medical devices?)\b/i },
  chem: { label: "chemistry and materials", is: /\b(chemi\w*|materials (science|engineer\w*)|battery|batteries|metallurg\w*|polymers?)\b/i },
} as const;
export type WorkKind = keyof typeof KINDS;
const ALL = Object.keys(KINDS) as WorkKind[];
export const kindsIn = (text: string): WorkKind[] => ALL.filter((k) => KINDS[k].is.test(text));

/** A role's kinds. "Mechanical Engineer, Electronics Packaging" is a mechanical role, whatever it works on. */
export function kindsOfTitle(title: string): WorkKind[] {
  const head = /\b(mechanical|electrical|civil|chemical)( design)? engineer/i.exec(title)?.[1];
  return kindsIn(head ?? title);
}
const SOFT: WorkKind[] = ["platform", "software", "security", "ai", "data"], HARD: WorkKind[] = ["embedded", "electrical", "mechanical", "make", "civil", "bio", "chem"];

/** Kinds close enough that someone who does one is asked for in the other. Security stands alone. */
const NEAR: Partial<Record<WorkKind, WorkKind[]>> = {
  platform: ["software"], software: ["platform"], ai: ["data"], data: ["ai"], embedded: ["electrical", "robotics"], electrical: ["embedded"],
  robotics: ["embedded", "mechanical"], mechanical: ["make", "aero", "robotics"], make: ["mechanical"], aero: ["mechanical"],
};
/** How close an opening's kinds are to someone's: 2 is theirs, 1 is next to it, 0 isn't. */
export function closeness(asked: readonly WorkKind[], mine: readonly WorkKind[]): 0 | 1 | 2 {
  if (asked.includes("security") && !mine.includes("security")) return 0;
  if (mine.every((k) => SOFT.includes(k)) && asked.some((k) => HARD.includes(k)) && !asked.some((k) => mine.includes(k) && k === "ai")) return 0; // "Frontend Chip Design" isn't web work
  if (asked.some((k) => mine.includes(k))) return 2;
  return mine.some((k) => NEAR[k]?.some((n) => asked.includes(n))) ? 1 : 0;
}

const FIELD: Partial<Record<WorkKind, string>> = {
  platform: "Computer Science", software: "Computer Science", security: "Computer Science", ai: "Data & AI", data: "Data & AI", embedded: "Engineering", electrical: "Engineering", robotics: "Engineering",
  mechanical: "Engineering", make: "Engineering", aero: "Engineering", civil: "Engineering", bio: "Biology & Life Sciences", chem: "Chemistry",
};
const TOPIC: Partial<Record<WorkKind, string[]>> = {
  platform: ["Distributed Systems", "Software Engineering"], software: ["Software Engineering"], security: ["Cybersecurity"], ai: ["Machine Learning", "Large Language Models"], data: ["Data Engineering", "Machine Learning"],
  embedded: ["Embedded Systems", "Electrical & Power Systems"], electrical: ["Electrical & Power Systems", "Embedded Systems"], robotics: ["Embedded Systems", "Mechanical Design", "Robotics & Autonomy"], mechanical: ["Mechanical Design"],
  make: ["Manufacturing & 3D Printing"], aero: ["Aerospace"], civil: ["Civil & Structural"], bio: ["Synthetic Biology"], chem: ["Materials Chemistry"],
};
/** The field a kind of work belongs to (lib/forge.ts TOPICS), and the topics in it. */
export const fieldOfKind = (k: WorkKind | undefined) => (k ? FIELD[k] ?? null : null);
export const topicsOfKinds = (ks: readonly WorkKind[]) => [...new Set(ks.flatMap((k) => TOPIC[k] ?? []))];

const LOOK: Record<WorkKind, Field> = {
  platform: "software", software: "software", security: "security", ai: "data", data: "data", embedded: "electrical", electrical: "electrical", robotics: "robotics", mechanical: "mechanical",
  make: "materials", aero: "aerospace", civil: "civil", bio: "biology", chem: "chemistry",
};
/** The field a company's need falls in, from its own words, to start the Field box. They can change it; no guess leaves it empty. */
export const fieldOfNeed = (words: string): Field | "" => { const k = kindsIn(words)[0]; return k ? LOOK[k] : ""; };
