// The emails Torch interviews send (Linear BRA-161, BRA-162). Pure, so the wording is tested.

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const BUTTON = "display:inline-block;background:#111;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600";
const wrap = (body: string) => `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:520px">${body}</div>`;

/** How long an invite's link works (supabase/torch-interviews.sql: 14 days). */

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
