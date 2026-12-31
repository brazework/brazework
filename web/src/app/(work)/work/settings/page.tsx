import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader, Skeleton } from "@/components/app/page-ui";
import { getViewer } from "@/lib/supabase/server";
import { WorkSettings } from "./work-settings";

export const metadata: Metadata = { title: "Settings" };

// Who can find you (Linear BRA-150). Everyone starts in stealth: no search, only links you send.
export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Who can find you" subtitle="You start private. Companies find you in search only if you turn that on, and never your current employer." />
      <Suspense fallback={<Skeleton className="mt-6 h-64" />}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  const { user, supabase } = await getViewer();
  if (!user) redirect("/login?next=/work/settings");
  const { data } = await supabase.rpc("my_work_profile");
  const p = (data ?? {}) as { stage?: string | null; current_employer_domain?: string | null; open_to_work?: boolean; stealth?: boolean };
  return <WorkSettings stage={p.stage ?? ""} domain={p.current_employer_domain ?? ""} openToWork={!!p.open_to_work} stealth={p.stealth ?? true} />;
}
