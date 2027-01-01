"use client";
import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { setHireFees, setHireState } from "@/lib/matching-actions";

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

/** The two amounts a company is asked to agree to. Companies that already agreed keep theirs. */
export function HireFees({ first, experienced, agreed }: { first: number; experienced: number; agreed: number }) {
  const [a, setA] = useState(String(first)), [b, setB] = useState(String(experienced)), [msg, setMsg] = useState(""), [busy, go] = useTransition();
  const box = "mt-1 block h-10 w-32 rounded-lg border border-line bg-surface px-3";
  return (
    <form className="mt-3 flex flex-wrap items-end gap-3 text-sm" onSubmit={(e) => { e.preventDefault(); go(async () => { const r = await setHireFees(Number(a), Number(b)); setMsg(r.ok ? "Saved. New companies agree to these." : r.message); }); }}>
      <label>Internship or first job, $<input inputMode="numeric" value={a} onChange={(e) => setA(e.target.value)} className={box} /></label>
      <label>More experience, $<input inputMode="numeric" value={b} onChange={(e) => setB(e.target.value)} className={box} /></label>
      <button type="submit" disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-4 transition hover:bg-hover">{busy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}Save the fees</button>
      <p role="status" className="basis-full text-muted">{msg || `${agreed} ${agreed === 1 ? "company has" : "companies have"} agreed a fee. Changing these doesn't change theirs.`}</p>
    </form>
  );
}
