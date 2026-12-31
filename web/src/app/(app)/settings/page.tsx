import type { Metadata } from "next";
import Link from "next/link";
import { ProfileViewSharingSetting } from "./profile-view-sharing";
import { PersonalEmailForm } from "./personal-email-form";
import { SchoolEmailForm } from "./school-email-form";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader, Panel, Skeleton } from "@/components/app/page-ui";
import { ManagePlusButton } from "@/components/app/manage-plus";
import { plusOnSale } from "@/lib/billing";
import { dbFeatures } from "@/lib/db-features";
import { EMBER_DAILY_LIMIT, PLUS } from "@/lib/pricing";
import { listApiTokens } from "@/lib/api-tokens";
import { isConnected } from "@/lib/tool-setup";
import { getViewer } from "@/lib/supabase/server";
import { AiToolsSettings, AppearanceSettings, BlockedList, EmailSettings, EmberSettings, HelpSettings, MessagingSettings, PasswordForm, ProfileSettings, YourDataSettings } from "./settings-client";
import { OnlineStatusSetting, SettingsNav } from "./settings-nav";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-2xl lg:max-w-5xl">
      <PageHeader title="Settings" subtitle="Your profile, how Brazework looks, who can reach you, and your account." />
      <Suspense fallback={<Skeleton className="mt-6 h-[600px]" />}>
        <Settings />
      </Suspense>
    </div>
  );
}

function Section({ id, title, desc, children }: { id: string; title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-[calc(var(--m-top)+6.5rem)] md:scroll-mt-28 lg:scroll-mt-8">
      <Panel className="p-4 sm:p-6">
        <header className="mb-5">
          <h2 id={`${id}-heading`} className="text-lg font-semibold tracking-tight">{title}</h2>
          {desc && <p className="mt-1 text-sm text-muted">{desc}</p>}
        </header>
        {children}
      </Panel>
    </section>
  );
}

async function Settings() {
  const { supabase, user, profile } = await getViewer();
  if (!user || !profile) redirect("/login");
  const { copilotChats: saving, mcp: mcpOn, gradYear: gradYearOn, accountType: canSwitch, linkedinRequired: linkedinOn, money: moneyOn } = await dbFeatures();
  // Your plan (BRA-145): Plus or Free. Before money.sql there's no plan to show, so the section hides.
  const plus = moneyOn ? (await supabase.rpc("has_plus")).data === true : false;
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

  return (
    <div className="mt-6 grid gap-5 lg:grid-cols-[218px_minmax(0,1fr)] lg:gap-7">
      <SettingsNav email={emailOn} tools={mcpOn} plan={moneyOn} />
      <div className="min-w-0 space-y-4">
        <Section id="profile" title="Profile" desc="What people see on your profile and posts.">
          <div className="mb-5"><Link href="/profile" className="inline-flex min-h-10 items-center rounded-lg border border-line px-3 text-sm font-medium transition hover:bg-hover">View your profile</Link></div>
          <ProfileSettings profile={profile} gradYear={gradYear} canSwitch={canSwitch} linkedin={linkedin} linkedinPublic={linkedinPublic} />
        </Section>
        <Section id="appearance" title="Appearance" desc="Light or dark, and the colour theme."><AppearanceSettings /></Section>
        {emailOn && <Section id="email" title="Email" desc="What Brazework sends to your inbox. Sign-in emails always come."><EmailSettings weekly={ep.data ? Boolean(ep.data.weekly_digest) : true} alerts={alerts} dailyDrafts={dailyDrafts} unsignedWeekly={unsignedWeekly} /></Section>}
        <Section id="messaging" title="Messaging and privacy" desc="Who can contact you and what others can see."><OnlineStatusSetting />{!viewSharing.error && <div className="mt-6 border-t border-line pt-6"><ProfileViewSharingSetting enabled={viewSharing.data === true} /></div>}<div className="my-6 border-t border-line" /><MessagingSettings requestsOn={ms.data ? Boolean(ms.data.requests_on) : true} who={(ms.data?.who_can_message as "everyone" | "communities" | "connections") ?? "everyone"} /></Section>
        <Section id="blocked" title="Blocked people" desc="People who can't message you or see your activity."><BlockedList people={blocked} /></Section>
        <Section id="ember" title="Torch and your data" desc="What Brazework's AI teammate can see, what it can do, and your chats with it."><EmberSettings saving={saving} chats={chatCount.count ?? 0} memories={memories} /></Section>
        {mcpOn && <Section id="ai-tools" title="Your tools" desc="Use your Brazework from Claude Code, Cursor, Codex and other AI tools."><AiToolsSettings connected={tokens.filter((t) => !t.revoked_at && isConnected(t)).length} total={tokens.filter((t) => !t.revoked_at).length} /></Section>}
        {moneyOn && (
          <Section id="plan" title="Your plan" desc={plus ? `You're on ${PLUS.name}. Change your card, switch between monthly and yearly, or cancel, on Stripe's secure page.` : "What your account includes."}>
            {plus ? (
              <div className="flex flex-col gap-4">
                <p className="flex items-center gap-2 text-sm"><span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-semibold text-accent">{PLUS.name}</span> Active. Torch {EMBER_DAILY_LIMIT.plus} a day, and every verified company that looked in the last 90 days.</p>
                <div className="flex flex-wrap items-start gap-3">
                  <ManagePlusButton />
                  <Link href="/dashboard" className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-text-2 transition hover:bg-hover hover:text-text">See who looked</Link>
                </div>
                <p className="text-xs text-muted">If you cancel, {PLUS.name} stays on until the end of the period you&apos;ve paid for. Your record stays yours either way.</p>
              </div>
            ) : profile.account_type === "student" ? (
              <p className="text-sm text-muted">Free. Students never pay: your record, every signature, your clubs and being found are free for good.</p>
            ) : (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-muted">Free. Your record, signatures, clubs and being found, with Torch {EMBER_DAILY_LIMIT.free} a day.</p>
                {plusOnSale() && <Link href="/plus" className="inline-flex min-h-10 items-center self-start rounded-lg border border-line px-4 text-sm font-medium transition hover:bg-hover">See {PLUS.name}</Link>}
              </div>
            )}
          </Section>
        )}
        <Section id="account" title="Account" desc="Your sign-in email, password and session.">
          <p className="text-sm text-muted">Signed in as <span className="text-text">{user.email}</span></p>
          {profile.account_type === "student" && <SchoolEmailForm eligible={(await supabase.rpc("student_plus_eligible")).data === true} />}
          {(await supabase.rpc("is_school_email", { p_email: user.email ?? "" })).data === true && <PersonalEmailForm student={profile.account_type === "student"} />}
          <PasswordForm />
          <form action="/auth/signout" method="post" className="mt-6 border-t border-line pt-6">
            <button className="inline-flex h-10 items-center rounded-lg border border-line px-4 text-sm transition hover:bg-hover">Log out</button>
          </form>
        </Section>
        <Section id="data" title="Your data" desc="Download everything you've put on Brazework, or delete your account."><YourDataSettings /></Section>
        <Section id="help" title="Help" desc="Tours, what's new, and how to reach us."><HelpSettings /></Section>
      </div>
    </div>
  );
}
