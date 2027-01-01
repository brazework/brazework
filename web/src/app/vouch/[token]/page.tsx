import { proofSource } from "@/lib/proof-source";
import type { Metadata } from "next";
import { ProofMediaList } from "@/components/projects/proof-media";
import { splitProof } from "@/lib/proof-media";
import { ExternalLink, FileCheck2 } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { same } from "@/lib/in-short";
import { StageTop } from "@/components/torch/stage/top";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/ui";
import { asSigner, SIGN_TIME } from "@/lib/vouch-email";
import { previewVouch, vouchInbox, vouchTorchCheck, vouchVia } from "@/lib/vouches";
import { CheckedCard } from "@/components/torch/check/checked-card";
import { AnswerForm } from "./answer-form";
import { MoreAsks } from "./more-asks";
import "@/components/app/ground.css";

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
    <main className="app-type app-backdrop min-h-dvh overflow-x-clip px-5 pb-16 text-text sm:px-8">
      <div className="mx-auto w-full max-w-6xl">
        <div className="relative z-1 flex items-center justify-between py-5"><Link href="/" aria-label="Brazework home"><Logo /></Link><ThemeToggle /></div>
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
  const [v, more, via, checked] = await Promise.all([previewVouch(token), vouchInbox(token), vouchVia(token), vouchTorchCheck(token)]);
  const domain = v?.email.split("@")[1] ?? "";
  if (!v || v.state !== "asked") {
    const why = !v ? "This link isn't valid." : v.state === "expired" ? "This link has expired." : v.state === "vouched" ? "You've already signed this. Thank you." : v.state === "declined" ? "You declined this one." : "This ask was closed.";
    return (
      <>
        <StageTop title={why}><p className="ts-p">If they still need a signature, they can send you a new link from Brazework.</p>{v?.state === "vouched" && <p className="ts-p"><Link href="/signed">See what you&apos;ve signed</Link> or <Link href="/signup?ref=signer">start your own record</Link>.</p>}</StageTop>
        {more.length > 0 && <div className="mx-auto max-w-2xl"><MoreAsks token={token} asks={more} domain={domain} /></div>}
      </>
    );
  }
  // A milestone logged by an AI tool keeps its first link in both places: show it once.
  const all = [...new Set([v.evidence, ...v.evidence_items.map((e) => e.url ?? "")])].filter((u): u is string => /^https:\/\//.test(u));
  const shown = splitProof(v.evidence_items, all.map((url) => ({ url })));
  const links = shown.links.map((l) => l.url);
  return (
    <>
    <div className="sign-grid">
      <StageTop title={v.title} top={same(v.project ?? "", v.title) ? undefined : <p className="ts-who">{v.project || "Something they made"}</p>}>
      {v.class
        ? <p className="ts-p"><b>{v.member || "A student"}</b> asked you, as the professor of {v.class}, to sign the result of their class project. Sign it if you saw it.</p>
        : v.relationship === "sponsor"
        ? <p className="ts-p"><b>{v.member || "The team"}</b> logged this on the capstone project you sponsor. If you saw it, sign it off.</p>
        : <p className="ts-p"><b>{v.member || "Someone"}</b> listed you as {asSigner(v.relationship)} who saw this happen.</p>}
        {v.detail && <p className="ts-fine max-w-[31rem]">{v.detail}</p>}
        {via && <p className="ts-fine max-w-[31rem]">Logged with {via}. The words were drafted with an AI tool; the work, and the explaining, are theirs. Sign only what you saw.</p>}
        {/* Photos and videos uploaded to Brazework show as themselves, so the signer sees what they sign. */}
        <ProofMediaList media={shown.media} className="mt-3" />
        {links.length > 0 && (
          <ul className="mt-3 flex flex-col gap-1.5">
            {links.map((u) => (
              <li key={u}><a href={u} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"><FileCheck2 className="size-4 shrink-0" /><span className="min-w-0"><span className="block truncate">{proofSource(u)?.label ?? "Proof"}</span><span className="block truncate text-[max(12px,0.8125rem)] font-normal text-muted">{u.replace(/^https:\/\//, "")}</span></span><ExternalLink className="size-3.5 shrink-0 text-faint" /></a></li>
            ))}
          </ul>
        )}
        {/* Torch read the evidence first (torch-checks.sql): the signer sees what it saw and what it couldn't. */}
        {checked && <CheckedCard c={checked} className="tck-sign" />}
        <p className="ts-fine">It takes {SIGN_TIME}. No account needed: this link is how we know it&apos;s you.</p>
      </StageTop>
      <section aria-label="Your answer" className="ts-sheet">
        <AnswerForm token={token} domain={domain} email={v.email} member={v.member} work={v.title} />
      </section>
    </div>
    {more.length > 0 && <div className="mx-auto max-w-2xl"><MoreAsks token={token} asks={more} domain={domain} /></div>}
    </>
  );
}
