"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { LEVEL, dollars, feeSays, type HireLevel, type HireTerms } from "@/lib/hire-terms";
import { setHireLevel } from "@/lib/matching-actions";

export type Hire = { id: string; person: string; uid: string; title: string; state: string; level: HireLevel | null; fee: number | null };

/** One hire, and which of the two agreed amounts it is. */
export function Hired({ h, terms }: { h: Hire; terms?: HireTerms }) {
  const [msg, setMsg] = useState(""), [busy, go] = useTransition(), choose = h.state === "new" && !!terms?.agreed_at;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl bg-surface px-5 py-4 shadow-[var(--card)]">
      <p className="min-w-0 flex-1 basis-56"><Link href={`/u/${h.uid}`} className="font-medium hover:underline">{h.person}</Link><span className="block text-sm text-muted">for {h.title}</span></p>
      {choose && <div role="group" aria-label={`What kind of hire was ${h.person}?`} className="flex flex-wrap gap-2">{(Object.keys(LEVEL) as HireLevel[]).map((l) => (
        <button key={l} type="button" aria-pressed={h.level === l} disabled={busy} onClick={() => go(async () => { const r = await setHireLevel(h.id, l); setMsg(r.message); })} className="min-h-11 rounded-full border border-line-strong px-4 text-sm transition hover:bg-hover aria-pressed:border-transparent aria-pressed:bg-text aria-pressed:text-bg">{LEVEL[l]}, {dollars(l === "first" ? terms!.fee_first : terms!.fee_experienced)}</button>))}</div>}
      <p role="status" className="text-sm text-text-2">{choose || h.state !== "new" ? feeSays(h) : "We'll be in touch about the fee"}</p>
      {msg && <p role="alert" className="basis-full text-sm text-danger">{msg}</p>}
    </li>
  );
}
