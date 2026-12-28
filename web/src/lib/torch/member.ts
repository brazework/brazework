import { parseRepo, type RepoReading } from "@/lib/work-check-torch";

// What a member can bring to an interview without typing it again: a line already on their Brazework, or a
// public GitHub project. Plain functions, so the rules about what may leave their record are tested.

export type MyLine = {
  id: string; title: string; detail: string; status: string; private: boolean; community_name: string;
  headline?: string | null; zero_ip_summary?: string | null; public_line?: string | null; sealed?: boolean | null; export_controlled?: boolean | null;
};
export const LINE_COLS = "id, title, detail, status, private, community_name, headline, zero_ip_summary, public_line, sealed, export_controlled";
export const ENOUGH = 40; // characters Torch needs before it can ask about something

/** The words of a line that may go to a company: its public ones. Null when it's sealed, export-controlled
 *  or private with nothing public written for it. */
export function publicWords(m: MyLine): { title: string; body: string } | null {
  if (m.sealed || m.export_controlled) return null;
  const title = (m.headline || m.public_line || (m.private ? "" : m.title) || "").trim();
  const what = (m.zero_ip_summary || (m.private ? "" : m.detail) || "").trim();
  if (!title) return null;
  const by = m.status === "verified" && m.community_name ? `Verified by ${m.community_name}` : "";
  return { title: title.slice(0, 160), body: [title, what, by].filter(Boolean).join("\n").slice(0, 8000) };
}

/** A link to a public GitHub project, and nothing else on GitHub. */
export function repoFrom(url: string): { owner: string; repo: string } | null {
  return /^https:\/\/(www\.)?github\.com\//i.test(url) ? parseRepo(url) : null;
}

/** What Torch reads of a public project: what it says it is, its files and its latest changes. */
export function repoWords(r: Pick<RepoReading, "fullName" | "description" | "readme" | "files" | "commits">): string {
  const files = r.files.slice(0, 60).map((f) => f.path).join("\n");
  const changes = r.commits.slice(0, 15).map((c) => `${c.date.slice(0, 10)} ${c.message.split("\n")[0].slice(0, 120)}`).join("\n");
  return [`Public GitHub project ${r.fullName}`, r.description.slice(0, 400), r.readme.slice(0, 4200), files && `Files:\n${files.slice(0, 1600)}`, changes && `Latest changes:\n${changes.slice(0, 1500)}`]
    .filter(Boolean).join("\n\n").slice(0, 8000);
}

/** A line from the card, as its owner would say it: "They moved the hole" to "I moved the hole". Empty when
 *  a simple swap wouldn't read right. */
export function inYourWords(claim: string | undefined): string {
  const m = /^They (?!are\b|were\b|have\b|do\b)([a-z].*)$/.exec(claim ?? "");
  return m && !/\b(they|their|them|theirs)\b/i.test(m[1]) ? `I ${m[1]}` : "";
}
