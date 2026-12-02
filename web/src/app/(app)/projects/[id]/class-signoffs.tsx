"use client";
import { BadgeCheck, ChevronDown, GraduationCap, Loader2, PenLine } from "lucide-react";
import { useState, useTransition } from "react";
import { requestClassPlan, requestClassResults } from "@/lib/class-signoffs";

// A class project signed by its professor at the start and the end (supabase/class-signoffs.sql, Linear
// BRA-9). The plan (what the team will build) and the result each show who signed and when. The team
// asks from here: the email goes to the professor's address, which only the server knows, and they sign
// only what the page shows them.

export type ClassSignoffData = {
  class: { id: string; name: string; course: string; term: string };
  professor: string;
  team: boolean;
  faculty: boolean;
  plan: null | { state: "asked" | "signed" | "declined" | "expired" | "withdrawn"; asked_at: string; expires_at: string; title: string; plan: string; signer: string; signer_title: string; signed_at: string | null; note: string };
  result: { signed: number; waiting: number; signer: string | null; signed_at: string | null; items: { title: string; private: boolean; signed_at: string }[]; asked: string[] };
};

const day = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "");
const btn = "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-sm font-medium text-on-accent transition hover:opacity-90 disabled:opacity-40";
const quiet = "inline-flex h-9 items-center rounded-lg px-3 text-sm text-muted hover:text-text";

export function ClassSignoffs({ projectId, data, summary, results }: { projectId: string; data: ClassSignoffData; summary: string; results: { id: string; title: string }[] }) {
  const prof = data.professor || "your professor";
  const first = prof.split(" ")[0] || prof;
  const plan = data.plan;
  const r = data.result;
  const open = results.filter((x) => !r.asked.includes(x.id));
  return (
    <section id="class-signoffs" aria-labelledby="class-signoffs-h" className="scroll-mt-24 rounded-2xl border border-line bg-surface p-5">
      <h2 id="class-signoffs-h" className="flex items-center gap-2 text-[15px] font-semibold tracking-tight"><GraduationCap className="size-4 text-muted" aria-hidden="true" /> Signed at the start and the end</h2>
      <p className="mt-1 text-sm text-muted">{data.class.course || data.class.name}{data.class.term ? `, ${data.class.term}` : ""}: {prof} signs the team&apos;s plan at the start and the result at the end. Together they help as evidence for ABET.</p>
      <ol className="mt-4 flex flex-col gap-3">
        <li aria-label="At the start: the plan" className="rounded-xl border border-line bg-surface-2/40 p-4">
          <p className="text-xs font-medium tracking-wide text-faint uppercase">At the start · the plan</p>
          {plan?.state === "signed" ? (
            <>
              <p className="mt-1.5 flex items-start gap-2 text-sm"><BadgeCheck className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden="true" /><span>Plan signed by <b className="font-semibold">{plan.signer}</b>{plan.signer_title ? `, ${plan.signer_title}` : ""} · <time dateTime={plan.signed_at ?? undefined}>{day(plan.signed_at)}</time></span></p>
              <details className="group mt-2 text-sm">
                <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-muted hover:text-text [&::-webkit-details-marker]:hidden">The plan as signed <ChevronDown className="size-3.5 transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
                <p className="mt-2 whitespace-pre-line break-words text-text-2">{plan.plan}</p>
                {plan.note && <p className="mt-2 text-muted">{first}&apos;s note: {plan.note}</p>}
              </details>
            </>
          ) : plan?.state === "asked" ? (
            <p className="mt-1.5 text-sm text-text-2">Waiting for {prof} to sign the plan, asked {day(plan.asked_at)}.</p>
          ) : (
            <p className="mt-1.5 text-sm text-text-2">{plan?.state === "declined" ? `${prof} didn't sign the plan.${plan.note ? ` Their note: ${plan.note}` : ""}` : plan?.state === "expired" ? `${prof} didn't answer in 14 days.` : "Not signed yet."}</p>
          )}
          {/* Always mounted for the team, so "Asked" stays on screen after the page refreshes with the ask. */}
          {data.team && <PlanAsk projectId={projectId} first={first} summary={plan?.plan || summary} again={!!plan} can={plan?.state !== "signed" && plan?.state !== "asked"} />}
        </li>
        <li aria-label="At the end: the result" className="rounded-xl border border-line bg-surface-2/40 p-4">
          <p className="text-xs font-medium tracking-wide text-faint uppercase">At the end · the result</p>
          {r.signed > 0 ? (
            <>
              <p className="mt-1.5 flex items-start gap-2 text-sm"><BadgeCheck className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden="true" /><span>{r.signed === 1 ? "Result" : `${r.signed} results`} signed by <b className="font-semibold">{r.signer}</b> · <time dateTime={r.signed_at ?? undefined}>{day(r.signed_at)}</time></span></p>
              <ul className="mt-2 space-y-1 text-sm text-text-2">
                {r.items.map((i, n) => <li key={n} className="flex justify-between gap-3"><span className={i.title === "Private milestone" ? "min-w-0 truncate italic text-muted" : "min-w-0 truncate"}>{i.title}</span><time className="shrink-0 text-xs text-faint" dateTime={i.signed_at}>{day(i.signed_at)}</time></li>)}
              </ul>
            </>
          ) : (
            <p className="mt-1.5 text-sm text-text-2">{r.waiting ? `Waiting for ${prof} to sign ${r.waiting === 1 ? "a result" : `${r.waiting} results`}.` : plan?.state === "signed" ? "When the work is done, ask them to sign the result." : "Not signed yet."}</p>
          )}
          {r.signed > 0 && r.waiting > 0 && <p className="mt-2 text-sm text-muted">{r.waiting} more waiting for {first}.</p>}
          {data.team && <ResultAsk projectId={projectId} first={first} results={open} />}
        </li>
      </ol>
    </section>
  );
}

function PlanAsk({ projectId, first, summary, again, can }: { projectId: string; first: string; summary: string; again: boolean; can: boolean }) {
  const [open, setOpen] = useState(false);
  const [plan, setPlan] = useState(summary);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const send = () => start(async () => { const r = await requestClassPlan(projectId, plan); setMsg({ ok: r.ok, text: r.message }); if (r.ok) setOpen(false); });
  if (msg?.ok) return <p role="status" className="mt-2 text-sm text-text-2">{msg.text}</p>;
  if (!can) return null;
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={`${btn} mt-3`}><PenLine className="size-4" aria-hidden="true" /> {again ? `Ask ${first} again` : `Ask ${first} to sign the plan`}</button>;
  const n = plan.trim().length;
  return (
    <div className="mt-3 space-y-2">
      <label className="block text-xs font-medium text-muted">What your team will build
        <textarea value={plan} onChange={(e) => setPlan(e.target.value)} rows={5} maxLength={2000} placeholder="What you'll build, how you'll know it works, and what you'll show at the end." className="mt-1 block w-full rounded-lg border border-line bg-surface px-3 py-2 text-[15px] text-text outline-none focus:border-line-strong" />
      </label>
      <p className="text-xs text-muted">{first} gets one email and signs this text as it reads now. {n < 40 ? `A few sentences, at least 40 characters (${n} so far).` : `${n} of 2,000 characters.`}</p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={pending || n < 40} onClick={send} className={btn}>{pending && <Loader2 className="size-4 animate-spin" />} Send the plan to {first}</button>
        <button type="button" onClick={() => setOpen(false)} className={quiet}>Not now</button>
      </div>
      {msg && !msg.ok && <p role="alert" className="text-sm text-danger">{msg.text}</p>}
    </div>
  );
}

function ResultAsk({ projectId, first, results }: { projectId: string; first: string; results: { id: string; title: string }[] }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set(results.slice(0, 5).map((r) => r.id)));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const toggle = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else if (n.size < 5) n.add(id); return n; });
  const send = () => start(async () => { const r = await requestClassResults(projectId, [...picked]); setMsg({ ok: r.ok, text: r.message }); if (r.ok) setOpen(false); });
  if (msg?.ok) return <p role="status" className="mt-2 text-sm text-text-2">{msg.text}</p>;
  if (!results.length) return null;
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={`${btn} mt-3`}><PenLine className="size-4" aria-hidden="true" /> Ask {first} to sign the result</button>;
  return (
    <div className="mt-3 space-y-3">
      <fieldset>
        <legend className="text-xs font-medium text-muted">Your results to sign (up to 5)</legend>
        <ul className="mt-1.5 space-y-1.5">
          {results.map((r) => (
            <li key={r.id}><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={picked.has(r.id)} onChange={() => toggle(r.id)} className="mt-0.5 size-4 accent-[var(--text)]" /><span className="min-w-0 break-words">{r.title}</span></label></li>
          ))}
        </ul>
      </fieldset>
      <p className="text-xs text-muted">One email to {first}. They see each result with its evidence and sign the ones they saw.</p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={pending || picked.size < 1} onClick={send} className={btn}>{pending && <Loader2 className="size-4 animate-spin" />} Send {picked.size === 1 ? "1 result" : `${picked.size} results`} to {first}</button>
        <button type="button" onClick={() => setOpen(false)} className={quiet}>Not now</button>
      </div>
      {msg && !msg.ok && <p role="alert" className="text-sm text-danger">{msg.text}</p>}
    </div>
  );
}
