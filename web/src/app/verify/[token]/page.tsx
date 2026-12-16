import { createHash } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/ui";
import { getViewer } from "@/lib/supabase/server";
import type { Metric } from "@/lib/weekly-drafts";
import { SignForm } from "./sign-form";

// /verify/<token> (Linear BRA-150): the person an engineer asked confirms one claim in about five
// seconds, without an account. They see only the public claim, its numbers and skills; they tick the
// Safe Harbor box and sign, or ask for changes with a one-line note. The URL is a secret: never indexed,
// never sent on as a referrer.
export const metadata: Metadata = {
  title: "Confirm their work",
  description: "Someone asked you to confirm a summary of their work on Brazework.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export type ClaimPreview = {
  state: "asked" | "vouched" | "declined" | "expired" | "withdrawn";
  email: string; kind: string; relationship: string; member: string; first: string;
  claim: string; skills: string[]; metrics: Metric[]; achieved_on: string; expires_at: string;
  seal?: { on: boolean; release_on: string | null; outline: string; export_controlled: boolean } | null;
  attestation: { hash: string; signed_at: string; domain: string } | null;
};

export default function VerifyPage({ params }: PageProps<"/verify/[token]">) {
  return (
    <main className="relative isolate grid min-h-dvh place-items-center px-6 py-16">
      <div className="app-backdrop absolute inset-0 -z-10" />
      <ThemeToggle className="absolute top-5 right-5" />
      <div className="w-full max-w-lg">
        <Link href="/" aria-label="Brazework home" className="mb-10 inline-block"><Logo /></Link>
        <Suspense fallback={<div className="h-96 shimmer rounded-3xl" />}>
          <Verify params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function Verify({ params }: { params: PageProps<"/verify/[token]">["params"] }) {
  const { token } = await params;
  const valid = /^[A-Za-z0-9_-]{20,100}$/.test(token);
  const { supabase } = await getViewer();
  const { data } = valid ? await supabase.rpc("claim_preview", { p_token_hash: createHash("sha256").update(token).digest("hex") }) : { data: null };
  const p = data as ClaimPreview | null;
  if (!p) return <Closed title="This link isn't valid" body="Check you opened the whole link from the email. If it still doesn't work, ask them to send a new one." />;
  if (p.state === "vouched") return <Closed title="Already signed" body={`You confirmed ${p.first || "their"}'s claim. Thank you.`} hash={p.attestation?.hash} />;
  if (p.state === "declined") return <Closed title="You asked for changes" body="They have your note. If they send a new version, you'll get a new link." />;
  if (p.state === "expired") return <Closed title="This link has expired" body="Links work for 14 days. Ask them to send a new one." />;
  if (p.state === "withdrawn") return <Closed title="This ask was closed" body="They withdrew it or someone else already signed." />;
  return <SignForm token={token} p={p} />;
}

function Closed({ title, body, hash }: { title: string; body: string; hash?: string }) {
  return (
    <div className="panel-raised rounded-2xl p-7">
      <h1 className="text-xl font-medium text-text">{title}</h1>
      <p className="mt-2 text-sm text-muted">{body}</p>
      {hash && <p className="mt-4 break-all font-mono text-[11px] text-faint">Tamper check {hash}</p>}
    </div>
  );
}
