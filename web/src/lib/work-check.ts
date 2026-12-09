import type { Authorship, CheckResult, Question, Vouch, WorkCheckReport } from "@/lib/work-check-report";

// A company's work checks (Linear BRA-133): where each one stands on /org/checks, the email that sends
// the applicant their link, and the real report at /org/checks/<id> read from org_work_check()
// (supabase/work-checks.sql). Pure, so the wording and the mapping are tested (tests/work-check.test.ts).
// Same two rules as lib/work-check-report.ts: Torch explains and a person decides, and it's proof the
// applicant chose to share, never a check on them.

/** Where a check stands, as org_work_checks() and org_work_check() say it. */
export type CheckStatus = "sent" | "opened" | "started" | "submitted" | "reported" | "withdrawn" | "expired";

export type CheckRow = {
  id: string; email: string; role_title: string; status: CheckStatus; result: CheckResult | null;
  created_at: string; submitted_at: string | null; reported_at: string | null;
};

/** The chip on each row, and the plain line in the result column while there's no result. */
export const STATUS_COPY: Record<CheckStatus, { chip: string; hint: string; tone: "muted" | "info" | "wait" | "ok" | "faint" }> = {
  sent: { chip: "Sent", hint: "Not opened yet", tone: "muted" },
  opened: { chip: "Opened", hint: "Hasn't started", tone: "info" },
  started: { chip: "Answering", hint: "Started, not sent yet", tone: "wait" },
  submitted: { chip: "Answered", hint: "Torch is writing the report", tone: "wait" },
  reported: { chip: "Ready", hint: "", tone: "ok" },
  withdrawn: { chip: "Withdrawn", hint: "You withdrew it", tone: "faint" },
  expired: { chip: "Expired", hint: "Send again", tone: "faint" },
};

/** Waiting on the applicant: the link is out and they haven't sent their answers. */
export const isWaiting = (s: CheckStatus) => s === "sent" || s === "opened" || s === "started";
/** A check the company can still withdraw from the list (its link stops working). */
export const canWithdraw = isWaiting;

export function counts(rows: Pick<CheckRow, "status">[]): { waiting: number; ready: number } {
  return { waiting: rows.filter((r) => isWaiting(r.status)).length, ready: rows.filter((r) => r.status === "reported").length };
}

/** How long the applicant's link works (supabase/work-checks.sql: expires_at = now() + 14 days). */
export const LINK_DAYS = 14;
export const sentLine = (email: string) => `Sent to ${email}. The link works for ${LINK_DAYS} days.`;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The email to the applicant: who asked, for which role, what it takes, and the link. No account needed. */
export function buildWorkCheckEmail(p: { company: string; role: string; link: string }) {
  const company = p.company || "A company";
  const subject = `${company} asked you to show your work for ${p.role}`;
  const text = [
    "Hi,", "",
    `${company} is considering you for ${p.role} and asked you to show them one project you built.`, "",
    "You pick one public GitHub project and answer three short questions about it. It takes about five minutes, and you don't need an account.", "",
    `Start here: ${p.link}`, "",
    `The link works for ${LINK_DAYS} days. ${company} sees only what you choose to share. If you didn't apply there, ignore this email and nothing happens.`, "",
    "Brazework is where people keep a record of what they build, signed by people who saw it.",
  ].join("\n");
  const html = `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:520px">
<p>Hi,</p>
<p><b>${esc(company)}</b> is considering you for <b>${esc(p.role)}</b> and asked you to show them one project you built.</p>
<p>You pick one public GitHub project and answer three short questions about it. It takes about five minutes, and you don't need an account.</p>
<p><a href="${esc(p.link)}" style="display:inline-block;background:#111;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600">Show your work</a></p>
<p style="font-size:12px;color:#666">The link works for ${LINK_DAYS} days. ${esc(company)} sees only what you choose to share. If you didn't apply there, ignore this email and nothing happens.</p></div>`;
  return { subject, text, html };
}

// ---------- The report, from org_work_check() ----------

/** What org_work_check() returns. The project, questions and answers are null until the applicant submits. */
export type OrgWorkCheck = {
  id: string; email: string; role_title: string; status: CheckStatus;
  created_at: string; submitted_at: string | null; reported_at: string | null;
  repo_url: string | null; github_login: string | null;
  authorship: Record<string, unknown> | null; questions: unknown[] | null; answers: unknown[] | null;
  result: CheckResult | null; reasons: unknown[] | null; flags: unknown[] | null;
  report: Record<string, unknown> | null;
};

// The report jsonb (written by the server with record_work_check_report, BRA-132). Every key is
// optional and read defensively, so a report missing one still renders:
//   name: string                       the applicant's name, when they gave one (else their email)
//   project: { name, summary }         what the project is, in a line
//   notes: [{ matches, note }]         one per question, in order: does the answer match the code (an
//                                      answer with no note shows no label, and the "n of m" line is left out)
//   vouch: { name, role, org, domain, saw }   once someone who saw the work confirmed it
//   follow_ups: string[]               "Ask in the interview": Torch's follow-ups, aimed at the thinnest answer
// authorship (start_work_check): { theirs, total, from, to, proven }.

const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const strings = (v: unknown, max = 10) => (Array.isArray(v) ? v.map((x) => (typeof x === "string" ? x.trim() : str(obj(x).text).trim())).filter(Boolean).slice(0, max) : []);

/** "Dec 8, 2026" from a timestamp, in UTC so the server and the page agree. */
export function shortDate(ts: string | null | undefined, withYear = true): string {
  const d = ts ? new Date(ts) : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" });
}

/** "owner/repo" from a GitHub link, or "" when it isn't one. */
export function repoName(url: string | null | undefined): string {
  const m = /^https:\/\/github\.com\/([A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100})$/.exec(url ?? "");
  return m ? m[1] : "";
}

export function authorshipFrom(a: unknown): Authorship {
  const o = obj(a);
  return { theirs: num(o.theirs), total: num(o.total), from: str(o.from), to: str(o.to), proven: o.proven === true };
}

function vouchFrom(v: unknown): Vouch | null {
  const o = obj(v);
  const name = str(o.name).trim();
  return name ? { name, role: str(o.role), org: str(o.org), domain: str(o.domain), saw: str(o.saw) } : null;
}

function questionsFrom(qs: unknown, as: unknown, notes: unknown): Question[] {
  const list = Array.isArray(qs) ? qs : [];
  const answers = Array.isArray(as) ? as : [];
  const ns = Array.isArray(notes) ? notes : [];
  return list.slice(0, 5).map((q, i) => {
    const n = obj(ns[i]);
    return {
      q: typeof q === "string" ? q : str(obj(q).q) || str(obj(q).text),
      answer: str(answers[i]),
      // Only Torch's own note says whether an answer matches; with none, it's unknown (null), not thin.
      matches: typeof n.matches === "boolean" ? n.matches : null,
      note: str(n.note),
    };
  }).filter((q) => q.q);
}

/** The report a company reads, or null while there's no result yet (the page shows where it stands). */
export function reportFrom(c: OrgWorkCheck): { report: WorkCheckReport; followUps: string[]; repoUrl: string } | null {
  if (c.status !== "reported" || !c.result) return null;
  const extra = obj(c.report);
  const project = obj(extra.project);
  const repo = repoName(c.repo_url);
  return {
    report: {
      applicant: str(extra.name).trim() || c.email,
      role: c.role_title,
      checkedOn: shortDate(c.reported_at),
      project: {
        name: str(project.name).trim() || repo.split("/")[1] || "Their project",
        summary: str(project.summary),
        where: repo ? `GitHub · github.com/${repo}` : "GitHub",
      },
      result: c.result,
      reasons: strings(c.reasons, 5),
      authorship: authorshipFrom(c.authorship),
      vouch: vouchFrom(extra.vouch),
      questions: questionsFrom(c.questions, c.answers, extra.notes),
      flags: strings(c.flags, 10),
    },
    followUps: strings(extra.follow_ups, 5),
    repoUrl: repo ? `https://github.com/${repo}` : "",
  };
}
