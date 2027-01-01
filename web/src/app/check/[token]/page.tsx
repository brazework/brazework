import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/ui";
import { dbFeatures } from "@/lib/db-features";
import { Interview } from "@/components/torch/interview";
import { torchOpen } from "@/lib/torch/actions";
import { openWorkCheck } from "@/lib/work-check-applicant";
import { CheckFlow, Done } from "./flow";

// /check/<token>: a company asked a job applicant to show their work (Linear BRA-132). No account: the
// link, emailed to the applicant, is the key, as on the signing page (/vouch/<token>). The applicant
// picks one public project, Torch asks three questions about it, they answer and send. About five
// minutes, phone first. The URL is a secret, so it's never indexed and never sent on as a referrer.
export const metadata: Metadata = {
  title: "Show your work",
  description: "A company asked to see a project you built.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export const maxDuration = 180; // making the card is up to two calls to Claude, each tried twice

export default function CheckPage({ params }: PageProps<"/check/[token]">) {
  return (
    <main className="relative isolate min-h-dvh overflow-x-clip px-5 pt-5 pb-10 sm:grid sm:place-items-center sm:py-10 xl:px-12">
      <div className="app-backdrop absolute inset-0 -z-10" />
      <ThemeToggle className="absolute top-4 right-4" />
      <div className="mx-auto w-full max-w-xl has-[.ti]:max-w-[86rem]">
        <Link href="/" aria-label="Brazework home" className="mb-6 inline-block"><Logo /></Link>
        <Suspense fallback={<div className="h-96 shimmer rounded-2xl" />}>
          <Check params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function Check({ params }: { params: PageProps<"/check/[token]">["params"] }) {
  await connection(); // every link is read fresh: whether it is still open depends on the time
  const { token } = await params;
  const f = await dbFeatures();
  const c = f.workChecks ? await openWorkCheck(token) : null;
  // Not a work check: it may be a Torch interview a company sent for one of its roles (BRA-162).
  if (!c && f.torchInterviews && f.torchFlow) {
    const v = await torchOpen({ token });
    // Companies don't send these any more, and nobody there reads the answers. Someone who already finished still gets their card.
    if (v && (v.state === "submitted" || v.state === "reported")) return <Interview who={{ token }} initial={v} />;
    if (v) return (
      <section className="rounded-2xl border border-line bg-surface p-6 shadow-[var(--shadow)]">
        <h1 className="text-xl font-semibold tracking-tight">You don&apos;t need to do this one.</h1>
        <p className="mt-2 text-sm text-muted">{v.company || "The company"} sent this link before we stopped offering it. Nothing you wrote here was sent to them. If you&apos;re still talking, write to them directly.</p>
        <p className="mt-4 text-sm"><Link href="/signup" className="font-medium underline underline-offset-4">Start your own record</Link>, free.</p>
      </section>
    );
  }
  if (!c || c.state === "withdrawn") {
    return (
      <section className="rounded-2xl border border-line bg-surface p-6 shadow-[var(--shadow)]">
        <h1 className="text-xl font-semibold tracking-tight">This link isn&apos;t open.</h1>
        <p className="mt-2 text-sm text-muted">It may have expired or been withdrawn. If the company still wants to see your work, they can send you a new link.</p>
      </section>
    );
  }
  if (c.state === "submitted" || c.state === "reported") return <Done company={c.company} again />;
  return <CheckFlow token={token} check={c} />;
}
