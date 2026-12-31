import type { Email } from "@/lib/email";

// The email a lead gets when an engineer asks them to sign a claim (Linear BRA-150): who asked, the
// claim word for word, one button, and what signing means. No account needed.

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

export function buildClaimEmail(p: { to: string; member: string; claim: string; skills: string[]; link: string }): Email {
  const who = p.member || "Someone you work with";
  const subject = `${who} asked you to confirm one line of their work`;
  const skills = p.skills.length ? `Skills: ${p.skills.join(", ")}` : "";
  const text = [
    `${who} asked you to confirm this summary of their work:`,
    "",
    `"${p.claim}"`,
    skills,
    "",
    `Confirm or ask for changes (about 5 seconds, no account): ${p.link}`,
    "",
    "You confirm a fact you saw, not a recommendation, and you confirm the summary holds nothing confidential. The link works once and expires in 14 days.",
    "Brazework · the signed record of what engineers build",
  ].filter((l, i, a) => l !== "" || a[i - 1] !== "").join("\n");
  const html = `<div style="font-family:system-ui,sans-serif;max-width:520px;color:#1b1a17">
<p>${esc(who)} asked you to confirm this summary of their work:</p>
<blockquote style="margin:16px 0;padding:12px 16px;border-left:3px solid #b8693c;background:#f6f2ec">${esc(p.claim)}</blockquote>
${skills ? `<p style="color:#6b6760;font-size:14px">${esc(skills)}</p>` : ""}
<p><a href="${esc(p.link)}" style="display:inline-block;padding:10px 18px;background:#1b1a17;color:#fff;border-radius:8px;text-decoration:none">Review and sign</a></p>
<p style="color:#6b6760;font-size:13px">About 5 seconds, no account. You confirm a fact you saw, not a recommendation, and that the summary holds nothing confidential. The link works once and expires in 14 days.</p>
</div>`;
  return { to: p.to, subject, text, html };
}
