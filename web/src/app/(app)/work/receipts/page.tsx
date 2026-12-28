import type { Metadata } from "next";
import { cn } from "@/lib/forge";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { Skeleton } from "@/components/app/page-ui";
import { Bench } from "@/components/torch/brief-view";
import { Seam, type Joint } from "@/components/torch/seam";
import { CardChip } from "@/components/torch/views";
import { dbFeatures } from "@/lib/db-features";
import { getViewer } from "@/lib/supabase/server";
import { keepCards } from "@/lib/torch/keep";
import { fieldLabel, type Result } from "@/lib/torch/rules";
import { StartForm } from "./receipts-client";

// Prove your own work with Torch (Linear BRA-163): start an interview about something you built, or a
// club result that's already verified, and keep every receipt here. Free for the person.
export const metadata: Metadata = { title: "Cards", robots: { index: false, follow: false } };

const TITLE = "Get interviewed on your best work.";
const LEAD = "Tell Torch about one thing you built and answer three questions. You keep the card, and send it to any company you like.";
const HOW: Joint[] = [["Show what you built", "One piece of work"], ["Answer Torch", "Three questions"], ["Share your card", "Any company"]].map(([label, note]) => ({ label, note, state: label === "Show what you built" ? "now" : "waiting" }));
const Top = () => <Bench title={TITLE} split seam={<Seam joints={HOW} label="How it works" />}><p className="bench-p max-w-xl">{LEAD}</p></Bench>;
const under = "relative z-1 mx-[clamp(0.6rem,2vw,1.75rem)] -mt-13";

export default function ProvePage() {
  return <div className="w-full"><Suspense fallback={<><Top /><div className={under}><Skeleton className="h-72" /></div></>}><Body /></Suspense></div>;
}

type Row = { id: string; origin: string; title: string; field: string; described_only: boolean; state: string; result: Result | null; created_at: string; shares: number; views: number; company?: string | null };

async function Body() {
  const { supabase, user } = await getViewer();
  if (!user) redirect("/login?next=/work/receipts");
  const f = await dbFeatures();
  if (!f.torchInterviews || !f.torchFlow) notFound();
  await keepCards(); // cards from companies' invites to their address come in by themselves
  const [{ data }, { data: ms }] = await Promise.all([
    supabase.rpc("my_interviews"),
    supabase.from("milestones").select("id, title, community_name").eq("owner_id", user.id).eq("status", "verified").order("reviewed_at", { ascending: false }).limit(50),
  ]);
  const rows = (data ?? []) as Row[];
  return (
    <>
      <Top />
      <div className={cn(under, rows.length > 0 && "app-rail is-even")}>
        <StartForm milestones={(ms ?? []) as { id: string; title: string; community_name: string | null }[]} />
      {rows.length > 0 && (
        <section aria-labelledby="cards-h" className="lift overflow-hidden">
          <h2 id="cards-h" className="px-5 pt-5 pb-3 text-[1.2rem] font-[450] tracking-[-0.02em]">Your cards</h2>
          <ul className="border-t border-line">
            {rows.map((r) => (
              <li key={r.id} className="border-b border-line/70 last:border-b-0">
                <Link href={`/work/receipts/${r.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-5 py-4 transition hover:bg-hover">
                  <div className="w-full min-w-0">
                    <p className="line-clamp-2 font-medium">{r.title}</p>
                    <p className="truncate text-[13px] text-muted">{fieldLabel(r.field)}{r.origin === "club" ? " · From a club result" : r.company ? ` · Asked by ${r.company}` : ""}{r.described_only ? " · Described, not uploaded" : ""}</p>
                  </div>
                  {r.state === "reported" ? <CardChip result={r.result} /> : <span className="text-[13px] text-wait">Not finished</span>}
                  <span className="text-[13px] text-muted tabular-nums">{r.shares} shared · {r.views} {r.views === 1 ? "view" : "views"}</span>
                  <ArrowRight className="ml-auto size-4 text-faint" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      </div>
      <p className="mt-6 px-2 text-[13.5px] text-muted">Torch is AI. It never scores or rejects you, and it reads only what you share here.</p>
    </>
  );
}
