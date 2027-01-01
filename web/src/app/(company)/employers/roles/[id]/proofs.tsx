"use client";
import { ArrowUpRight, Check, Eye, Loader2, MessageSquare } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import { Seal } from "@/components/app/verified-seal";
import { Avatar, inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";
import { avatarSrc } from "@/lib/media";
import { answerProof, listRole, markSeen } from "@/lib/opportunity-actions";
import { signedOn } from "@/lib/signed-result";
import { submitWithoutReset } from "@/lib/submit";
import { KIND_LABEL, type ProofState, type RoleKind } from "@/lib/role-match";

// A role's other door (supabase/opportunities.sql): list it, and builders answer with signed work instead of
// a résumé. People are in the order they sent it. Nothing here scores or ranks them.
export type Listing = { listed: boolean; about: string; place: string; kind: RoleKind };
export type Sent = { id: string; uid: string; first_name: string; last_name: string; headline: string; avatar_path: string; note: string; state: ProofState; created_at: string; results: { id: string; title: string; project: string; achieved_on: string | null; signer: string; club: string }[] };
const btn = "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium transition disabled:opacity-50";

export function ListRole({ role, title, now }: { role: string; title: string; now: Listing }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(async (was: { ok: boolean; message: string }, form: FormData) => {
    const r = await listRole(was, form);
    // Closed once it's saved: closing it on submit took the form away before it could send.
    if (r.ok) setOpen(false);
    return r;
  }, { ok: false, message: "" });
  if (!open && !(state.message && !state.ok)) return (
    <section aria-label="Show this role to builders" className="lift mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4 sm:px-6">
      <div className="min-w-0 flex-1 basis-64">
        <h2 className="flex items-center gap-2 text-[1rem] font-medium">{now.listed ? <><Eye className="size-4 text-ok" aria-hidden="true" /> Builders can see this role</> : "Let builders come to you"}</h2>
        <p className="mt-0.5 text-sm text-muted">{now.listed ? "They answer with work someone has signed. It shows up below." : "List it, and people answer with work someone has signed, matched to what you need."}</p>
      </div>
      <button type="button" onClick={() => setOpen(true)} className={cn(btn, now.listed ? "border border-line hover:bg-hover" : "btn-ink")}>{now.listed ? "Edit listing" : "List this role"}</button>
    </section>
  );
  return (
    <form onSubmit={submitWithoutReset(action)} aria-label="List this role" className="lift mt-5 grid gap-4 px-5 py-5 sm:px-6">
      <input type="hidden" name="role" value={role} />
      <label className="flex flex-col gap-1.5 text-[max(12px,0.8125rem)] font-medium text-text-2">What they&apos;d work on<textarea name="about" defaultValue={now.about} rows={3} maxLength={1200} placeholder={`What a ${title} here would build in the first few months`} className={cn(inputCls, "h-auto resize-y py-2.5 leading-relaxed")} /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-[max(12px,0.8125rem)] font-medium text-text-2">Where<input name="place" defaultValue={now.place} maxLength={80} placeholder="Austin, or remote" className={inputCls} /></label>
        <label className="flex flex-col gap-1.5 text-[max(12px,0.8125rem)] font-medium text-text-2">Kind of work<select name="kind" defaultValue={now.kind} className={inputCls}>{Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button name="listed" value="on" disabled={pending} className={cn(btn, "btn-ink")}>{pending && <Loader2 className="size-4 animate-spin" />}{now.listed ? "Save" : "Show it to builders"}</button>
        {now.listed && <button name="listed" value="off" disabled={pending} className={cn(btn, "border border-line hover:bg-hover")}>Take it down</button>}
        <button type="button" onClick={() => setOpen(false)} className={cn(btn, "text-muted hover:bg-hover")}>Cancel</button>
      </div>
      {state.message && <p role={state.ok ? "status" : "alert"} className={cn("text-sm", state.ok ? "text-ok" : "text-danger")}>{state.message}</p>}
    </form>
  );
}

export function Proofs({ role, skills, rows }: { role: string; skills: string[]; rows: Sent[] }) {
  // Reading them is what "seen" means: the person is told their proof was read.
  const fresh = rows.filter((r) => r.state === "sent").map((r) => r.id).join(",");
  useEffect(() => { if (fresh) void markSeen(fresh.split(",")); }, [fresh]);
  if (!rows.length) return <p className="lift mt-3 px-5 py-5 text-sm text-muted sm:px-6">Nobody has sent work for this one yet.</p>;
  return <ul className="mt-3 flex flex-col gap-4">{rows.map((r) => <Person key={r.id} r={r} role={role} skills={skills} />)}</ul>;
}

function Person({ r, role, skills }: { r: Sent; role: string; skills: string[] }) {
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const name = `${r.first_name} ${r.last_name}`.trim();
  const answer = (s: "talking" | "closed") => start(async () => { const x = await answerProof(r.id, role, r.uid, s); if (x) setMsg(x.message); });
  return (
    <li data-proof-from={r.first_name} className={cn("lift px-5 py-5 sm:px-6", r.state === "closed" && "opacity-65")}>
      <div className="flex items-start gap-3.5">
        <Avatar first={r.first_name} last={r.last_name} size={46} src={avatarSrc(r)} />
        <div className="min-w-0 flex-1">
          <h3 className="text-[1.125rem] font-medium tracking-[-0.015em]">{name}</h3>
          {r.headline && <p className="text-sm text-muted">{r.headline}</p>}
        </div>
        {r.state === "talking" && <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ok"><Check className="size-4" /> Talking</span>}
      </div>
      {r.note && <p className="mt-4 max-w-[68ch] text-[0.9688rem] leading-relaxed">{r.note}</p>}
      <ul aria-label={`Signed work from ${name}`} className="mt-4 flex flex-col divide-y divide-line border-y border-line">
        {r.results.map((m) => (
          <li key={m.id}>
            <Link href={`/v/${encodeURIComponent(m.id)}`} prefetch={false} className="group flex items-start gap-3 py-3">
              <Seal size={20} className="mt-0.5 shrink-0" />
              <span className="min-w-0 flex-1"><span className="block text-[0.9375rem] leading-snug font-medium underline-offset-4 group-hover:underline">{m.title}</span><span className="mt-0.5 block text-[max(12px,0.8438rem)] text-muted">Signed by {m.signer || m.club}{m.achieved_on ? `, ${signedOn(m.achieved_on)}` : ""}</span></span>
              <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-faint" aria-hidden="true" />
            </Link>
          </li>
        ))}
        {!r.results.length && <li className="py-3 text-sm text-muted">What they sent isn&apos;t signed and public any more.</li>}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {r.state !== "talking" && <button type="button" disabled={pending} onClick={() => answer("talking")} className={cn(btn, "btn-ink")}>{pending ? <Loader2 className="size-4 animate-spin" /> : <MessageSquare className="size-4" />} Talk to {r.first_name}</button>}
        <Link href={`/u/${r.uid}?ask=${encodeURIComponent(`Have they done any ${skills[0] ?? "work like this"}?`)}#brain`} className={cn(btn, "border border-line hover:bg-hover")}>Ask {r.first_name}&apos;s record</Link>
        {r.state !== "closed" && r.state !== "talking" && <button type="button" disabled={pending} onClick={() => answer("closed")} className={cn(btn, "text-muted hover:bg-hover")}>Not this time</button>}
      </div>
      {msg && <p role="status" className="mt-2 text-sm text-muted">{msg}</p>}
    </li>
  );
}
