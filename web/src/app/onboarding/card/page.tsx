import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/supabase/server";
import { keepCards } from "@/lib/torch/keep";

// Right after "About you": someone who already did a company's interview has shown their work, so their
// card goes in and they land on it, instead of being asked what they built. Anyone else carries on.
export default function Page() {
  return <Suspense fallback={<p className="p-8 text-[0.9375rem] text-muted">One moment…</p>}><Card /></Suspense>;
}

async function Card(): Promise<never> {
  const { supabase, user, profile } = await getViewer();
  if (!user) redirect("/login");
  const card = profile ? await keepCards() : null;
  if (!card) redirect("/onboarding");
  if (!profile!.onboarded) await supabase.from("profiles").update({ onboarded: true }).eq("id", user.id);
  redirect(card);
}
