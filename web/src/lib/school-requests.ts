// Club verification requests at a school (supabase/campus-admins-b.sql, Linear BRA-7): how long one has
// waited, and the reminder email the dean's office (after a week) or the campus admins (after two weeks)
// get. Pure, so it's unit-tested (tests/school-requests.test.ts).

const DAY = 24 * 60 * 60 * 1000;

// "Waiting since today", "Waiting 1 day", "Waiting 9 days".
export function waitedFor(requestedAt: string, now: Date = new Date()): string {
  const days = Math.floor((now.getTime() - new Date(requestedAt).getTime()) / DAY);
  if (!Number.isFinite(days) || days < 1) return "Waiting since today";
  return `Waiting ${days} ${days === 1 ? "day" : "days"}`;
}

// Whether a request waits on you: the campus has to place it in a college, or your office decides it.
// Anything else in your part of the school is someone else's call. Puts those first and counts them.
export function needsYou(r: { can_place: boolean; can_decide: boolean; unit_id: string | null }): boolean {
  return (r.can_place && !r.unit_id) || r.can_decide;
}

export type ReminderStage = "week" | "fortnight";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function buildSchoolReminder(p: { stage: ReminderStage; firstName: string; club: string; school: string; where: string; days: number; requester: string; link: string }) {
  const hi = p.firstName ? `Hi ${p.firstName},` : "Hi,";
  const waited = p.stage === "fortnight" ? "two weeks" : "a week";
  const where = p.where ? ` in ${p.where}` : "";
  const subject = `${p.club} has waited ${waited} to be verified as a ${p.school} club`;
  const asked = p.requester ? `${p.requester} asked` : "Its officers asked";
  const why = p.stage === "fortnight"
    ? "You're getting this as a campus admin: the dean's office hasn't decided it yet. You can verify or decline it yourself, or follow up with them."
    : p.where
      ? "You're getting this because it's placed in your college, so the dean's office decides it."
      : "It hasn't been placed in a college yet. Place it, and the dean's office for that college decides it, or verify it yourself.";
  const text = [
    hi, "",
    `${asked} ${p.days} ${p.days === 1 ? "day" : "days"} ago for ${p.club} to be listed as a ${p.school} club${where}.`, "",
    why, "",
    `Review it: ${p.link}`, "",
    "Once verified, the club shows a \"" + p.school + " club\" badge and is listed with the school's clubs.",
  ].join("\n");
  const html = `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:520px">
<p>${esc(hi)}</p>
<p>${esc(asked)} ${p.days} ${p.days === 1 ? "day" : "days"} ago for <b>${esc(p.club)}</b> to be listed as a ${esc(p.school)} club${esc(where)}.</p>
<p>${esc(why)}</p>
<p><a href="${esc(p.link)}" style="display:inline-block;background:#111;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Review it</a></p>
<p style="font-size:12px;color:#666">Once verified, the club shows a &ldquo;${esc(p.school)} club&rdquo; badge and is listed with the school&#39;s clubs.</p></div>`;
  return { subject, text, html };
}
