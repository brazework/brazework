import { AREAS, areaOf, skillsIn, whatYouHave } from "@/lib/outside";

// A member's portfolio (supabase/portfolio.sql): their own arrangement of their profile, and what of it is signed. The
// same shapes serve the page members see and the public address. Pure (tests/portfolio.test.ts).

export const TONES = [{ id: "plain", label: "Plain" }, { id: "graphite", label: "Graphite" }, { id: "blue", label: "Blue" }, { id: "green", label: "Green" }, { id: "copper", label: "Copper" }, { id: "plum", label: "Plum" }] as const;
export type Tone = (typeof TONES)[number]["id"];
export const SECTIONS = [{ id: "work", label: "Work" }, { id: "skills", label: "Skills" }, { id: "experience", label: "Experience" }, { id: "education", label: "Education" }] as const;
export type Section = (typeof SECTIONS)[number]["id"];

/** A job, a team or a school, in the member's own words. `proof`: their signed results that back it up. */
export type Entry = { id: string; kind: "work" | "study"; title: string; place: string; from: string; to: string; text: string; proof: string[] };
export type Arranged = { tone: Tone; lead: string[]; sections: Section[]; entries: Entry[]; handle: string | null; public: boolean };
export const PLAIN: Arranged = { tone: "plain", lead: [], sections: SECTIONS.map((s) => s.id), entries: [], handle: null, public: false };
export const MAX_LEAD = 24, MAX_ENTRIES = 20;

const text = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/[<>]/g, "").trim().slice(0, n) : "");
const month = (v: unknown) => (typeof v === "string" && /^(19|20)\d\d(-(0[1-9]|1[0-2]))?$/.test(v) ? v : "");

/** Entries as they may be shown: whatever is stored is read again here, and one with no title is left out. Newest first. */
export function cleanEntries(raw: unknown): Entry[] {
  if (!Array.isArray(raw)) return [];
  const out = raw.slice(0, MAX_ENTRIES).flatMap((e, i): Entry[] => {
    const title = text(e?.title, 100);
    if (!title) return [];
    return [{ id: text(e.id, 40) || `e${i}`, kind: e.kind === "study" ? "study" : "work", title, place: text(e.place, 100), from: month(e.from), to: month(e.to), text: text(e.text, 600),
      proof: Array.isArray(e.proof) ? e.proof.filter((x: unknown): x is string => typeof x === "string" && /^[A-Za-z0-9-]{1,64}$/.test(x)).slice(0, 4) : [] }];
  });
  return out.sort((a, b) => (b.to || (b.from ? "9999" : "")).localeCompare(a.to || (a.from ? "9999" : "")) || b.from.localeCompare(a.from));
}
export function readArranged(row: Record<string, unknown> | null | undefined): Arranged {
  if (!row) return PLAIN;
  const known = SECTIONS.map((s) => s.id as string), sections = Array.isArray(row.sections) ? [...new Set(row.sections as string[])].filter((s): s is Section => known.includes(s)) : [];
  return {
    tone: TONES.find((t) => t.id === row.tone)?.id ?? "plain", lead: Array.isArray(row.lead) ? row.lead.filter((x): x is string => typeof x === "string").slice(0, MAX_LEAD) : [],
    sections: sections.length ? sections : PLAIN.sections, entries: cleanEntries(row.entries), handle: typeof row.handle === "string" ? row.handle : null, public: row.public === true,
  };
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const when = (v: string) => (v.length === 7 ? `${MONTHS[Number(v.slice(5)) - 1]} ${v.slice(0, 4)}` : v);
export const span = (e: Pick<Entry, "from" | "to">) => (e.from && e.to ? (e.from === e.to ? when(e.from) : `${when(e.from)} to ${when(e.to)}`) : e.from ? `Since ${when(e.from)}` : when(e.to));

/** The address someone would pick first: their name. */
export const handleFrom = (first: string, last: string) => { const h = `${first} ${last}`.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, ""); return h.length >= 3 ? h : ""; };

export type Result = { id: string; title: string; detail: string; project: string; by: string; role: string; on: string };
export type Made = { id: string; title: string; summary: string; tools: string[] };
export type Skill = { name: string; area: string; signed: { id: string; title: string; by: string } | null; used: string };
/** Each skill with what shows it: a signed result that names it, or else the project it was logged in. Never both, never neither. */
export function skillsFrom(results: Result[], projects: Made[]): { skills: Skill[]; also: string[] } {
  const have = whatYouHave(results.map((r) => ({ id: r.id, title: r.title, detail: r.detail, signers: [{ name: r.by }] })), projects);
  const label = (s: string) => AREAS.find((a) => a.id === areaOf(s))?.label ?? "";
  const skills = [...Object.entries(have.signed).map(([name, signed]) => ({ name, area: label(name), signed, used: "" })), ...Object.entries(have.logged).map(([name, used]) => ({ name, area: label(name), signed: null, used }))];
  return { skills, also: [...new Set(projects.flatMap((p) => p.tools))].filter((t) => !skillsIn(t).length).slice(0, 14) };
}
/** The projects that lead: the ones they picked, or else the ones with a signature and something to look at. */
export function leads<T extends { id: string }>(projects: T[], picked: string[], good: (p: T) => number): T[] {
  const mine = picked.flatMap((id) => projects.find((p) => p.id === id) ?? []);
  return mine.length ? mine.slice(0, MAX_LEAD) : projects.map((p) => ({ p, g: good(p) })).filter((x) => x.g > 0).sort((a, b) => b.g - a.g).slice(0, 3).map((x) => x.p);
}
