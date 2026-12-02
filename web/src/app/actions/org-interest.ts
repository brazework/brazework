"use server";
import { after } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { EMAIL_RE, FREE_MAIL, friendlyError } from "@/lib/forge";
import { isBot, notifySales, shouldAlert } from "@/lib/sales-alert";
import { createAdminClient } from "@/lib/supabase/admin";

export type OrgInterestState = { ok: boolean; message: string; contact?: string; name?: string };

const schema = z.object({
  type: z.enum(["company", "school", "club"]),
  name: z.string().trim().min(1, "Enter your organization's name.").max(120),
  contact: z.string().trim().min(1, "Enter your name.").max(80),
  email: z.string().trim().toLowerCase().max(120).regex(EMAIL_RE, "Enter a valid work email."),
  role: z.string().trim().max(80).default(""),
});

// Same table and rules as the vanilla landing page (public/js/views/landing.js).
// Clubs are stored as "school" until the table's type check allows "club". Nothing reads org_interest,
// so the founders get an email about each request (lib/sales-alert.ts, BRA-52), after the answer is sent.
export async function registerOrgInterest(_: OrgInterestState, form: FormData): Promise<OrgInterestState> {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (isBot(form) && parsed.success) return { ok: true, message: "", contact: parsed.data.contact.split(" ")[0], name: parsed.data.name };
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  const { type, name, contact, email, role } = parsed.data;
  if (FREE_MAIL.includes(email.split("@")[1] ?? "")) return { ok: false, message: "Please use your work or school email, not a personal address." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("org_interest")
    .insert({ type: type === "club" ? "school" : type, name, contact, email, role: type === "club" ? `Club: ${role}`.slice(0, 80) : role });
  if (error) return { ok: false, message: friendlyError(error) };
  const what = { company: "Search seats or a sponsorship (company)", school: "A pilot for my school", club: "Brazework for a club" }[type];
  after(async () => {
    if (await recentlyAsked(email)) return;
    await notifySales({ what, org: name, name: contact, email, role, source: "the pilot form on brazework.com" });
  });
  return { ok: true, message: "", contact: contact.split(" ")[0], name };
}

// The guard against spending the shared email quota (lib/sales-alert.ts shouldAlert). org_interest
// can't be read with the visitor's key, so this reads it with the server's; it reads only counts.
// Without that key (a local build) there's nothing to guard, and the alert goes.
async function recentlyAsked(email: string) {
  const db = createAdminClient();
  if (!db) return false;
  const day = new Date(Date.now() - 864e5).toISOString(), hour = new Date(Date.now() - 36e5).toISOString();
  const [same, recent] = await Promise.all([
    db.from("org_interest").select("id", { count: "exact", head: true }).eq("email", email).gte("created_at", day),
    db.from("org_interest").select("id", { count: "exact", head: true }).gte("created_at", hour),
  ]);
  if (same.error || recent.error) return false;
  return !shouldAlert({ sameEmailToday: same.count ?? 0, lastHour: recent.count ?? 0 });
}
