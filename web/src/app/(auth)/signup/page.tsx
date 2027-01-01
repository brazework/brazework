import type { Metadata } from "next";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { enabledProviders } from "@/lib/auth-providers";
import { cleanBuild } from "@/lib/front-door";
import { isGoalKind } from "@/lib/goals";
import type { ProviderId } from "@/lib/oauth";
import { isWayIn, type WayIn } from "@/lib/signup-path";
import { rememberedCard } from "@/lib/torch/keep";
import { SignupForm } from "../forms";
import { RememberBuild } from "./remember-build";
import { GoalStart } from "@/components/auth/goal-start";
import { RememberGoal } from "./remember-goal";
import { ProductHuntWelcome } from "@/components/launch/product-hunt-welcome";

export const metadata: Metadata = { title: "Create your account" };

export default function SignupPage({ searchParams }: PageProps<"/signup">) {
  return (
    <Suspense fallback={<SignupForm />}>
      <WithInvite searchParams={searchParams} />
    </Suspense>
  );
}

// /signup?invite=<code> (from a club invite link): show which club, and remember it through sign-up.
// /signup on its own: "Where are you headed?" first (components/auth/goal-start.tsx), then this form.
// /signup?goal=<kind> (from that question, or the landing page's goal picker): remembered through sign-up.
// /signup?as=hiring (from the company page): a work email, then their company.
// /signup?ref=signer (from a signature they just gave): straight to the form, with the address they signed from.
// /signup?card=1 (from a finished interview, lib/torch/keep.ts): the card waiting in this browser.
// /signup?build=<line> (from the landing page's "What are you building?" box): remembered for Today.
async function WithInvite({ searchParams }: { searchParams: PageProps<"/signup">["searchParams"] }) {
  const [sp, providers] = await Promise.all([searchParams, enabledProviders()]);
  const oauth = typeof sp.oauth === "string" ? sp.oauth : undefined;
  const card = sp.card === "1" ? await rememberedCard() : null;
  if (card) return <SignupForm providers={providers} oauth={oauth} card={card} />;
  // Nothing came along: start with where they're headed. "later" is someone who skipped it.
  if (!sp.goal && !sp.build && !sp.invite && !sp.as && !oauth && sp.ref !== "signer") return <><ProductHuntWelcome place="signup" /><GoalStart /></>;
  const goal = isGoalKind(sp.goal) ? <RememberGoal goal={sp.goal} /> : null;
  // Shown on the form too ("Starting with …"), so it's plain it came along.
  const typed = typeof sp.build === "string" ? cleanBuild(sp.build) : "";
  const build = typed ? <RememberBuild build={typed} /> : null;
  return <><ProductHuntWelcome place="signup" />{goal}{build}<InviteForm invite={sp.invite} providers={providers} oauth={oauth} build={typed || undefined} way={isWayIn(sp.as) ? sp.as : undefined} signer={sp.ref === "signer"} /></>;
}

async function InviteForm({ invite, providers, oauth, build, way, signer }: { signer?: boolean; way?: WayIn; invite: string | string[] | undefined; providers: ProviderId[]; oauth?: string; build?: string }) {
  if (typeof invite !== "string" || !/^[0-9a-f]{16}$/.test(invite)) return <SignupForm key={way} providers={providers} oauth={oauth} build={build} way={way} signer={signer} />;
  const supabase = await createClient();
  const { data } = await supabase.rpc("invite_preview", { p_code: invite });
  const name = (data as { name?: string } | null)?.name;
  return name ? <SignupForm invite={invite} clubName={name} providers={providers} oauth={oauth} build={build} /> : <SignupForm providers={providers} oauth={oauth} build={build} />;
}
