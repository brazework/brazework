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

// ---------- Talk to this team ----------
// The sponsor's message reaches each student on the team; their reply goes back through Brazework.
// Neither email carries anyone's address: the team replies on the project's page, and the sponsor
// writes back from the follow link.

export type SponsorNote = { sponsor: string; company: string; project: string; body: string; first?: string; link: string };

/** To a student on the team: the sponsor wrote. */
export function buildSponsorNoteToTeam(p: SponsorNote) {
  const who = `${p.sponsor} (${p.company})`;
  const subject = `${p.sponsor} from ${p.company} wrote to your team`;
  const text = [
    `Hi${p.first ? ` ${p.first}` : ""},`, "",
    `${who}, the sponsor of "${p.project}", wrote to your team on Brazework:`, "",
    ...p.body.split("\n").map((l) => `  ${l}`), "",
    `Read it and reply: ${p.link}`, "",
    "Your reply goes through Brazework, and your professor sees the thread too. Your email address isn't shared with the sponsor unless you write it in a reply.",
  ].join("\n");
  const html = wrap(`<p>Hi${p.first ? ` ${esc(p.first)}` : ""},</p>
<p><b>${esc(who)}</b>, the sponsor of <b>${esc(p.project)}</b>, wrote to your team on Brazework:</p>
<blockquote style="margin:0 0 16px;padding:10px 14px;border-left:3px solid #111;background:#f6f6f6;white-space:pre-wrap">${esc(p.body)}</blockquote>
${button(p.link, "Read it and reply")}
${small("Your reply goes through Brazework, and your professor sees the thread too. Your email address isn't shared with the sponsor unless you write it in a reply.")}`);
  return { subject, text, html };
}

export type TeamReply = { author: string; company: string; project: string; body: string; follow: string };

/** To each sponsor address: someone on the team (or their professor) replied. */
export function buildTeamReplyToSponsor(p: TeamReply) {
  const who = p.author || "The team";
  const subject = `${who} replied about "${p.project}"`;
  const text = [
    "Hi,", "",
    `${who} replied on "${p.project}", the capstone project ${p.company} sponsors:`, "",
    ...p.body.split("\n").map((l) => `  ${l}`), "",
    `Write back to the team: ${p.follow}`, "",
    "You get these because you're named as the project's sponsor. To stop them, open that page.",
  ].join("\n");
  const html = wrap(`<p>Hi,</p>
<p><b>${esc(who)}</b> replied on <b>${esc(p.project)}</b>, the capstone project ${esc(p.company)} sponsors:</p>
<blockquote style="margin:0 0 16px;padding:10px 14px;border-left:3px solid #111;background:#f6f6f6;white-space:pre-wrap">${esc(p.body)}</blockquote>
${button(p.follow, "Write back to the team")}
${small("You get these because you're named as the project's sponsor. To stop them, open that page.")}`);
  return { subject, text, html };
}
