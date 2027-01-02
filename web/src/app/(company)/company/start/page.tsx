import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/app/page-ui";
import { PERSONAL_DOMAINS } from "@/lib/signup-path";
import { companyHome, torchCompany } from "../../employers/roles/company";
import { StartForm } from "./start-form";

export const metadata: Metadata = { title: "Set up your company" };

// For someone who already has an account. A newcomer meets the same form in onboarding.
export default function StartPage() {
  return <div className="mx-auto max-w-2xl"><Suspense fallback={<Skeleton className="h-96" />}><Start /></Suspense></div>;
}

async function Start() {
  const { viewer: { user, profile }, company } = await torchCompany();
  if (!user) redirect("/login?next=/company/start");
  if (!profile) redirect("/onboarding");
  const next = await companyHome();
  if (company) redirect(next);
  const domain = (user.email ?? "").split("@")[1]?.toLowerCase() ?? "";
  return <StartForm next={next} domain={domain} personal={PERSONAL_DOMAINS.includes(domain)} />;
}
