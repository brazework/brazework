// The emails Torch interviews send (Linear BRA-161, BRA-162). Pure, so the wording is tested.

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const BUTTON = "display:inline-block;background:#111;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600";
const wrap = (body: string) => `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:520px">${body}</div>`;

/** How long an invite's link works (supabase/torch-interviews.sql: 14 days). */
export const INVITE_DAYS = 14;

export function buildInviteEmail(p: { company: string; role: string; link: string }) {
  const company = p.company || "A company";
  const subject = `${company} would like to hear about your work for ${p.role}`;
  const text = [
    "Hi,", "",
    `${company} is considering you for ${p.role} and would like to hear about something you built, fixed or figured out.`, "",
    "Show Torch a photo or a file, or describe it in a few sentences. Then answer three questions about it. It takes about ten minutes, and you don't need an account.", "",
    `Start here: ${p.link}`, "",
    `The link works for ${INVITE_DAYS} days. ${company} sees whether you've opened or started it, and nothing you share or write until you press Send. You keep a card of your own. If you didn't apply there, ignore this email and nothing happens.`,
  ].join("\n");
  const html = wrap(`<p>Hi,</p>
<p><b>${esc(company)}</b> is considering you for <b>${esc(p.role)}</b> and would like to hear about something you built, fixed or figured out.</p>
<p>Show Torch a photo or a file, or describe it in a few sentences. Then answer three questions about it. About ten minutes, no account needed.</p>
<p><a href="${esc(p.link)}" style="${BUTTON}">Show your work</a></p>
<p style="font-size:12px;color:#666">The link works for ${INVITE_DAYS} days. ${esc(company)} sees whether you've opened or started it, and nothing you share or write until you press Send. You keep a card of your own. If you didn't apply there, ignore this email.</p>`);
  return { subject, text, html };
}

export function buildReceiptShareEmail(p: { from: string; title: string; link: string }) {
  const subject = `${p.from} shared their work with you: ${p.title}`;
  const text = [
    "Hi,", "",
    `${p.from} shared a Brazework card for "${p.title}": what they built, what they explained to Torch, and what each line is based on.`, "",
    `Open it: ${p.link}`, "",
    "No account needed. They can turn this link off at any time.",
  ].join("\n");
  const html = wrap(`<p>Hi,</p>
<p><b>${esc(p.from)}</b> shared a Brazework card for <b>${esc(p.title)}</b>: what they built, what they explained to Torch, and what each line is based on.</p>
<p><a href="${esc(p.link)}" style="${BUTTON}">Open the card</a></p>
<p style="font-size:12px;color:#666">No account needed. They can turn this link off at any time.</p>`);
  return { subject, text, html };
}
