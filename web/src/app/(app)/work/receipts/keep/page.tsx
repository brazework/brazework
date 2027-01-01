import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/supabase/server";
import { keepCards } from "@/lib/torch/keep";

// Where a candidate lands after logging in to keep their card (lib/torch/keep.ts): put it in, then show it.
// A page and not a route handler: after a password login the browser follows a page's redirect, not a route's.
export default function Page() {
  return <Suspense fallback={<p className="text-[0.9375rem] text-muted">Putting your card in your account…</p>}><Keep /></Suspense>;
}

async function Keep(): Promise<never> {
  const { user, profile } = await getViewer();
  redirect(!user ? "/login?next=/work/receipts/keep" : !profile?.onboarded ? "/onboarding" : (await keepCards()) ?? "/work/receipts");
}
