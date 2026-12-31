import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { PageHeader, Panel, Skeleton } from "@/components/app/page-ui";
import { Interview } from "@/components/torch/interview";
import { Button } from "@/components/ui";
import { GoalStep } from "@/components/torch/goal-step";
import { ReceiptCard } from "@/components/torch/views";
import { createAdminClient } from "@/lib/supabase/admin";
import { getViewer } from "@/lib/supabase/server";
import { torchOpen, type ProofChoices } from "@/lib/torch/actions";
import { goalAfter } from "@/lib/torch/goal-load";
import { inYourWords } from "@/lib/torch/member";
import { cardState, type Receipt, type Result } from "@/lib/torch/rules";
import { AppealButton, DeleteInterview, LeaveCard, LogIt, ProofAnswers, RevokeShare, ShareForm } from "../receipts-client";

// One of your own Torch interviews (Linear BRA-163): finish it, then share the receipt, see who opened
// it, turn links off, ask a person to look again, or delete everything.
export const metadata: Metadata = { title: "Your card", robots: { index: false, follow: false } };

export const maxDuration = 180; // making the card is up to two calls to Claude, each tried twice

export default function Page({ params, searchParams }: PageProps<"/work/receipts/[id]">) {
  return <Suspense fallback={<Skeleton className="h-96 max-w-3xl" />}><Body params={params} searchParams={searchParams} /></Suspense>;
}

type Share = { id: string; company_email: string; created_at: string; first_viewed_at: string | null; view_count: number; revoked_at: string | null };
type Mine = { id: string; origin: string; title: string; state: string; result: Result | null; receipt: Partial<Receipt> | null; shares: Share[]; company?: string | null; appealed?: boolean };
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });

async function Body({ params, searchParams }: Pick<PageProps<"/work/receipts/[id]">, "params" | "searchParams">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { supabase, user } = await getViewer();
  if (!user) redirect(`/login?next=/work/receipts/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data, error } = await supabase.rpc("my_interview", { p_id: id });
  if (error || !data) notFound();
  const m = data as Mine;
  const invited = m.origin === "invited"; // a card they kept from a company's invite (supabase/torch-keep.sql)
  if (invited && !m.receipt) notFound();
  if (m.state !== "reported" || !m.receipt) {
    const v = await torchOpen({ id });
    if (!v) notFound();
    return <><Link href="/feed" className="mb-4 inline-flex min-h-11 items-center gap-2 text-[max(13px,0.9062rem)] text-muted transition hover:text-text"><ArrowLeft className="size-4" aria-hidden="true" /> Home. Everything you write is saved.</Link><Interview who={{ id }} initial={v} /></>;
  }
  const card = cardState(m.result);
  // my_interview() said it's theirs. What was and wasn't clear, by name, isn't in it, so the server looks that up.
  const { data: row } = card === "ready" ? await (createAdminClient()?.from("interviews").select("state, result, report, candidate_id, token_hash").eq("id", id).maybeSingle() ?? { data: null }) : { data: null };
  const goal = row ? await goalAfter(row) : null;
  // Before supabase/proof-page.sql has run this errors, and there's nothing to choose.
  const { data: proof } = card === "ready" && !invited ? await supabase.rpc("proof_choices", { p_id: id }) : { data: null };
  const live = m.shares.filter((s) => !s.revoked_at);
  return (
    <div className="max-w-3xl">
      <PageHeader title={card === "none" ? "No card this time" : sp.kept === "1" ? "It's yours to keep." : "Your card"} back={{ href: "/work/receipts", label: "Cards" }} />
      {invited && card !== "none" && <p className="mt-1.5 text-[0.9375rem] text-muted">{sp.kept === "1" ? "Send it to the next company, or add the work to your record." : `You explained this for ${m.company ?? "a company"}.`}</p>}
      {card === "none" ? (
        <Panel className="mt-5 p-5">
          <h2 className="font-semibold break-words">{m.title}</h2>
          <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-text-2">Torch couldn&apos;t get a clear enough answer to put on a card. That&apos;s about one conversation, not about you.</p>
          <Button href="/work/receipts" className="mt-4">Try other work</Button>
        </Panel>
      ) : <div className="mt-5"><ReceiptCard receipt={m.receipt} result={m.result} /></div>}
      {goal && <GoalStep key={`${goal.now?.kind}${goal.now?.target}`} who={{ id }} view={goal} result={m.result} company={m.company ?? null} title={m.title} card />}
      {proof && <ProofAnswers id={m.id} choices={proof as ProofChoices} />}
      {card === "ready" && <Panel id="share" className="mt-6 scroll-mt-6 p-5">
        <h2 className="font-semibold">Send your card</h2>
        <p className="mt-1 text-sm text-muted">They get a private link to this card. Only the card: never your files or your answers.</p>
        <div className="mt-4"><ShareForm id={m.id} /></div>
        {m.shares.length > 0 && (
          <ul aria-label="Shared with" className="mt-5 divide-y divide-line/70 text-sm">
            {m.shares.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                <span className="min-w-0 flex-1 truncate font-medium">{s.company_email}</span>
                <span className="text-[max(12px,0.8125rem)] text-muted">Shared {day(s.created_at)}</span>
                <span className="text-[max(12px,0.8125rem)] text-muted tabular-nums">{s.view_count ? `Opened ${s.view_count}×` : "Not opened yet"}</span>
                {s.revoked_at ? <span className="text-xs text-faint">Turned off</span> : <RevokeShare shareId={s.id} email={s.company_email} />}
              </li>
            ))}
          </ul>
        )}
        {live.length === 0 && m.shares.length > 0 && <p className="mt-2 text-xs text-faint">No links are on right now.</p>}
      </Panel>}
      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        {invited
          ? <>{card === "none" ? <span /> : <LogIt text={[m.receipt.headline, inYourWords(m.receipt.confirmed?.[0])].filter(Boolean).join(". ")} />}<LeaveCard id={m.id} company={m.company ?? "The company"} /></>
          : <>{m.result === "not_judged" ? <span /> : <AppealButton id={m.id} />}<DeleteInterview id={m.id} /></>}
      </div>
    </div>
  );
}
