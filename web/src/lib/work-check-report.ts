// A work check's report (Linear BRA-130, then BRA-132 and BRA-133): what a hiring team reads after an
// applicant shows a project. One shape for the sample on /companies/sample and, later, the real report
// at /org/checks/<id>, so the page a company sees on a sales call is the page it gets.
//
// The words follow two rules. Torch explains and a person decides, so a result is never "pass" or
// "reject". And it's proof the applicant chose to share, never a "background check" or "screening"
// (the US Fair Credit Reporting Act; docs/strategy.md, 2026-11-30). Pure, so the wording is tested
// (tests/work-check-report.test.ts).

export type CheckResult = "green" | "yellow" | "red";

export type Authorship = {
  /** Commits in the project by the applicant's GitHub account, and in all. */
  theirs: number;
  total: number;
  /** First and last commit by the applicant, YYYY-MM-DD. */
  from: string;
  to: string;
  /** True when the applicant connected GitHub, so the account is proven theirs; false when they typed it. */
  proven: boolean;
};

export type Vouch = { name: string; role: string; org: string; domain: string; saw: string };

/** `matches` is null when Torch left no note on the answer: unknown, never counted as thin (BRA-133). */
export type Question = { q: string; answer: string; matches: boolean | null; note: string };

export type WorkCheckReport = {
  applicant: string;
  role: string;
  checkedOn: string;
  project: { name: string; summary: string; where: string };
  result: CheckResult;
  /** Three plain reasons, the first thing under the result. */
  reasons: string[];
  authorship: Authorship;
  vouch: Vouch | null;
  questions: Question[];
  /** Warning signs Torch found; empty when it found none. */
  flags: string[];
};

/** The line beside the result: what it means, never a verdict on the person. */
export const RESULT_COPY: Record<CheckResult, { label: string; line: string }> = {
  green: { label: "Strong", line: "The work looks like theirs, and the evidence agrees." },
  yellow: { label: "Look closer", line: "Some of it checks out. Ask about the parts that don't in the interview." },
  red: { label: "Doesn't add up", line: "The evidence doesn't match what they claim. Read the reasons before you decide." },
};

/** What Torch checks on every report, shown under "Warning signs" so "none found" means something. */
export const CHECKED = [
  "Who wrote the commits, and over how long",
  "Whether the project appeared all at once, just before applying",
  "Whether the answers match the code",
  "Whether the person who vouched is independent of the applicant",
];

/** Share of the commits that are theirs, as a whole percent. 0 when there are none. */
export function share(a: Pick<Authorship, "theirs" | "total">): number {
  if (a.total <= 0 || a.theirs <= 0) return 0;
  return Math.round((Math.min(a.theirs, a.total) / a.total) * 100);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Mar 2026" from "2026-03-14"; the input as given when it isn't a date. */
export function monthYear(d: string): string {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(d);
  const i = m ? Number(m[2]) - 1 : -1;
  return m && i >= 0 && i < 12 ? `${MONTHS[i]} ${m[1]}` : d;
}

/** Whole months between two dates (at least 0), for "over 5 months". */
export function monthsBetween(from: string, to: string): number {
  const a = new Date(`${from}T00:00:00Z`).getTime();
  const b = new Date(`${to}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return 0;
  return Math.round((b - a) / (30.44 * 24 * 3600 * 1000));
}

/** "Wrote 87% of the commits (212 of 244), Oct 2025 to Mar 2026." */
export function authorshipLine(a: Authorship): string {
  const p = share(a);
  if (p === 0) return "None of the commits are by the GitHub account they gave.";
  const span = monthYear(a.from) === monthYear(a.to) ? `in ${monthYear(a.from)}` : `${monthYear(a.from)} to ${monthYear(a.to)}`;
  return `Wrote ${p}% of the commits (${a.theirs} of ${a.total}), ${span}.`;
}

/** Whether the GitHub account is proven theirs or only named by them: said plainly on every report. */
export function accountLine(a: Pick<Authorship, "proven">): string {
  return a.proven ? "GitHub account connected by the applicant, so it's proven theirs." : "GitHub account named by the applicant, not yet connected.";
}

/** "2 of 3 answers match the code." Left out ("") unless Torch noted every answer. */
export function answersLine(qs: Question[]): string {
  if (qs.some((q) => q.matches === null)) return "";
  const n = qs.filter((q) => q.matches).length;
  return qs.length === 0 ? "No questions answered yet." : `${n} of ${qs.length} answers match the code.`;
}
