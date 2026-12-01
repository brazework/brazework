// The emails a capstone sponsor gets (supabase/capstone-sponsors.sql, Linear BRA-32): a welcome when
// they're named, then one when the team logs a milestone (with a link to sign it off) and one when a
// milestone is signed. No account: the sign link is an ordinary ask to sign (one milestone, once, 14
// days), and the follow link opens the team's page and the switch to stop these emails. Pure, so it's
// unit-tested (tests/sponsor-email.test.ts).

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const wrap = (body: string) => `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:520px">${body}</div>`;
const button = (href: string, label: string) => `<p><a href="${esc(href)}" style="display:inline-block;background:#111;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">${esc(label)}</a></p>`;
const quote = (title: string, sub: string) => `<blockquote style="margin:0 0 16px;padding:10px 14px;border-left:3px solid #111;background:#f6f6f6"><b>${esc(title)}</b>${sub ? `<br><span style="color:#555">${esc(sub)}</span>` : ""}</blockquote>`;
const small = (s: string) => `<p style="font-size:12px;color:#666">${s}</p>`;

/** "ME 410 · Capstone Design, Spring 2027" (or whatever of it there is). */
export function classLine(cls: string, term: string) {
  return [cls.trim(), term.trim()].filter(Boolean).join(", ");
}

export type SponsorWelcome = { company: string; project: string; cls: string; term: string; team: string; addedBy: string; follow: string };

export function buildSponsorWelcome(p: SponsorWelcome) {
  const where = classLine(p.cls, p.term);
  const by = p.addedBy || "The team";
  const subject = `You're following "${p.project}", the capstone project ${p.company} sponsors`;
  const text = [
    "Hi,", "",
    `${by} named ${p.company} as the sponsor of this capstone project on Brazework:`, "",
    `  "${p.project}"${where ? ` (${where})` : ""}`, p.team ? `  Team: ${p.team}` : "", "",
    "From now on you'll get an email when the team logs a milestone, with a link to sign it off if you saw it, and one when a milestone is signed. No account needed.", "",
    `See the team and its milestones: ${p.follow}`, "",
    "If this isn't you, or you'd rather not hear about it, open that page and stop the emails.",
  ].filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n");
  const html = wrap(`<p>Hi,</p>
<p><b>${esc(by)}</b> named <b>${esc(p.company)}</b> as the sponsor of this capstone project on Brazework:</p>
${quote(p.project, [where, p.team ? `Team: ${p.team}` : ""].filter(Boolean).join(" · "))}
<p>From now on you'll get an email when the team logs a milestone, with a link to sign it off if you saw it, and one when a milestone is signed. No account needed.</p>
${button(p.follow, "See the team")}
${small("If this isn't you, or you'd rather not hear about it, open that page and stop the emails.")}`);
  return { subject, text, html };
}

export type SponsorUpdate = {
  kind: "logged" | "signed"; company: string; project: string; cls: string; term: string; member: string; title: string;
  signedBy?: string | null; sign?: string | null; follow: string;
};

export function buildSponsorUpdate(p: SponsorUpdate) {
  const who = p.member || "The team";
  const where = classLine(p.cls, p.term);
  const signed = p.kind === "signed";
  const subject = signed ? `Signed: "${p.title}" (${p.project})` : `${who} logged a milestone on "${p.project}"`;
  const lead = signed
    ? `A milestone on ${p.project}, the capstone project ${p.company} sponsors, was signed${p.signedBy ? ` by ${p.signedBy}` : ""}:`
    : `${who} logged a milestone on ${p.project}, the capstone project ${p.company} sponsors, and it's waiting to be signed:`;
  const ask = p.sign
    ? "If you saw it, you can sign it off: look at their evidence, then say in a sentence what you saw. Your signature goes on their record with your name and your company's address. The link works once and expires in 14 days."
    : "";
  const text = [
    "Hi,", "", lead, "",
    `  "${p.title}"${where ? ` (${where})` : ""}`, "",
    ...(p.sign ? [ask, "", `Sign it off or decline: ${p.sign}`, ""] : []),
    `The team and all its milestones: ${p.follow}`, "",
    "You get these because you're named as the project's sponsor. To stop them, open that page.",
  ].join("\n");
  const html = wrap(`<p>Hi,</p>
<p>${esc(lead)}</p>
${quote(p.title, where)}
${p.sign ? `<p>${esc(ask)}</p>${button(p.sign, "Sign it off or decline")}` : ""}
<p><a href="${esc(p.follow)}" style="color:#111">The team and all its milestones</a></p>
${small("You get these because you're named as the project's sponsor. To stop them, open that page.")}`);
  return { subject, text, html };
}
