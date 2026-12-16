// The leak check for a public claim (Linear BRA-150). An engineer's claim is shown to people outside
// their company, so before it's saved we look for what an NDA or export control usually covers: code,
// links, file paths, IP addresses, keys, part and drawing numbers, program code names and internal
// identifiers, and exact specs such as tolerances. It doesn't depend on the AI, so it holds when Torch
// is off or wrong. It can't know every secret: the engineer still reads and approves every claim.
//
// Two levels:
//   block  never shareable as written (code, a link, a path, an IP address, a key). The claim can't be saved.
//   warn   often confidential (part numbers, code names, identifiers, exact specs). The engineer fixes it,
//          or confirms it's cleared to share.
// The database refuses the worst of it again (supabase/engineer-record.sql claim_text_ok).

export type LeakKind = "code" | "link" | "path" | "ip" | "secret" | "part_number" | "codename" | "identifier" | "spec";
export type Leak = { kind: LeakKind; level: "block" | "warn"; text: string; why: string };

// Acronyms engineers use in public all the time: never a code name.
const COMMON = new Set(
  ("AI ML LLM API CAD CAM CAE FEA CFD PCB PCBA IC FPGA ASIC CPU GPU TPU RTOS SQL ETL AWS GCP ISO ASTM ASME IEEE NASA FAA FDA ITAR EAR NDA DOE QA QC CI CD " +
    "UAV UAS HVAC PLC CNC MEP LIDAR RADAR RF EMI EMC BOM SOP KPI OKR PHD MS BS US USA EU UK SLA HPC DFM DFA FMEA DFMEA PFMEA SPC OEE PPAP APQP " +
    "TVAC FAI MRB NCR ECO ECN IOT OTA BMS EV HV LV MPC PID ROS SLAM IMU GPS GNSS ADAS MRI CT GMP GLP HPLC PCR CRISPR NMR SEM TEM XRD SCADA " +
    "HIL SIL MBSE SYSML GD&T SPICE TIG MIG LED LCD USB CAN SPI I2C UART PWM ADC DAC DSP SOC SOM OS VM CLI UI UX SDK GPIO MCU MPU RAM ROM SSD HDD " +
    "SAE ANSI OSHA EPA LEED BIM GIS DOT PE EIT FE CSWA CSWP STEM R&D P95 P99 P50 YOY QOQ KG KW MW GW KWH MPA GPA PSI RPM DB DBA")
    .split(/\s+/),
);

const RULES: { kind: LeakKind; level: "block" | "warn"; re: RegExp; why: string }[] = [
  { kind: "code", level: "block", re: /[{}`]|=>|!=|==|\bdef\s+\w+\s*\(|\bfunction\s+\w*\s*\(|\bclass\s+\w+\s*[:({]|\breturn\s+\w+\s*;/g, why: "This looks like code." },
  { kind: "code", level: "block", re: /\b(?:select|insert|update|delete)\b[^.]{0,80}\b(?:from|into|set|where)\b/gi, why: "This looks like a database query." },
  { kind: "link", level: "block", re: /\bhttps?:\/\/\S+|\bwww\.\S+|\b[\w-]+(?:\.[\w-]+)*\.(?:internal|corp|local|lan|intranet)\b/gi, why: "Links point at your company's systems." },
  { kind: "path", level: "block", re: /(?:^|[\s("'])(?:~|\.{1,2})?\/[\w.-]+\/[\w./-]+|\b[A-Za-z]:\\[\w\\. -]+/g, why: "File paths show how your company's work is organized." },
  { kind: "path", level: "block", re: /\b[\w-]+\.(?:py|ts|tsx|js|cpp|cc|hpp|h|c|rs|go|java|kt|swift|sldprt|sldasm|slddrw|step|stp|dwg|dxf|iges|igs|catpart|catproduct|prt|asm|ipt|iam|xlsx|csv|mat|slx|vi|brd|sch|kicad_pcb|gbr|ipynb|yaml|yml|json)\b/gi, why: "File names point at your company's files." },
  { kind: "ip", level: "block", re: /\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b/g, why: "IP addresses identify your company's machines." },
  { kind: "secret", level: "block", re: /\b(?:sk|pk|rk|ghp|gho|ghs|xox[bpa]|AKIA|ASIA|AIza)[-_A-Za-z0-9]{10,}\b|\b[A-Za-z0-9+/_-]{36,}={0,2}(?=\s|$)/g, why: "This looks like a key or token." },
  { kind: "part_number", level: "warn", re: /\b(?:[A-Z]{1,5}-?\d{3,}(?:[-.]\d+)*(?:-[A-Z0-9]{1,4})?|\d{3,}-\d{2,}(?:-\d+)*)\b/g, why: "Part, drawing and order numbers are usually confidential." },
  { kind: "identifier", level: "warn", re: /\b[a-z]+(?:[A-Z][a-z0-9]+)+\b|\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b|\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g, why: "Names from inside your code or systems." },
  { kind: "codename", level: "warn", re: /\b(?:project|program|programme|operation|codename|code name)\s+[A-Z][\w-]+/gi, why: "Program and project names are often confidential." },
  { kind: "spec", level: "warn", re: /(?:±|\+\/-)\s*\d[\d.]*\s*[a-zµμ%°]*/gi, why: "Exact tolerances and specs can be controlled data." },
];

/** All-caps words of three or more letters that aren't common engineering acronyms. */
function shoutedWords(text: string): string[] {
  return [...text.matchAll(/\b[A-Z][A-Z0-9]{2,}\b/g)].map((m) => m[0]).filter((w) => !COMMON.has(w) && !/^\d+$/.test(w));
}

/**
 * Leaks in a claim. `source` is what the engineer gave us (their notes): an all-caps word or an internal
 * identifier from the notes that made it into the claim is flagged as a likely code name.
 */
export function findLeaks(claim: string, source = ""): Leak[] {
  const out: Leak[] = [];
  const seen = new Set<string>();
  const add = (l: Leak) => {
    const key = `${l.kind}:${l.text.toLowerCase()}`;
    if (!seen.has(key)) { seen.add(key); out.push(l); }
  };
  for (const r of RULES) {
    for (const m of claim.matchAll(r.re)) {
      const text = m[0].trim().replace(/^[("']/, "");
      if (!text) continue;
      if (r.kind === "part_number" && /^(?:ISO|ASTM|IEC|MIL|SAE|IPC|ANSI)-?\d/.test(text)) continue; // standards are public
      add({ kind: r.kind, level: r.level, text, why: r.why });
    }
  }
  const fromNotes = new Set(shoutedWords(source));
  for (const w of shoutedWords(claim)) {
    if (fromNotes.has(w) || (w.length >= 4 && !/\d/.test(w))) add({ kind: "codename", level: "warn", text: w, why: "All-caps names are often internal code names." });
  }
  return out;
}

export const blocking = (leaks: Leak[]) => leaks.filter((l) => l.level === "block");

/**
 * The claim with every leak taken out, for a first draft when Torch is off: links, paths, IPs, keys,
 * code, part numbers, identifiers and code names are removed, and the spacing tidied. Approval is still
 * the engineer's.
 */
export function scrub(claim: string, source = ""): string {
  let s = claim;
  for (const l of findLeaks(claim, source)) {
    const esc = l.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    s = s.replace(new RegExp(l.kind === "codename" || l.kind === "identifier" || l.kind === "part_number" ? `\\b${esc}\\b` : esc, "g"), "");
  }
  return s.replace(/[{};`]/g, "").replace(/\(\s*\)/g, "").replace(/\s+([,.;:])/g, "$1").replace(/\s{2,}/g, " ").replace(/^[\s,.;:-]+/, "").trim();
}
