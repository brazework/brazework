// The email that asks someone to sign a milestone (supabase/vouches.sql). The link is the only
// way in: it proves the reader controls the address it was sent to. Pure, so it's unit-tested
// (tests/vouch-email.test.ts).

export const RELATIONSHIPS = {
  professor: "a professor", ta: "a TA", pi: "their lab's PI", manager: "a coworker", mentor: "a mentor", other: "someone who saw the work",
} as const;
export type Relationship = keyof typeof RELATIONSHIPS;
// Every way a signer can know the work: the six a member picks, plus a capstone sponsor, whose asks only
// the server makes (supabase/capstone-sponsors.sql). Use this to show a signer's role, RELATIONSHIPS to
// let a member pick one.
export const SIGNER_ROLES = { ...RELATIONSHIPS, sponsor: "their capstone sponsor" } as const;
export type SignerRole = keyof typeof SIGNER_ROLES;
/** The signer in a sentence that goes on to say "who saw this": "someone who saw the work" would say it twice. */
export const asSigner = (role: string): string => (role === "other" ? "someone" : SIGNER_ROLES[role as SignerRole] ?? "someone");

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// What the signer sees before they click (BRA-53): a professor trained to spot phishing gets a subject
// that names the course or club and the milestone, and a body that shows the milestone, its date, the
// details and the evidence before any button. One time estimate everywhere: "about a minute"
// (SIGN_TIME, also on /vouch/<token>). The word for what they do is "sign" (docs/words.md, BRA-107).
export const SIGN_TIME = "about a minute";
const short = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const isLink = (s: string) => /^https:\/\/\S+$/i.test(s);
const longDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export type VouchEmailInput = {
  member: string; title: string; project: string; relationship: Relationship; link: string;
  /** The class (course code) or club the work was in, when there is one. */
  where?: string; date?: string; detail?: string; evidence?: string[];
};

export function buildVouchEmail(p: VouchEmailInput) {
  const who = p.member || "Someone";
  const subject = `${p.where ? `${p.where}: ` : ""}${who} asked you to sign "${short(p.title, 80)}"`;
  const as = asSigner(p.relationship);
  const evidence = (p.evidence ?? []).filter(isLink).slice(0, 4);
  const facts = [p.project, p.where && p.where !== p.project ? p.where : "", p.date ? longDay(p.date) : ""].filter(Boolean).join(" · ");
  const text = [
    "Hi,", "",
    `${who} listed you as ${as} who saw this happen${p.where ? ` in ${p.where}` : ""}, and asked you to sign it on Brazework:`, "",
    `  "${p.title}"`, ...(facts ? [`  ${facts}`] : []), ...(p.detail ? ["", `  ${p.detail}`] : []),
    ...(evidence.length ? ["", "  Their evidence:", ...evidence.map((e) => `  ${e}`)] : []), "",
    `It takes ${SIGN_TIME}: check the evidence, then sign it or decline. No account needed.`, "",
    `See it and sign: ${p.link}`, "",
    "The link works once and expires in 14 days. If you don't know them, ignore this email and nothing happens.", "",
    "Brazework is where people in STEM build real work, get it verified, and get the opportunities it earns.",
  ].join("\n");
  const html = `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:520px">
<p>Hi,</p>
<p><b>${esc(who)}</b> listed you as ${esc(as)} who saw this happen${p.where ? ` in ${esc(p.where)}` : ""}, and asked you to sign it on Brazework:</p>
<div style="margin:0 0 16px;padding:12px 14px;border-left:3px solid #111;background:#f6f6f6"><b>${esc(p.title)}</b>${facts ? `<br><span style="color:#555;font-size:13px">${esc(facts)}</span>` : ""}${p.detail ? `<p style="margin:8px 0 0">${esc(p.detail)}</p>` : ""}${evidence.length ? `<p style="margin:8px 0 0;font-size:13px">Their evidence: ${evidence.map((e) => `<a href="${esc(e)}" style="color:#111">${esc(short(e.replace(/^https:\/\/(www\.)?/, ""), 48))}</a>`).join(", ")}</p>` : ""}</div>
<p>It takes ${SIGN_TIME}: check the evidence, then sign it or decline. No account needed.</p>
<p><a href="${esc(p.link)}" style="display:inline-block;background:#111;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600">See it and sign</a></p>
<p style="font-size:12px;color:#666">The link works once and expires in 14 days. If you don't know them, ignore this email and nothing happens.</p></div>`;
  return { subject, text, html };
}

/**
 * The one reminder (supabase/signer-tools.sql), 3 days after the ask, with its own link to the same ask.
 * It says it's the only one, and mentions that several asks can be answered from one page.
 */
export function buildVouchReminder(p: { member: string; title: string; project: string; relationship: SignerRole; link: string; expiresAt: string }) {
  const who = p.member || "Someone";
  const until = new Date(p.expiresAt).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
  const subject = `Reminder: ${who} asked you to sign "${short(p.title, 80)}"`;
  const as = asSigner(p.relationship);
  const text = [
    "Hi,", "",
    `A few days ago ${who} asked you, as ${as} who saw it, to sign this on Brazework:`, "",
    `  "${p.title}"${p.project ? ` (${p.project})` : ""}`, "",
    `If you saw it, it takes ${SIGN_TIME}. If others have asked you too, you can answer them all from the same page.`, "",
    `Sign or decline: ${p.link}`, "",
    `This is the only reminder. The ask closes on ${until}. If you don't know them, ignore this email and nothing happens.`,
  ].join("\n");
  const html = `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:520px">
<p>Hi,</p>
<p>A few days ago <b>${esc(who)}</b> asked you, as ${esc(as)} who saw it, to sign this on Brazework:</p>
<blockquote style="margin:0 0 16px;padding:10px 14px;border-left:3px solid #111;background:#f6f6f6"><b>${esc(p.title)}</b>${p.project ? `<br><span style="color:#555">${esc(p.project)}</span>` : ""}</blockquote>
<p>If you saw it, it takes ${SIGN_TIME}. If others have asked you too, you can answer them all from the same page.</p>
<p><a href="${esc(p.link)}" style="display:inline-block;background:#111;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">See it and sign</a></p>
<p style="font-size:12px;color:#666">This is the only reminder. The ask closes on ${esc(until)}. If you don't know them, ignore this email and nothing happens.</p></div>`;
  return { subject, text, html };
}
