"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ALL_TOPICS, EMAIL_RE, FIELDS, friendlyError } from "@/lib/forge";
import { env } from "@/lib/env";
import { cleanEmail, personalEmailProblem, personalEmailSent } from "@/lib/graduate-email";
import { cleanLinkedin } from "@/lib/linkedin";
import { parseGradYear } from "@/lib/profile-meta";
import { getViewer } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { countFiles, gatherAccountFiles, removeAccountFiles } from "@/lib/account-files";

// Settings (public/js/views/settings.js). Messaging settings and blocks per supabase/messages.sql.
export type SettingsState = { ok: boolean; message: string };

const profileSchema = z.object({
  first_name: z.string().trim().min(1, "Enter your first name.").max(80),
  last_name: z.string().trim().min(1, "Enter your last name.").max(80),
  headline: z.string().trim().max(200),
  field: z.string().refine((f) => FIELDS.includes(f), "Pick your field."),
  interests: z.array(z.string().refine((t) => ALL_TOPICS.includes(t))).min(3, "Keep at least 3 interests.").max(100),
});

export async function saveProfileSettings(_: SettingsState, form: FormData): Promise<SettingsState> {
  const parsed = profileSchema.safeParse({
    first_name: form.get("first_name"), last_name: form.get("last_name"), headline: form.get("headline") ?? "",
    // Topics get renamed and retired over time: drop ones that no longer exist instead of failing
    // with "Invalid input", so the member sees the real rule (at least 3 current interests).
    field: form.get("field") ?? "", interests: form.getAll("interests").map(String).filter((t) => ALL_TOPICS.includes(t)),
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };
  // Graduation year: the form only sends it once supabase/grad-year.sql has run.
  const row: Record<string, unknown> = { ...parsed.data };
  if (form.has("grad_year")) {
    const year = parseGradYear(form.get("grad_year"));
    if (!year.ok) return { ok: false, message: "Pick a graduation year from the list." };
    row.grad_year = year.value;
  }
  // LinkedIn link (supabase/linkedin-required.sql): the form only sends it once that step has run.
  // A working account needs one to ask someone to sign; here it is only checked for shape.
  const link = form.has("linkedin") ? cleanLinkedin(form.get("linkedin")) : null;
  if (link && !link.ok) return { ok: false, message: link.message };
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.from("profiles").update(row).eq("id", user.id);
  if (error) return { ok: false, message: friendlyError(error) };
  const saveLink = async (): Promise<SettingsState | null> => {
    if (!link || !link.ok || (link.url ?? "") === String(form.get("linkedin_was") ?? "")) return null;
    const { error: e3 } = await supabase.rpc("set_linkedin", { p_url: link.url ?? "" });
    return e3 ? { ok: false, message: e3.code === "P0001" ? e3.message : friendlyError(e3) } : null;
  };
  // Becoming a student: the type changes first, since a working account that has asked for
  // signatures can't drop its link. Otherwise the link is saved first.
  const toStudent = form.get("account_type") === "student" && form.get("account_type_was") !== "student";
  if (!toStudent) { const bad = await saveLink(); if (bad) { revalidatePath("/", "layout"); return bad; } }
  // Studying or working (supabase/account-type.sql): the form only sends it once that step has run,
  // and only a change is saved.
  const kind = form.get("account_type");
  if ((kind === "student" || kind === "professional") && kind !== form.get("account_type_was")) {
    const { error: e2 } = await supabase.rpc("set_account_type", { p_type: kind });
    if (e2) { revalidatePath("/", "layout"); return { ok: false, message: e2.code === "P0001" ? e2.message : friendlyError(e2) }; }
  }
  if (toStudent) { const bad = await saveLink(); if (bad) { revalidatePath("/", "layout"); return bad; } }
  // Show it on my profile (supabase/linkedin-public.sql): sent once that step has run; only a change is saved.
  if (form.has("linkedin_public_was")) {
    const on = form.get("linkedin_public") === "on";
    if (on !== (form.get("linkedin_public_was") === "on")) {
      const { error: e4 } = await supabase.rpc("set_linkedin_public", { p_on: on });
      if (e4) { revalidatePath("/", "layout"); return { ok: false, message: friendlyError(e4) }; }
    }
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Profile saved." };
}

export async function saveMessageSettings(requestsOn: boolean, who: "everyone" | "communities" | "connections"): Promise<SettingsState> {
  if (!["everyone", "communities", "connections"].includes(who)) return { ok: false, message: "Choose who can message you." };
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("save_message_settings", { p_requests_on: requestsOn, p_who: who });
  if (error) return { ok: false, message: friendlyError(error) };
  revalidatePath("/settings");
  revalidatePath("/messages");
  return { ok: true, message: "Saved." };
}

export async function unblockPerson(otherId: string): Promise<SettingsState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.from("message_blocks").delete().eq("blocker", user.id).eq("blocked", otherId);
  if (error) return { ok: false, message: friendlyError(error) };
  revalidatePath("/settings");
  return { ok: true, message: "Unblocked." };
}

export async function changeSchoolEmail(_: SettingsState, form: FormData): Promise<SettingsState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) return { ok: false, message: "Enter your school email address." };
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  if (user.email?.toLowerCase() === email) return { ok: false, message: "This is already your sign-in email." };

  const { data: school, error: checkError } = await supabase.rpc("is_school_email", { p_email: email });
  if (checkError) return { ok: false, message: "Couldn’t check that school email. Try again." };
  if (school !== true) return { ok: false, message: "We don’t recognize this school email. You can request your school below." };

  const redirectTo = new URL("/auth/callback", env.siteUrl);
  redirectTo.searchParams.set("flow", "email-change");
  redirectTo.searchParams.set("next", "/settings#school-email");
  const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: redirectTo.toString() });
  if (error) {
    return { ok: false, message: error.code === "email_exists" || error.code === "user_already_exists"
      ? "That email is already on a Brazework account. Contact support for help keeping your records together."
      : friendlyError(error) };
  }
  return { ok: true, message: "Check your school inbox and your current inbox. Follow the confirmation links to finish switching." };
}

// Graduating (lib/graduate-email.ts): your sign-in moves from your school email to a personal one once
// you follow the links sent to both. Your account, and everything on it, stays the same. Ticking
// "switch to Working" changes the account type now, so Home and your profile read as a graduate's.
export async function moveToPersonalEmail(_: SettingsState, form: FormData): Promise<SettingsState> {
  const email = cleanEmail(form.get("email"));
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const [cur, nxt] = await Promise.all([
    supabase.rpc("is_school_email", { p_email: user.email ?? "" }),
    EMAIL_RE.test(email) ? supabase.rpc("is_school_email", { p_email: email }) : Promise.resolve({ data: false, error: null }),
  ]);
  if (cur.error || nxt.error) return { ok: false, message: "Couldn’t check that email. Try again." };
  const problem = personalEmailProblem({ next: email, current: user.email, currentIsSchool: cur.data === true, nextIsSchool: nxt.data === true });
  if (problem) return { ok: false, message: problem };

  const redirectTo = new URL("/auth/callback", env.siteUrl);
  redirectTo.searchParams.set("flow", "email-change");
  // Once it's done this section is gone (the new email isn't a school one): land on Account.
  redirectTo.searchParams.set("next", "/settings#account");
  const { error } = await supabase.auth.updateUser({ email }, { emailRedirectTo: redirectTo.toString() });
  if (error) {
    return { ok: false, message: error.code === "email_exists" || error.code === "user_already_exists"
      ? "That email is already on a Brazework account. Contact support for help keeping your records together."
      : friendlyError(error) };
  }
  if (form.get("working") === "on") {
    const { error: e2 } = await supabase.rpc("set_account_type", { p_type: "professional" });
    revalidatePath("/", "layout");
    if (e2) return { ok: true, message: `${personalEmailSent(email)} Switch to Working under Profile when you're ready.` };
  }
  return { ok: true, message: personalEmailSent(email) };
}

export async function changePassword(_: SettingsState, form: FormData): Promise<SettingsState> {
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (password.length < 8) return { ok: false, message: "Choose a password with at least 8 characters." };
  if (password !== confirm) return { ok: false, message: "The two passwords don't match." };
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { ok: false, message: friendlyError(error) };
  return { ok: true, message: "Password changed." };
}

// Delete your account (supabase/account.sql), then every file you uploaded (lib/account-files.ts).
export async function deleteAccount(confirm: string): Promise<SettingsState> {
  if (confirm !== "DELETE") return { ok: false, message: "Type DELETE to confirm." };
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  // Gather your files while the rows that list them still exist; remove them only once the account is
  // gone, so a refused deletion (a club to hand off) costs you nothing. The service key does both: the
  // projects you own, and teammates' uploads in them, are deleted with the account.
  const admin = createAdminClient();
  const gathered = admin ? await gatherAccountFiles(admin, user.id) : null;
  const { error } = await supabase.rpc("delete_my_account", { p_confirm: confirm });
  if (error) return { ok: false, message: error.code === "P0001" ? error.message : friendlyError(error) };
  if (!admin || !gathered) console.error(`deleteAccount ${user.id}: no service key, so the account's files were left in Storage`);
  else {
    const failed = await removeAccountFiles(admin, gathered.files);
    if (gathered.problems.length || failed.length) {
      console.error(`deleteAccount ${user.id}: ${countFiles(gathered.files)} files gathered; couldn't read: ${gathered.problems.join("; ") || "none"}; couldn't remove: ${failed.join("; ") || "none"}`);
    }
  }
  await supabase.auth.signOut();
  return { ok: true, message: "Your account and everything you posted are deleted." };
}

// The weekly email digest (supabase/email-digest.sql).
export async function saveEmailPrefs(weekly: boolean): Promise<SettingsState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("save_email_prefs", { p_weekly: weekly });
  if (error) return { ok: false, message: friendlyError(error) };
  revalidatePath("/settings");
  return { ok: true, message: weekly ? "You'll get your week by email." : "Weekly emails are off." };
}

// Email alerts, one switch per kind (supabase/email-alerts.sql, Linear FIX-18).
// Daily triage (supabase/daily-triage.sql): the once-a-day email when your tools leave drafts. Off by default.
export async function saveDraftReminder(on: boolean): Promise<SettingsState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("save_draft_reminder", { p_on: !!on });
  if (error) return { ok: false, message: friendlyError(error) };
  return { ok: true, message: on ? "We'll email you once a day when your tools notice something." : "Daily draft emails are off." };
}

export async function saveUnsignedReminder(on: boolean): Promise<SettingsState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("save_unsigned_reminder", { p_on: !!on });
  if (error) return { ok: false, message: friendlyError(error) };
  return { ok: true, message: on ? "We'll email you once a week when a result is waiting to be signed." : "The weekly not-signed-yet email is off." };
}

export async function saveEmailAlerts(kinds: { messages: boolean; requests: boolean; comments: boolean }): Promise<SettingsState> {
  const { supabase, user } = await getViewer();
  if (!user) return { ok: false, message: "Log in again." };
  const { error } = await supabase.rpc("save_email_alerts", { p_messages: !!kinds.messages, p_requests: !!kinds.requests, p_comments: !!kinds.comments });
  if (error) return { ok: false, message: friendlyError(error) };
  revalidatePath("/settings");
  return { ok: true, message: "Email alerts saved." };
}
