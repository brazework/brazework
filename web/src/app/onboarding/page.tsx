import type { Metadata } from "next";
import { WayIn } from "@/components/auth/way-panel";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { dbFeatures } from "@/lib/db-features";
import { getViewer } from "@/lib/supabase/server";
import { goalFrom } from "@/lib/goals";
import { needsLinkedin } from "@/lib/linkedin-gate";
import { isProvider, namesFrom, providerLabel } from "@/lib/oauth";
import { PERSONAL_DOMAINS, WAY_IN_COOKIE } from "@/lib/signup-path";
import { GOAL_COOKIE, goalFromCookie } from "@/lib/way";
import { StartForm } from "../(company)/company/start/start-form";
import { companyHome, torchCompany } from "../(company)/employers/roles/company";
import { FinishSignupForm } from "./finish-signup-form";
import { FirstBuildWizard, type WizardClub } from "./first-build-wizard";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Your first build" };

export default function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  return (
    <WayIn wide>
      <Suspense fallback={<div className="h-96 shimmer rounded-3xl" aria-busy="true" />}>
        <Onboarding searchParams={searchParams} />
      </Suspense>
    </WayIn>
  );
}

async function Onboarding({ searchParams }: { searchParams: PageProps<"/onboarding">["searchParams"] }) {
  const { supabase, user, profile } = await getViewer();
  if (!user) redirect("/login");
  const hiring = (await cookies()).get(WAY_IN_COOKIE)?.value === "hiring";
  // Signed up but no profile yet: "About you" (account type, name, birthday) comes first, for every
  // way in. A provider's sign-up starts the names from what it shared.
  if (!profile) {
    const { data } = await supabase.auth.getClaims();
    const claims = (data?.claims ?? {}) as { user_metadata?: unknown; app_metadata?: { provider?: string } };
    const via = claims.app_metadata?.provider;
    return <FinishSignupForm email={user.email} provider={isProvider(via) ? providerLabel(via) : undefined} {...namesFrom(claims.user_metadata)} way={hiring ? "hiring" : "person"} goal={hiring ? null : goalFromCookie((await cookies()).get(GOAL_COOKIE)?.value)} />;
  }
  if (profile?.onboarded) redirect("/feed");
  // Someone hiring (/signup?as=hiring) sets up their company next, then says what they need.
  if (hiring) {
    const next = await companyHome();
    if ((await torchCompany()).company) redirect(next);
    const domain = (user.email ?? "").split("@")[1]?.toLowerCase() ?? "";
    return <StartForm inline next={next} domain={domain} personal={PERSONAL_DOMAINS.includes(domain)} />;
  }
  const student = profile?.account_type === "student";
  // Build-first (the Product Hunt launch): the way in is the first milestone. Someone who hasn't
  // built anything yet can set up their profile instead (?path=profile), the form as it was.
  if ((await searchParams).path !== "profile") {
    // Clubs that can sign it: theirs (an invite they followed), then open clubs, biggest first. The
    // wizard puts the ones in the field they pick at the top.
    const [mine, open] = await Promise.all([
      supabase.from("community_members").select("community:communities!inner(id, name, field, member_count)").eq("uid", user.id).neq("community.type", "class").limit(10),
      supabase.from("communities").select("id, name, field, member_count").eq("privacy", "public").not("type", "in", "(study,class)").order("member_count", { ascending: false }).limit(60),
    ]);
    type Row = { id: string; name: string; field: string | null; member_count: number };
    const own = ((mine.data ?? []) as unknown as { community: Row | null }[]).map((m) => m.community).filter((c): c is Row => !!c);
    const ids = new Set(own.map((c) => c.id));
    const clubs: WizardClub[] = [
      ...own.map((c) => ({ id: c.id, name: c.name, field: c.field ?? "", members: c.member_count, mine: true })),
      ...((open.data ?? []) as Row[]).filter((c) => !ids.has(c.id)).map((c) => ({ id: c.id, name: c.name, field: c.field ?? "", members: c.member_count, mine: false })),
    ];
    // A working account adds its LinkedIn link before asking a person to sign (Linear FIX-214): the
    // last screen offers the field to one that has none.
    const { data: goal } = (await dbFeatures()).goals ? await supabase.from("member_goals").select("kind, target").eq("uid", user.id).eq("status", "active").limit(1).maybeSingle() : { data: null };
    return <FirstBuildWizard goal={goal ? goalFrom(goal.kind, goal.target) : null} firstName={profile.first_name ?? ""} student={student} userId={user.id} clubs={clubs} askLinkedin={!student && (await needsLinkedin(supabase))} />;
  }
  const { data: goalOf } = (await dbFeatures()).goals ? await supabase.from("member_goals").select("kind, target").eq("uid", user.id).eq("status", "active").limit(1).maybeSingle() : { data: null };
  // Graduation year is asked of students only, once supabase/grad-year.sql has run.
  const askGradYear = student && (await dbFeatures()).gradYear;
  return <OnboardingForm target={(goalOf ? goalFrom(goalOf.kind, goalOf.target) : null)?.target} email={user.email} firstName={profile?.first_name ?? ""} student={student} askGradYear={askGradYear} />;
}
