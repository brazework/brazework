"use server";
import { after } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { EMAIL_RE, FREE_MAIL, friendlyError } from "@/lib/forge";
import { alertDecision, DAILY_CAP, HOURLY_CAP, isBot, notifySales } from "@/lib/sales-alert";
import { createAdminClient } from "@/lib/supabase/admin";

export type OrgInterestState = { ok: boolean; message: string; contact?: string; name?: string };

const schema = z.object({
  type: z.enum(["company", "club", "school"]),
  name: z.string().trim().min(1, "Enter your organization's name.").max(120),
  contact: z.string().trim().min(1, "Enter your name.").max(80),
  email: z.string().trim().toLowerCase().max(120).regex(EMAIL_RE, "Enter a valid work email."),
  role: z.string().trim().max(80).default(""),
});

// Same table and rules as the vanilla landing page (public/js/views/landing.js).
// Schools come through the same form (2026-12-31, /schools leads here). Clubs are stored as "school" until the table's type
// check allows "club". Nothing reads org_interest,
// so the founders get an email about each request (lib/sales-alert.ts, BRA-52), after the answer is sent.
export async function registerOrgInterest(_: OrgInterestState, form: FormData): Promise<OrgInterestState> {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (isBot(form) && parsed.success) return { ok: true, message: "", contact: parsed.data.contact.split(" ")[0], name: parsed.data.name };
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const { type, name, contact, email, role } = parsed.data;
  if (FREE_MAIL.includes(email.split("@")[1] ?? "")) return { ok: false, message: "Please use your work or university email, not a personal address." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("org_interest")
    .insert({ type: type === "club" ? "school" : type, name, contact, email, role: type === "club" ? `Club: ${role}`.slice(0, 80) : role });
  if (error) return { ok: false, message: friendlyError(error) };
  const what = { company: "Search seats or a sponsorship (company)", club: "Brazework for a club", school: "A pilot at a school" }[type];
  after(async () => {
    const d = await decide(email);
    if (d === "send") await notifySales({ what, org: name, name: contact, email, role, source: "the pilot form on brazework.com" });
    else if (d === "flood-start") await notifySales({
      what: "Warning: the pilot form is being flooded", org: "", name: "Brazework", email: "", source: "the pilot form on brazework.com",
      note: `More than ${HOURLY_CAP} requests in an hour or ${DAILY_CAP} in a day, so alerts are paused until it calms down. Every request is still saved: check org_interest in Supabase for real ones. The last was ${contact} <${email}> for ${name}.`,
    });
    else if (d === "flood") console.warn(`Pilot form alert skipped (flood): ${email}`);
  });
  return { ok: true, message: "", contact: contact.split(" ")[0], name };
}

// The guard against spending the shared email quota (lib/sales-alert.ts alertDecision). org_interest
// can't be read with the visitor's key, so this reads it with the server's; it reads only counts.
// Without that key (a local build), or if a count fails, it fails open and the alert goes.
async function decide(email: string) {
  try {
    const db = createAdminClient();
    if (!db) return "send";
    const since = (ms: number) => new Date(Date.now() - ms).toISOString();
    const count = (q: { count: number | null; error: unknown }) => (q.error ? null : q.count ?? 0);
    const rows = () => db.from("org_interest").select("id", { count: "exact", head: true });
    const [same, hour, day] = (await Promise.all([rows().eq("email", email).gte("created_at", since(864e5)), rows().gte("created_at", since(36e5)), rows().gte("created_at", since(864e5))])).map(count);
    if (same === null || hour === null || day === null) return "send";
    return alertDecision({ sameEmailToday: same, lastHour: hour, lastDay: day });
  } catch {
    return "send";
  }
}
