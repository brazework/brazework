import type { BrandMark } from "@/components/brand-logos";
import { ACCEPTED_EXTS } from "@/lib/project-file-types";
import { PROOF_TOOLS } from "@/lib/proof-tools";

// The tools people already use, and what really happens with each today. Five ways, and the page says which:
//   connects  signs in or reads it for you    link  paste a share link    file  add the file it saves    copy  a file or text you take there    later  not built
// `link` and `file` are held to what the app accepts (tests/works-with.test.ts), so nothing is claimed that doesn't work.
export type How = "connects" | "link" | "file" | "copy" | "later";
export type Works = { name: string; how: How; does: string; mark?: BrandMark; /** lib/proof-tools.ts id. */ link?: string; exts?: string[] };
export type Group = { id: "stem" | "student" | "company"; name: string; items: Works[] };
export const HOW: Record<How, string> = { connects: "Connects", link: "Paste a link", file: "Add the file", copy: "You carry it over", later: "Not yet" };
const link = (id: string, does: string, mark?: BrandMark): Works => ({ name: PROOF_TOOLS.find((t) => t.id === id)!.name, how: "link", link: id, does, mark });
const file = (name: string, does: string, ...exts: string[]): Works => ({ name, how: "file", does, exts });

export const GROUPS: Group[] = [
  { id: "stem", name: "Engineers and scientists", items: [
    { name: "GitHub", how: "connects", does: "Import a repo as a project. Merged work can become a draft for you to approve.", mark: "github" },
    { name: "Claude, Cursor, Codex, Windsurf, Zed", how: "connects", does: "Your AI reads your record and drafts updates. You approve them.", mark: "claude" },
    file("SolidWorks", "Save as STL or 3MF and it turns in 3D on your project. The part file is kept to download.", "sldprt", "sldasm", "stl", "3mf"),
    file("Fusion", "Export an STL, OBJ or 3MF to see it in 3D, or paste a public link.", "f3d", "stl", "obj", "3mf"),
    link("onshape", "The view-only link goes on your result, for the person signing to open."),
    file("KiCad", "Board, schematic and Gerber files.", "kicad_pcb", "kicad_sch", "gbr"),
    file("MATLAB, Python, Jupyter, Arduino", "The script or notebook goes with the result it made.", "m", "py", "ipynb", "ino"),
    file("Excel and test data", "The spreadsheet or CSV behind a number.", "xlsx", "csv"),
    { name: "STEP files in 3D, Altium, LabVIEW, Ansys", how: "later", does: "STEP files upload but don't turn in 3D yet. The others' own files aren't accepted: use a PDF or a picture." },
  ] },
  { id: "student", name: "Students", items: [
    link("drive", "Reports, slides and lab write-ups."), link("overleaf", "The read-only link to a paper or report."), link("colab", "A notebook anyone with the link can read."),
    link("figma", "Design files and prototypes."), link("notion", "A published page."), link("youtube", "The video of it working."),
    { name: "LinkedIn", how: "link", does: "Your profile link shows on your portfolio, and you can post your public link there." },
    { name: "Canvas, Handshake", how: "later", does: "These need the school to agree first." },
  ] },
  { id: "company", name: "Companies", items: [
    { name: "Google, Outlook and Apple calendars", how: "copy", does: "Download the interview with the questions already in the invite, and open it in your calendar." },
    { name: "Greenhouse, Lever, Ashby, Workday", how: "copy", does: "Copy the brief and paste it in the candidate's notes, or print it as a PDF. Nothing syncs by itself." },
    { name: "Email", how: "connects", does: "We email each candidate their private link. No account needed." },
    { name: "Hiring system sync, Slack, Teams", how: "later", does: "Sending candidates and briefs back and forth by itself isn't built." },
  ] },
];
export const accepts = (w: Works) => (w.exts ?? []).every((e) => ACCEPTED_EXTS.includes(e));
