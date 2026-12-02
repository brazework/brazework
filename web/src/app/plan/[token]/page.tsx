import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/ui";
import { EVIDENCE_LINE } from "@/lib/class-signoff-email";
import { previewClassPlan } from "@/lib/class-signoffs";
import { PlanForm } from "./plan-form";

// /plan/<token>: a class's professor signs a team's plan at the start of their class project, or declines
// (supabase/class-signoffs.sql, Linear BRA-9). Works signed out: the link, emailed to the address the
// professor signs in with (the team never sees it), is the proof. They sign the plan exactly as this
// page shows it. The URL is a secret, so it's never indexed and never sent on as a referrer.
export const metadata: Metadata = {
  title: "Sign the team's plan",
  description: "A team in your class asked you to sign their plan on Brazework.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PlanPage({ params }: PageProps<"/plan/[token]">) {
  return (
    <main className="relative isolate grid min-h-dvh place-items-center px-4 py-16 sm:px-6">
      <div className="app-backdrop absolute inset-0 -z-10" />
      <ThemeToggle className="absolute top-5 right-5" />
      <div className="w-full max-w-lg">
        <Link href="/" aria-label="Brazework home" className="mb-10 inline-block"><Logo /></Link>
        <Suspense fallback={<div className="h-96 shimmer rounded-3xl" />}>
          <Plan params={params} />
        </Suspense>
      </div>
    </main>
  );
}

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : "");

async function Plan({ params }: { params: PageProps<"/plan/[token]">["params"] }) {
  const { token } = await params;
  const v = await previewClassPlan(token);
  if (!v || v.state !== "asked") {
    const why = !v ? "This link isn't valid."
      : v.state === "signed" ? `You signed this plan${v.signed_at ? ` on ${day(v.signed_at)}` : ""}. Thank you.`
      : v.state === "declined" ? "You declined this plan."
      : v.state === "expired" ? "This link has expired."
      : "This ask was closed.";
    return (
      <section className="rounded-2xl border border-line bg-surface p-7 shadow-[var(--shadow)]">
        <h1 className="text-xl font-semibold tracking-tight">{why}</h1>
        <p className="mt-2 text-sm text-muted">If the team still needs your signature on their plan, they can send you a new link from Brazework.</p>
      </section>
    );
  }
  const where = [v.class, v.term].filter(Boolean).join(" · ");
  return (
    <section className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow)] sm:p-7">
      <p className="text-sm text-muted"><b className="font-semibold text-text">{v.member || "A student"}</b> asked you, as the professor of {v.class || "their class"}, to sign their team&apos;s plan: what they&apos;ll build.</p>
      <p className="mt-1 text-xs text-faint">About a minute. No account needed: this link is how we know it&apos;s you.</p>
      <article aria-label="The team's plan" className="mt-4 rounded-xl border border-line bg-surface-2/60 p-4">
        {where && <p className="text-xs font-medium text-faint">{where}</p>}
        <h1 className="mt-0.5 text-lg font-semibold tracking-tight break-words">{v.project}</h1>
        <p className="mt-2 text-sm leading-relaxed whitespace-pre-line break-words text-text-2">{v.plan}</p>
      </article>
      <p className="mt-3 text-xs text-faint">You sign only this plan, as it reads here: a later edit by the team doesn&apos;t change what you signed. {EVIDENCE_LINE}</p>
      <PlanForm token={token} email={v.email} />
    </section>
  );
}
