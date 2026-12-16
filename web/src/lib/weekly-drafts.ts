import { findLeaks, scrub, type Leak } from "@/lib/leak-check";

// The two drafts from one week of work (Linear BRA-150), for engineers in every STEM field:
//   A. the promotion entry: detailed, private, metric-first bullets for a review or a retro (for a
//      student, résumé bullets). Names and code names may stay: only the owner reads it.
//   B. the public claim: at most 280 characters, outcome and numbers, nothing an NDA covers.
// Torch writes them when it's on (app/(work)/actions.ts); this file holds what doesn't need the model:
// the prompt, reading the model's answer, and a plain draft for when Torch is off. Every claim, from
// either path, goes through the leak check before the engineer sees it.

export type Metric = { label: string; change: string };
export type WeeklyDrafts = {
  title: string;
  promo: string[];
  claim: string;
  skills: string[];
  metrics: Metric[];
  leaks: Leak[];
  by: "torch" | "plain";
};

export const CLAIM_MAX = 280;
export const NOTES_MAX = 6000;

// Skills across fields, matched in the notes for the plain draft (Torch picks its own).
const SKILLS = [
  "FEA", "CFD", "SolidWorks", "CATIA", "Creo", "NX", "Fusion 360", "AutoCAD", "Revit", "Civil 3D", "ANSYS", "Abaqus", "COMSOL", "MATLAB", "Simulink",
  "LabVIEW", "GD&T", "DFM", "Tolerance analysis", "Machining", "CNC", "Welding", "Injection molding", "Additive manufacturing", "3D printing",
  "Thermal testing", "Vibration testing", "Qualification testing", "Test automation", "Failure analysis", "Root cause analysis", "FMEA", "Six Sigma", "SPC",
  "PCB design", "Altium", "KiCad", "Power electronics", "Embedded", "Firmware", "RTOS", "FPGA", "Verilog", "Signal processing", "Controls", "PID",
  "Robotics", "ROS", "Computer vision", "SLAM", "Python", "C++", "C", "Rust", "Go", "TypeScript", "Java", "SQL", "Kubernetes", "AWS", "Data pipelines",
  "Machine learning", "PyTorch", "Structural analysis", "Geotechnical", "Surveying", "Process engineering", "HPLC", "PCR", "Cell culture",
  "Bioprocessing", "Supply chain", "Lean manufacturing", "Systems engineering", "Requirements", "Project management",
];

export function draftPrompt(stage: string | null): string {
  const reader = stage === "student" || stage === "intern" ? "a recruiter reading a student's résumé" : "a hiring manager at another company";
  return [
    "You turn an engineer's notes about their week into two drafts. The engineer may be in any STEM field: mechanical, aerospace, electrical, civil, chemical, biomedical, materials, software, data, or a lab science.",
    "Reply with JSON only, no prose: {\"title\": string, \"promo\": string[], \"claim\": string, \"skills\": string[], \"metrics\": [{\"label\": string, \"change\": string}]}.",
    "title: up to 10 words, what was done. Private.",
    "promo: 2 to 5 bullets for the engineer's own performance review, metric first, specific, past tense. Private: internal names may stay.",
    `claim: one or two sentences, at most ${CLAIM_MAX} characters, for ${reader}. Say the engineering challenge, the kind of system, and the measured result (percentages, times, loads, yields). Never include: product, program or project names; code names; customer or partner names; part, drawing or order numbers; file names, paths, links, IP addresses; code, variable or function names; exact tolerances, formulas or dimensions. Describe the system generically ("a flight-qualified bracket", "an edge inference service").`,
    "skills: up to 6 short public skill names (tools and methods), no internal tool names.",
    "metrics: up to 4, each a short public label and the change, e.g. {\"label\": \"Part weight\", \"change\": \"-18%\"}.",
    "If the notes don't say a number, don't invent one.",
  ].join("\n");
}

const clean = (s: unknown, max: number) => String(s ?? "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);

/** Caps a claim at 280 characters on a word boundary. */
export function capClaim(s: string): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= CLAIM_MAX) return t;
  const cut = t.slice(0, CLAIM_MAX - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 200)).replace(/[,;:\s]+$/, "")}.`;
}

/** Reads the model's JSON answer into drafts, or null when it isn't usable. */
export function readModelDrafts(raw: string, notes: string): WeeklyDrafts | null {
  let j: Record<string, unknown>;
  try {
    j = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  } catch {
    return null;
  }
  const claim = capClaim(clean(j.claim, 600));
  if (claim.length < 10) return null;
  const promo = (Array.isArray(j.promo) ? j.promo : []).map((b) => clean(b, 300)).filter(Boolean).slice(0, 6);
  const skills = [...new Set((Array.isArray(j.skills) ? j.skills : []).map((s) => clean(s, 40)).filter(Boolean))].slice(0, 6);
  const metrics = (Array.isArray(j.metrics) ? j.metrics : [])
    .map((m) => ({ label: clean((m as Metric)?.label, 40), change: clean((m as Metric)?.change, 24) }))
    .filter((m) => m.label && m.change)
    .slice(0, 4);
  return { title: clean(j.title, 120) || claim.slice(0, 60), promo, claim, skills, metrics, leaks: findLeaks(claim, notes), by: "torch" };
}

const sentences = (s: string) => s.split(/(?<=[.!?])\s+|\n+/).map((x) => x.replace(/^[-*•\d.)\s]+/, "").trim()).filter((x) => x.length > 3);

/** Numbers worth showing: percentages, multipliers and "from A to B". */
export function metricsIn(text: string): Metric[] {
  const out: Metric[] = [];
  for (const m of text.matchAll(/([A-Za-z][A-Za-z -]{2,30}?)\s+(?:by|of)\s+([+-]?\d+(?:\.\d+)?\s?%)/g)) out.push({ label: clean(m[1], 40), change: m[2].replace(/\s/g, "") });
  for (const m of text.matchAll(/(\d+(?:\.\d+)?x)\s+([a-z][a-z -]{2,30})/gi)) out.push({ label: clean(m[2], 40), change: m[1] });
  return out.filter((m) => !findLeaks(m.label).length).slice(0, 4);
}

// Shop-floor shorthand for skills the notes don't name in full.
const SKILL_HINTS: [RegExp, string][] = [
  [/\b(vibe|vibration|random vib|sine sweep|shaker)\b/i, "Vibration testing"],
  [/\b(qual|qualification)\b/i, "Qualification testing"],
  [/\b(tvac|thermal[- ]vac|thermal cycl)/i, "Thermal testing"],
  [/\b(test procedure|test setup|fixture)\b/i, "Test engineering"],
  [/\b(root cause|rca)\b/i, "Root cause analysis"],
];
// What a measured result looks like: a percent, a multiplier, a unit, or "from A to B" / "instead of".
const RESULT = /\d+(?:\.\d+)?\s?(%|x\b|grms|g\b|hz|khz|mhz|ms|s\b|sec|min|hours?|days?|weeks?|kg|lb|mm|psi|kpa|mpa|°c|c\b|w\b|kw|v\b|db)|\binstead of\b|\bfrom\b.+\bto\b|\b(cut|reduced|raised|improved|saved|passed|zero)\b/i;
const tidy = (s: string) => s
  .replace(/\(\s*(?:p\/?n|pn|part(?:\s*(?:no\.?|number|#))?|dwg|drawing|rev)[\s:#.-]*\)/gi, "")
  .replace(/\b(?:p\/n|pn#?|dwg)\s*(?=[,.;)]|$)/gi, "")
  .replace(/\bthe\s+(?=(?:the|a)\b)/gi, "")
  .replace(/\s+([,.;:])/g, "$1").replace(/\s{2,}/g, " ").trim();

/** The plain draft, for when Torch is off: the engineer's own words, tidied and scrubbed. The claim
 *  is the sentences with measured results, scrubbed of anything the leak check flags. */
export function plainDrafts(notes: string): WeeklyDrafts {
  const text = notes.slice(0, NOTES_MAX);
  const lines = sentences(text);
  const promo = lines.slice(0, 5).map((l) => clean(l, 300));
  const scrubbed = lines.map((l, i) => ({ i, s: tidy(scrub(l, text)) })).filter((x) => x.s.length > 8);
  const scored = scrubbed.map((x) => ({ ...x, score: (RESULT.test(x.s) ? 2 : 0) + (/\d/.test(x.s) ? 1 : 0) }));
  const best = [...scored].sort((a, b) => b.score - a.score || a.i - b.i);
  const picked: typeof scored = [];
  for (const x of best) {
    if (picked.length === 2) break;
    if ([...picked, x].map((p) => p.s).join(" ").length <= CLAIM_MAX) picked.push(x);
  }
  if (!picked.length && scrubbed[0]) picked.push({ ...scrubbed[0], score: 0 });
  const claim = capClaim(picked.sort((a, b) => a.i - b.i).map((p) => p.s).join(" "));
  const lower = text.toLowerCase();
  const named = SKILLS.filter((s) => new RegExp(`(^|[^a-z0-9])${s.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`).test(lower));
  const hinted = SKILL_HINTS.filter(([re]) => re.test(text)).map(([, s]) => s);
  const skills = [...new Set([...named, ...hinted])].slice(0, 6);
  const title = clean(tidy(scrub(lines[0] ?? "This week", text)).split(/\s+/).slice(0, 10).join(" "), 120) || "This week";
  return { title, promo, claim, skills, metrics: metricsIn(text), leaks: findLeaks(claim, text), by: "plain" };
}
