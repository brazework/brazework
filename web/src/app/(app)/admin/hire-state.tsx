"use client";
import { useState, useTransition } from "react";
import { setHireState } from "@/lib/matching-actions";

const SAY = { new: "To invoice", invoiced: "Invoiced", paid: "Paid", waived: "Waived" } as const;

/** Where the fee for a hire stands (supabase/hiring-loop.sql). Nothing is charged from here. */
export function HireState({ id, state }: { id: string; state: string }) {
  const [at, setAt] = useState(state), [msg, setMsg] = useState(""), [busy, go] = useTransition();
  return (
    <label className="text-sm"><span className="sr-only">The fee</span>
      <select value={at} disabled={busy} onChange={(e) => { const was = at, to = e.target.value; setAt(to); go(async () => { const r = await setHireState(id, to); if (!r.ok) { setAt(was); setMsg(r.message); } }); }} className="h-10 rounded-lg border border-line bg-surface px-3">
        {Object.entries(SAY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select>
      {msg && <span role="alert" className="ml-2 text-danger">{msg}</span>}
    </label>
  );
}
