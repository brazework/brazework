import { proofSource } from "@/lib/proof-source";
import type { Metadata } from "next";
import { ProofMediaList } from "@/components/projects/proof-media";
import { splitProof } from "@/lib/proof-media";
import { ExternalLink, FileCheck2 } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/ui";
import { SIGNER_ROLES, SIGN_TIME } from "@/lib/vouch-email";
import { previewVouch, vouchInbox } from "@/lib/vouches";
import { AnswerForm } from "./answer-form";
import { MoreAsks } from "./more-asks";

// /vouch/<token>: someone a member asked (a professor, TA, PI, coworker, mentor) vouches for one
// milestone, or declines (supabase/vouches.sql, Linear FIX-94). Works signed out: the link, emailed to
// the address they really use (a university or work one carries the most weight), is the proof. The URL is a secret, so it's never indexed and
// never sent on as a referrer (evidence links open without one).
export const metadata: Metadata = {
  title: "Sign their work",
  description: "Someone asked you to sign a milestone on Brazework.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function VouchPage({ params }: PageProps<"/vouch/[token]">) {
  return (
    <main className="relative isolate grid min-h-dvh place-items-center px-6 py-16">
      <div className="app-backdrop absolute inset-0 -z-10" />
      <ThemeToggle className="absolute top-5 right-5" />
      <div className="w-full max-w-lg">
        <Link href="/" aria-label="Brazework home" className="mb-10 inline-block"><Logo /></Link>
        <Suspense fallback={<div className="h-96 shimmer rounded-3xl" />}>
          <Vouch params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function Vouch({ params }: { params: PageProps<"/vouch/[token]">["params"] }) {
  const { token } = await params;
  // Other asks to the same address (signer-tools.sql): shown while this link is live, or for a day after it's used.
  const [v, more] = await Promise.all([previewVouch(token), vouchInbox(token)]);
  const domain = v?.email.split("@")[1] ?? "";
  if (!v || v.state !== "asked") {
    const why = !v ? "This link isn't valid." : v.state === "expired" ? "This link has expired." : v.state === "vouched" ? "You've already signed this. Thank you." : v.state === "declined" ? "You declined this one." : "This ask was closed.";
    return (
      <>
        <section className="rounded-2xl border border-line bg-surface p-7 shadow-[var(--shadow)]">
          <h1 className="text-xl font-semibold tracking-tight">{why}</h1>
          <p className="mt-2 text-sm text-muted">If they still need a signature, they can send you a new link from Brazework.</p>
        </section>
        {more.length > 0 && <MoreAsks token={token} asks={more} domain={domain} />}
      </>
    );
  }
  // A milestone logged by an AI tool keeps its first link in both places: show it once.
  const all = [...new Set([v.evidence, ...v.evidence_items.map((e) => e.url ?? "")])].filter((u): u is string => /^https:\/\//.test(u));
  const shown = splitProof(v.evidence_items, all.map((url) => ({ url })));
  const links = shown.links.map((l) => l.url);
  return (
    <>
    <section className="rounded-2xl border border-line bg-surface p-6 shadow-[var(--shadow)] sm:p-7">
      {v.class
        ? <p className="text-sm text-muted"><b className="font-semibold text-text">{v.member || "A student"}</b> asked you, as the professor of {v.class}, to sign the result of their class project. Sign it if you saw it.</p>
        : v.relationship === "sponsor"
        ? <p className="text-sm text-muted"><b className="font-semibold text-text">{v.member || "The team"}</b> logged this on the capstone project you sponsor. If you saw it, sign it off.</p>
        : <p className="text-sm text-muted"><b className="font-semibold text-text">{v.member || "Someone"}</b> listed you as {SIGNER_ROLES[v.relationship] ?? SIGNER_ROLES.other} who saw this happen.</p>}
      <p className="mt-1 text-xs text-faint">It takes {SIGN_TIME}. No account needed: this link is how we know it&apos;s you.</p>
      <div className="mt-4 rounded-xl border border-line bg-surface-2/60 p-4">
        {v.project && <p className="text-xs font-medium text-faint">{v.project}</p>}
        <h1 className="mt-0.5 text-lg font-semibold tracking-tight">{v.title}</h1>
        {v.detail && <p className="mt-1.5 text-sm leading-relaxed text-text-2">{v.detail}</p>}
        {/* Photos and videos uploaded to Brazework show as themselves, so the signer sees what they sign. */}
        <ProofMediaList media={shown.media} className="mt-3" />
        {links.length > 0 && (
          <ul className="mt-3 flex flex-col gap-1.5">
            {links.map((u) => (
              <li key={u}><a href={u} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"><FileCheck2 className="size-4 shrink-0" /><span className="min-w-0"><span className="block truncate">{proofSource(u)?.label ?? "Proof"}</span><span className="block truncate text-xs font-normal text-muted">{u.replace(/^https:\/\//, "")}</span></span><ExternalLink className="size-3.5 shrink-0 text-faint" /></a></li>
            ))}
          </ul>
        )}
      </div>
      <AnswerForm token={token} domain={domain} email={v.email} />
    </section>
    {more.length > 0 && <MoreAsks token={token} asks={more} domain={domain} />}
    </>
  );
}
