import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader, Skeleton } from "@/components/app/page-ui";
import { getViewer } from "@/lib/supabase/server";
import { ShareLinks, type LinkRow } from "./share-links";

export const metadata: Metadata = { title: "Share" };

// Share (Linear BRA-150): private links to your signed work, one per company or person, each with an
// end date, a view count and who opened it (their company's domain, when they're signed in as one).
// Revoke any time: the link then shows nothing.
export default function SharePage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Share your signed work" subtitle="Make a private link for one company or person. They see only your signed claims, never your private entries. You see each time it's opened, and can revoke it any time." />
      <Suspense fallback={<Skeleton className="mt-6 h-64" />}>
        <Links />
      </Suspense>
    </div>
  );
}

async function Links() {
  const { user, supabase } = await getViewer();
  if (!user) redirect("/login?next=/work/share");
  const { data, error } = await supabase.rpc("my_share_links");
  if (error) return <p className="mt-6 text-sm text-muted">Sharing isn&apos;t switched on yet on this server.</p>;
  return <ShareLinks links={(data ?? []) as LinkRow[]} />;
}
