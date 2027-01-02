"use client";
import { ArrowUpRight, Check, Loader2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { managePlan } from "@/lib/money";

// Your plan: what you have in a sentence, and one button. The card, receipts and canceling are on Stripe's own page.
export function PlanSettings({ line, alert, plus, canManage, onSale }: { line: string; alert: boolean; plus: boolean; canManage: boolean; onSale: boolean }) {
  const [msg, setMsg] = useState(""), [pending, start] = useTransition();
  return (
    <div>
      <p role={alert ? "alert" : undefined} className={alert ? "font-medium text-wait" : "text-text-2"}>{line}</p>
      {!plus && <ul className="mt-4 grid gap-2 text-[0.9375rem] text-text-2">{["Signing and being signed", "Being found, and answering a company", "Your public page and every card you send"].map((x) => <li key={x} className="flex items-center gap-2"><Check className="size-4 shrink-0 text-ok" aria-hidden="true" />{x}: always free</li>)}</ul>}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {canManage && <button type="button" disabled={pending} onClick={() => start(async () => { const r = await managePlan(); setMsg(r?.ok === false ? r.message : ""); })} className="btn-ink inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-[0.9375rem] font-medium">{pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ArrowUpRight className="size-4" aria-hidden="true" />}{alert ? "Update your card" : plus ? "Card, receipts or cancel" : "See your receipts"}</button>}
        {!plus && <Link href="/plus" className="inline-flex min-h-11 items-center rounded-full border border-line-strong px-5 text-[0.9375rem] font-medium transition hover:bg-hover">{onSale ? "See Plus" : "See what Plus will add"}</Link>}
      </div>
      {plus && <p className="mt-3 text-sm text-muted">Introductions to companies are off while you have Plus, and open again when it ends.</p>}
      {canManage && <p className="mt-3 text-sm text-muted">This opens Stripe, which takes our payments. We never see your card.</p>}
      {msg && <p role="alert" className="mt-3 text-sm text-danger">{msg}</p>}
    </div>
  );
}
