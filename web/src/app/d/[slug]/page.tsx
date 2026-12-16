import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Logo } from "@/components/ui";
import { ClaimCard, type AnyClaim } from "@/components/work/claim-card";
import { getViewer } from "@/lib/supabase/server";

// /d/<slug> (Linear BRA-150): a private link an engineer sent to one company or person. Only their
// signed claims, each with its signer and tamper check; never private entries. Opening it is logged and
// the engineer is told. A revoked or expired link shows nothing. Never indexed.
export const metadata: Metadata = { title: "Signed work", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Dossier =
  | { state: "inactive" }
  | { state: "active"; label: string; name: string; headline: string; stage: string | null; claims: AnyClaim[] };

export default function DossierPage({ params }: PageProps<"/d/[slug]">) {
  return (
    <main className="relative isolate min-h-dvh px-6 py-12">
      <div className="app-backdrop absolute inset-0 -z-10" />
      <ThemeToggle className="absolute top-5 right-5" />
      <div className="mx-auto w-full max-w-2xl">
        <Link href="/" aria-label="Brazework home" className="mb-10 inline-block"><Logo /></Link>
        <Suspense fallback={<div className="h-96 shimmer rounded-3xl" />}>
          <View params={params} />
        </Suspense>
      </div>
    </main>
  );
}

const STAGE: Record<string, string> = { student: "Student engineer", intern: "Intern", engineer: "Engineer", hiring: "" };

async function View({ params }: { params: PageProps<"/d/[slug]">["params"] }) {
  const { slug } = await params;
  const { supabase } = await getViewer();
  const { data } = /^[0-9a-f]{36}$/.test(slug) ? await supabase.rpc("open_share_link", { p_slug: slug }) : { data: null };
  const d = (data ?? { state: "inactive" }) as Dossier;
  if (d.state !== "active") {
    return (
      <div className="panel-raised rounded-2xl p-7">
        <h1 className="text-xl font-medium text-text">This link is no longer active</h1>
        <p className="mt-2 text-sm text-muted">The person who sent it revoked it, or it expired. Ask them for a new one.</p>
      </div>
    );
  }
  return (
    <>
      <header>
        <p className="text-sm text-muted">{STAGE[d.stage ?? ""] || "Engineer"}</p>
        <h1 className="mt-1 text-3xl font-[440] tracking-tight text-text">{d.name}</h1>
        {d.headline && <p className="mt-2 text-muted">{d.headline}</p>}
        <p className="mt-4 text-sm text-text-2">{d.claims.length} {d.claims.length === 1 ? "claim" : "claims"} signed by people who saw the work, from their work or school address.</p>
      </header>
      <div className="mt-8 flex flex-col gap-4">
        {d.claims.map((c) => <ClaimCard key={c.id} c={c} />)}
        {d.claims.length === 0 && <p className="text-sm text-muted">Nothing signed to show yet.</p>}
      </div>
      <p className="mt-10 text-xs text-faint">Shared privately through Brazework. Claims leave out confidential details by design; ask {d.name.split(" ")[0]} about the work.</p>
    </>
  );
}
