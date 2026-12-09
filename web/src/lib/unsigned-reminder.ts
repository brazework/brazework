// The weekly "not signed yet" email (supabase/unsigned-reminder.sql, Linear BRA-115): results a member
// logged with "Just log it" and hasn't asked anyone to sign yet. Pure, so the words are tested
// (tests/unsigned-reminder.test.ts). Titles are the member's own, sent only to them.

export type UnsignedItem = { id: string; title: string; project_id: string };
export type UnsignedRow = { first_name: string; total: number; items: UnsignedItem[] | null };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Where each result is asked about: its milestone on the project page. */
export const askHref = (site: string, m: UnsignedItem) => `${site}/projects/${encodeURIComponent(m.project_id)}#milestone-${encodeURIComponent(m.id)}`;

export function unsignedSubject(total: number): string {
  return total === 1 ? "One of your results isn't signed yet" : `${total} of your results aren't signed yet`;
}

export function buildUnsignedReminder(row: UnsignedRow, site: string): { subject: string; text: string; html: string } | null {
  const items = (row.items ?? []).slice(0, 3);
  if (row.total < 1 || !items.length) return null;
  const subject = unsignedSubject(row.total);
  const hi = row.first_name ? `Hi ${row.first_name},` : "Hi,";
  const line = "Applying soon? A result someone signed is what a recruiter can trust. Ask the person who saw it: it takes them a minute, and they don't need an account.";
  const more = row.total > items.length ? `And ${row.total - items.length} more on your Ask page.` : "";
  const all = `${site}/ask`;
  const settings = `${site}/settings#email`;
  const text = [hi, "", line, "", ...items.map((m) => `- ${m.title}: ${askHref(site, m)}`), ...(more ? ["", more] : []), "", `See them all: ${all}`, "",
    `Once a week, only when something's waiting. Turn this email off in Settings: ${settings}`].join("\n");
  const html = `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:520px">
<p>${esc(hi)}</p><p>${esc(line)}</p>
<ul style="padding-left:18px">${items.map((m) => `<li><a href="${esc(askHref(site, m))}" style="color:#111">${esc(m.title)}</a></li>`).join("")}</ul>
${more ? `<p>${esc(more)}</p>` : ""}<p><a href="${esc(all)}" style="display:inline-block;background:#111;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none">Ask who saw them</a></p>
<p style="font-size:12px;color:#666">Once a week, only when something's waiting. <a href="${esc(settings)}" style="color:#666">Turn this email off in Settings</a>.</p></div>`;
  return { subject, text, html };
}
