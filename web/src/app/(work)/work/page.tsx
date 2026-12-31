import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader, Skeleton } from "@/components/app/page-ui";
import { getViewer } from "@/lib/supabase/server";
import { WeekComposer } from "./week-composer";

export const metadata: Metadata = { title: "This week" };

// This week (Linear BRA-150): tell Torch what you did; get a private promotion entry and a public claim;
// save; ask someone who saw it to sign. About two minutes, once a week.
export default function WeekPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Log your week" subtitle="Say what you did in your own words. You get two drafts: a private entry for your review, and a public line someone who saw the work can sign." />
      <Suspense fallback={<Skeleton className="mt-6 h-72" />}>
        <Week />
      </Suspense>
    </div>
  );
}

async function Week() {
  const { user, supabase } = await getViewer();
  if (!user) redirect("/login?next=/work");
  const { data } = await supabase.rpc("my_work_profile");
  const p = (data ?? {}) as { first_name?: string | null; stage?: string | null };
  return <WeekComposer first={p.first_name ?? ""} stage={p.stage ?? null} />;
}
