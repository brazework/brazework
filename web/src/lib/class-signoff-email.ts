// The emails that ask a class's professor to sign a class project (supabase/class-signoffs.sql, Linear
// BRA-9): the team's plan at the start, and the result at the end. The link is the only way in: it was
// sent to the address the professor signs in with, which the team never sees. Pure, so it's unit-tested
// (tests/class-signoff-email.test.ts).
//
// Wording: a signed plan and result help as evidence for ABET. Never "ABET approved", and never that
// they replace a program's own assessment.

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const shell = (body: string) => `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:520px">${body}</div>`;
const button = (link: string, label: string) => `<p><a href="${esc(link)}" style="display:inline-block;background:#111;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">${esc(label)}</a></p>`;
const quote = (title: string, sub: string) => `<blockquote style="margin:0 0 16px;padding:10px 14px;border-left:3px solid #111;background:#f6f6f6"><b>${esc(title)}</b>${sub ? `<br><span style="color:#555">${esc(sub)}</span>` : ""}</blockquote>`;

export const EVIDENCE_LINE = "A plan signed at the start and a result signed at the end help as evidence for ABET.";

/** At the start: sign the team's plan (what they'll build). */
export function buildClassPlanEmail(p: { member: string; project: string; className: string; link: string }) {
  const who = p.member || "A student";
  const where = p.className || "your class";
  const subject = `${who} asked you to sign their team's plan for ${where}`;
  const text = [
    "Hi,", "",
    `${who} asked you, as the professor of ${where}, to sign their team's plan: what they'll build.`, "",
    `  "${p.project}"`, "",
    "Read the plan, then sign it or decline. You sign only the plan as it's shown on the page; it takes a minute and needs no account.",
    EVIDENCE_LINE, "",
    `Sign or decline: ${p.link}`, "",
    "The link works once and expires in 14 days. If this isn't your class, ignore this email and nothing happens.",
  ].join("\n");
  const html = shell(`<p>Hi,</p>
<p><b>${esc(who)}</b> asked you, as the professor of ${esc(where)}, to sign their team's plan: what they'll build.</p>
${quote(p.project, where)}
<p>Read the plan, then sign it or decline. You sign only the plan as it's shown on the page; it takes a minute and needs no account. ${esc(EVIDENCE_LINE)}</p>
${button(p.link, "Read and sign the plan")}
<p style="font-size:12px;color:#666">The link works once and expires in 14 days. If this isn't your class, ignore this email and nothing happens.</p>`);
  return { subject, text, html };
}

/** At the end: sign the result, one or several results on the class project, from one email. */
// The first result's facts, shown before the button (BRA-53): its date, details and evidence links.
export type ResultFacts = { date?: string; detail?: string; evidence?: string[] };
const longDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const links = (f?: ResultFacts) => (f?.evidence ?? []).filter((e) => /^https:\/\/\S+$/i.test(e)).slice(0, 4);

export function buildClassResultEmail(p: { member: string; project: string; className: string; first: string; count: number; link: string; facts?: ResultFacts }) {
  const who = p.member || "A student";
  const where = p.className || "your class";
  const more = p.count - 1;
  const what = more > 0 ? `"${p.first}" and ${more} more result${more === 1 ? "" : "s"}` : `"${p.first}"`;
  // The subject names the course and the result (BRA-53), so it reads as the class, not a cold link.
  const subject = `${where}: ${who} asked you to sign "${p.first.length > 80 ? `${p.first.slice(0, 79).trimEnd()}…` : p.first}"${more > 0 ? ` and ${more} more` : ""}`;
  const text = [
    "Hi,", "",
    `${who} asked you, as the professor of ${where}, to sign the result of their class project "${p.project}":`, "",
    `  ${what}`, ...(p.facts?.date ? [`  ${longDay(p.facts.date)}`] : []), ...(p.facts?.detail ? ["", `  ${p.facts.detail}`] : []),
    ...(links(p.facts).length ? ["", "  Their evidence:", ...links(p.facts).map((e) => `  ${e}`)] : []), "",
    `It takes about a minute: look at their evidence, then sign each one you saw, or decline it. ${more > 0 ? "They're all on the same page. " : ""}No account needed.`,
    EVIDENCE_LINE, "",
    `Sign or decline: ${p.link}`, "",
    "The link works once and expires in 14 days. If this isn't your class, ignore this email and nothing happens.",
  ].join("\n");
  const html = shell(`<p>Hi,</p>
<p><b>${esc(who)}</b> asked you, as the professor of ${esc(where)}, to sign the result of their class project:</p>
${quote(more > 0 ? `${p.first} and ${more} more result${more === 1 ? "" : "s"}` : p.first, [p.project, p.facts?.date ? longDay(p.facts.date) : ""].filter(Boolean).join(" · "))}
${p.facts?.detail ? `<p style="margin:-8px 0 12px">${esc(p.facts.detail)}</p>` : ""}${links(p.facts).length ? `<p style="font-size:13px">Their evidence: ${links(p.facts).map((e) => `<a href="${esc(e)}" style="color:#111">${esc(e.replace(/^https:\/\/(www\.)?/, "").slice(0, 48))}</a>`).join(", ")}</p>` : ""}
<p>It takes about a minute: look at their evidence, then sign each one you saw, or decline it. ${more > 0 ? "They're all on the same page. " : ""}No account needed. ${esc(EVIDENCE_LINE)}</p>
${button(p.link, "See the result and sign")}
<p style="font-size:12px;color:#666">The link works once and expires in 14 days. If this isn't your class, ignore this email and nothing happens.</p>`);
  return { subject, text, html };
}
