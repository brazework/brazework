import type { Metadata } from "next";
import { ProfileViewSharingSetting } from "./profile-view-sharing";
import { PersonalEmailForm } from "./personal-email-form";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/app/page-ui";
import { dbFeatures } from "@/lib/db-features";
import { listApiTokens } from "@/lib/api-tokens";
import { isConnected } from "@/lib/tool-setup";
import { getViewer } from "@/lib/supabase/server";
import { AiToolsSettings, AppearanceSettings, BlockedList, EmailSettings, EmberSettings, HelpSettings, FindableSetting, DeleteAccount, DownloadData, MessagingSettings, PasswordForm, ProfileSettings } from "./settings-client";
import { OnlineStatusSetting } from "./online-setting";
import { PlanSettings } from "./plan";
import { plusOnSale } from "@/lib/billing";
import { planLine, type MyPlan } from "@/lib/subscription";
import { SettingsShell, type Group } from "./settings-shell";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-[var(--page)]">
      <h1 className="sr-only">Settings</h1>
      <Suspense fallback={<Skeleton className="mt-6 h-[600px]" />}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  const { supabase, user, profile } = await getViewer();
  if (!user || !profile) redirect("/login");
  const { copilotChats: saving, mcp: mcpOn, gradYear: gradYearOn, accountType: canSwitch, linkedinRequired: linkedinOn } = await dbFeatures();
  const tokens = mcpOn ? await listApiTokens() : [];
  // What Torch remembers (supabase/ember-memory.sql): listed in the Torch section, each with Forget.
  const memories = (await dbFeatures()).emberMemory ? (((await supabase.from("ember_memories").select("id, body, created_at").order("created_at", { ascending: false }).limit(50)).data ?? []) as { id: string; body: string; created_at: string }[]) : undefined;
  const [ms, blocks, chatCount, ep, gy, ea, viewSharing] = await Promise.all([
    supabase.from("message_settings").select("requests_on, who_can_message").eq("user_id", user.id).maybeSingle(),
    supabase.from("message_blocks").select("blocked, created_at").eq("blocker", user.id).order("created_at", { ascending: false }),
    saving ? supabase.from("copilot_chats").select("id", { count: "exact", head: true }).eq("user_id", user.id) : Promise.resolve({ count: 0 }),
    // Before email-digest.sql there's no table; the section stays hidden.
    supabase.from("email_prefs").select("weekly_digest").eq("user_id", user.id).maybeSingle(),
    gradYearOn ? supabase.from("profiles").select("grad_year").eq("id", user.id).maybeSingle() : Promise.resolve({ data: null }),
    // Before email-alerts.sql these columns don't exist; the alert switches stay hidden.
    supabase.from("email_prefs").select("alert_messages, alert_requests, alert_comments").eq("user_id", user.id).maybeSingle(),
    supabase.rpc("my_profile_view_sharing"),
  ]);
  // Before daily-triage.sql there's no daily_drafts column; the switch stays hidden.
  const dd = (await dbFeatures()).dailyTriage ? await supabase.from("email_prefs").select("daily_drafts").eq("user_id", user.id).maybeSingle() : null;
  const dailyDrafts = dd && !dd.error ? Boolean((dd.data as { daily_drafts?: boolean } | null)?.daily_drafts) : undefined;
  // Before unsigned-reminder.sql there's no unsigned_weekly column; the read fails and the switch stays hidden.
  const uw = await supabase.from("email_prefs").select("unsigned_weekly").eq("user_id", user.id).maybeSingle();
  const unsignedWeekly = uw.error ? undefined : (uw.data as { unsigned_weekly?: boolean } | null)?.unsigned_weekly ?? true;
  // The member's own LinkedIn link (supabase/linkedin-required.sql): undefined hides the field, "" means none.
  const li = linkedinOn ? await supabase.rpc("my_linkedin") : null;
  const linkedin = li && !li.error ? ((li.data as string | null) ?? "") : undefined;
  // Whether it shows on their profile (supabase/linkedin-public.sql): undefined hides the switch until that step has run.
  const lp = linkedin !== undefined ? await supabase.rpc("my_linkedin_public") : null;
  const linkedinPublic = lp && !lp.error ? lp.data === true : undefined;
  // undefined hides the field (grad-year.sql hasn't run); null means not set.
  const gradYear = gradYearOn ? ((gy.data as { grad_year: number | null } | null)?.grad_year ?? null) : undefined;
  const emailOn = !ep.error;
  const a = ea.data as { alert_messages: boolean; alert_requests: boolean; alert_comments: boolean } | null;
  const alerts = ea.error ? undefined : { messages: a?.alert_messages ?? true, requests: a?.alert_requests ?? true, comments: a?.alert_comments ?? true };
  const ids = (blocks.data ?? []).map((b) => b.blocked as string);
  const { data: people } = ids.length ? await supabase.from("profiles").select("id, first_name, last_name").in("id", ids) : { data: [] };
  const blocked = ids.map((id) => {
    const p = (people ?? []).find((x: { id: string }) => x.id === id) as { first_name: string; last_name: string } | undefined;
    return { id, name: p ? `${p.first_name} ${p.last_name}`.trim() : "Former member" };
  });

  const f = await dbFeatures();
  const [{ data: findable }, { data: runs }] = await Promise.all([
    f.matches ? supabase.from("match_settings").select("findable").eq("uid", user.id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("organization_admins").select("organizations!inner(name)").eq("uid", user.id).limit(1),
  ]);
  const [{ data: plan }, { data: plus }] = f.money ? await Promise.all([supabase.from("member_plans").select("*").eq("user_id", user.id).maybeSingle(), supabase.rpc("has_plus")]) : [{ data: null }, { data: false }];
  const planRow = plan as (MyPlan & { customer_ref?: string }) | null, said = planLine(planRow, plus === true);
  const org = (runs?.[0] as unknown as { organizations: { name: string } | { name: string }[] } | undefined)?.organizations, company = (Array.isArray(org) ? org[0] : org)?.name ?? null;
  const school = (await supabase.rpc("is_school_email", { p_email: user.email ?? "" })).data === true;
  const groups: Group[] = [
    { id: "you", parts: [
      { id: "profile", title: "Profile", desc: "What people see on your portfolio and posts.", words: "name headline studying working linkedin field graduation year interests topics", node: <ProfileSettings profile={profile} gradYear={gradYear} canSwitch={canSwitch} linkedin={linkedin} linkedinPublic={linkedinPublic} /> },
      { id: "appearance", title: "Light or dark", words: "appearance theme colour color mode", node: <AppearanceSettings /> },
      { id: "help", title: "Help", words: "tour support contact", node: <HelpSettings /> },
    ] },
    { id: "found", parts: [
      ...(f.matches ? [{ id: "companies", title: "Companies", words: "findable matches hiring recruiters jobs visible", node: <FindableSetting on={!!(findable as { findable: boolean } | null)?.findable} address="/opportunities" /> }] : []),
      { id: "privacy", title: "What others see", words: "online status dot profile views viewers private", node: <><OnlineStatusSetting />{!viewSharing.error && <ProfileViewSharingSetting enabled={viewSharing.data === true} />}</> },
      { id: "messaging", title: "Who can write to you", words: "messaging messages requests chats privacy", node: <MessagingSettings requestsOn={ms.data ? Boolean(ms.data.requests_on) : true} who={ms.data?.who_can_message ?? "everyone"} /> },
      { id: "blocked", title: "Blocked people", desc: "They can't message you or see your activity.", words: "block unblock", node: <BlockedList people={blocked} /> },
    ] },
    { id: "tools", parts: [
      ...(mcpOn ? [{ id: "ai-tools", title: "Your tools", desc: "Claude Code, Cursor, Codex and GitHub leave drafts for your record. You approve each one.", words: "ai mcp claude cursor codex github connect integrations api token", node: <AiToolsSettings connected={tokens.filter((t) => !t.revoked_at && isConnected(t)).length} total={tokens.filter((t) => !t.revoked_at).length} /> }] : []),
      { id: "ember", title: "Torch", desc: "What it can see, what it can do, and your chats with it.", words: "ai agent memory remembers chats delete data", node: <EmberSettings saving={saving} chats={chatCount.count ?? 0} memories={memories} /> },
    ] },
    ...(f.money ? [{ id: "plan" as const, parts: [{ id: "plus", title: said.title, words: "plan plus billing pay payment card receipt invoice cancel refund upgrade subscription", node: <PlanSettings line={said.line} alert={said.alert} plus={said.title === "Plus"} canManage={!!planRow?.customer_ref} onSale={plusOnSale()} /> }] }] : []),
    ...(emailOn ? [{ id: "notifications" as const, parts: [{ id: "email", title: "Email", words: "notifications alerts digest weekly daily inbox", node: <EmailSettings weekly={ep.data ? Boolean(ep.data.weekly_digest) : true} alerts={alerts} dailyDrafts={dailyDrafts} unsignedWeekly={unsignedWeekly} /> }] }] : []),
    { id: "security", parts: [
      { id: "account", title: "Sign-in", words: "account email password log out session", node: <>
        <p className="text-sm text-muted">Signed in as <span className="text-text">{user.email}</span></p>
        {school && <PersonalEmailForm student={profile.account_type === "student"} />}
        <PasswordForm />
        <form action="/auth/signout" method="post" className="mt-6 border-t border-line pt-6"><button className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm transition hover:bg-hover">Log out</button></form>
      </> },
      { id: "data", title: "Your data", words: "download export copy privacy", node: <DownloadData /> },
      { id: "delete", title: "Delete my account", words: "close remove leave", apart: true, node: <DeleteAccount /> },
    ] },
  ];
  return <SettingsShell groups={groups} company={company} />;
}
