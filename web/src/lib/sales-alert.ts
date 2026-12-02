// The founders hear about every sales request the moment it's made (Linear BRA-52). The pilot form on
// / and /schools (app/actions/org-interest.ts, table org_interest) and /book (lib/money.ts
// requestSales(), the admin queue) used to save the request and tell no one: org_interest isn't read
// anywhere, and the admin queue only shows on /admin. Now each one also emails the founders' group
// (hello@brazework.com, or SALES_ALERT_TO), with Reply-To set to the person who asked, so answering is
// one click. Saving the request never depends on the email: notifySales() never throws. The builder is
// pure, so it's unit-tested (tests/sales-alert.test.ts).
import { mailer, type EmailProvider } from "@/lib/email";

export type SalesAlert = {
  /** What they asked for, in words: "A pilot for my school". */
  what: string;
  /** Their organization: a school, department, company or club. */
  org: string;
  /** Who asked, and the address to reply to. */
  name: string;
  email: string;
  role?: string;
  note?: string;
  /** Where it came from: "the pilot form on brazework.com", "/book". */
  source: string;
  /** Where the founders can see it in the app, if anywhere. */
  link?: string;
};

export const SALES_ALERT_TO = "hello@brazework.com";

/** The public pilot form has no sign-in, so a script could use it to spend the email quota the
 *  sign-up, reset and signature emails share (Resend's free plan: 100 a day). The request itself is
 *  always saved. One alert per address a day; past HOURLY_CAP requests an hour or DAILY_CAP a day the
 *  form is being flooded, and the founders get a single warning as it starts instead of an alert each. */
export const HOURLY_CAP = 20;
export const DAILY_CAP = 25;
export type AlertCounts = { sameEmailToday: number; lastHour: number; lastDay: number };
export function alertDecision(c: AlertCounts): "send" | "repeat" | "flood-start" | "flood" {
  // Each count includes the row just saved, so a first request reads 1.
  // The daily cap first: past it, only the request that crosses it warns. Otherwise a steady trickle
  // that always reads HOURLY_CAP + 1 in the rolling hour would warn on every request.
  if (c.lastDay > DAILY_CAP) return c.lastDay === DAILY_CAP + 1 ? "flood-start" : "flood";
  if (c.lastHour > HOURLY_CAP) return c.lastHour === HOURLY_CAP + 1 ? "flood-start" : "flood";
  return c.sameEmailToday <= 1 ? "send" : "repeat";
}

/** A filled-in honeypot (the hidden "website" field) is a bot: thank it, and neither save it nor send anything. */
export const isBot = (form: FormData) => String(form.get("website") ?? "").trim() !== "";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
// One line in a subject or a text row: no line breaks, so a typed newline can't add a header or a fake row.
const line = (s = "") => s.replace(/[\r\n]+/g, " ").trim();

export function buildSalesAlert(a: SalesAlert) {
  const who = line(a.name) || line(a.email);
  const org = line(a.org);
  const subject = `${line(a.what)}: ${org || who}`.slice(0, 160);
  const rows: [string, string][] = [
    ["Who", [who, line(a.role)].filter(Boolean).join(", ")],
    ["Organization", org],
    ["Email", line(a.email)],
    ["Asked for", line(a.what)],
    ["From", line(a.source)],
  ];
  const note = (a.note ?? "").trim();
  const text = [
    `${who} asked for "${line(a.what)}"${org ? ` for ${org}` : ""}.`, "",
    ...rows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`),
    ...(note ? ["", "Their note:", note] : []),
    "", "Reply to this email to answer them.",
    ...(a.link ? [`It's also on ${a.link}`] : []),
  ].join("\n");
  const html = `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:520px">
<p><b>${esc(who)}</b> asked for <b>${esc(line(a.what))}</b>${org ? ` for <b>${esc(org)}</b>` : ""}.</p>
<table style="border-collapse:collapse;font-size:14px">${rows.filter(([, v]) => v).map(([k, v]) => `<tr><td style="padding:2px 12px 2px 0;color:#666">${esc(k)}</td><td>${esc(v)}</td></tr>`).join("")}</table>
${note ? `<blockquote style="margin:16px 0;padding:10px 14px;border-left:3px solid #111;background:#f6f6f6;white-space:pre-wrap">${esc(note)}</blockquote>` : ""}
<p style="font-size:13px;color:#666">Reply to this email to answer them.${a.link ? ` It's also on <a href="${esc(a.link)}">${esc(a.link)}</a>.` : ""}</p></div>`;
  return { subject, text, html };
}

/** Email the founders about a request. Never throws, and never holds up the visitor's answer for long. */
export async function notifySales(a: SalesAlert, env: Record<string, string | undefined> = process.env, provider: EmailProvider = mailer(env)): Promise<boolean> {
  try {
    if (!provider.enabled) return false;
    const to = (env.SALES_ALERT_TO ?? "").trim() || SALES_ALERT_TO;
    const replyTo = line(a.email);
    const mail = { to, ...buildSalesAlert(a) };
    let res = await provider.send({ ...mail, ...(replyTo.includes("@") ? { replyTo } : {}) });
    // An odd address Resend won't take as Reply-To mustn't lose the lead: send it once more without.
    if (!res.ok && res.reason === "error" && replyTo.includes("@")) res = await provider.send(mail);
    if (!res.ok) console.error(`Sales alert not sent: ${res.message}`);
    return res.ok;
  } catch (e) {
    console.error("Sales alert failed", e);
    return false;
  }
}
