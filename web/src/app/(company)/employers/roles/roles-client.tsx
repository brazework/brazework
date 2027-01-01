"use client";
import { Check, Loader2, Plus, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { askConfirm } from "@/components/app/confirm-dialog";
import { Button, inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";
import { submitWithoutReset } from "@/lib/submit";
import { FieldOptions } from "@/components/torch/field-options";
import { LocalTime } from "@/components/torch/local-time";
import { closeRole, createRole, inviteFromDesk, recordOutcome, sendInvite, setInterviewTime, withdrawInvite, type FormState } from "./actions";

const init: FormState = { ok: false, message: "" };
const label = "flex min-w-0 flex-col gap-1.5 text-[max(12px,0.8125rem)] font-medium text-text-2";

function Note({ s }: { s: FormState }) {
  if (!s.message) return null;
  return <p role={s.ok ? "status" : "alert"} className={cn("mt-2.5 flex items-center gap-2 text-sm", s.ok ? "text-ok" : "text-danger")}>{s.ok && <Check className="size-4" aria-hidden="true" />}{s.message}</p>;
}

export function CreateRoleForm({ orgId }: { orgId: string }) {
  const [state, action, pending] = useActionState(createRole, init);
  const router = useRouter();
  useEffect(() => { if (state.ok && state.id) router.push(`/employers/roles/${state.id}`); }, [state, router]);
  return (
    <div>
      <form onSubmit={submitWithoutReset(action)} aria-label="Create a role" className="grid gap-3">
        <input type="hidden" name="org" value={orgId} />
        <label className={label}>Role<input name="title" required minLength={2} maxLength={120} placeholder="Mechanical Design Engineer" className={inputCls} /></label>
        <label className={label}>Field
          <select name="field" required defaultValue="" className={inputCls}><FieldOptions /></select>
        </label>
        <label className={label}>Skills that matter <span className="font-normal text-faint">(1 to 4, commas between)</span><input name="skills" required placeholder="FEA, design for manufacture" className={inputCls} /></label>
        <Button type="submit" disabled={pending} className="shrink-0 sm:h-10">{pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Create role</Button>
      </form>
      <Note s={state} />
    </div>
  );
}

type RoleOption = { id: string; title: string };

/** The desk's one form: who you're interviewing, for what, and when. With no roles yet, or "A new role",
 *  it asks for the role's name, field and skills too, and makes both together. */
export function DeskInvite({ orgId, roles }: { orgId: string; roles: RoleOption[] }) {
  const [state, action, pending] = useActionState(inviteFromDesk, init);
  const [role, setRole] = useState(roles[0]?.id ?? "");
  const [when, setWhen] = useState("");
  const [seen, setSeen] = useState(state);
  const form = useRef<HTMLFormElement>(null);
  if (seen !== state) { setSeen(state); if (state.id) setRole(state.id); if (state.ok) setWhen(""); }
  useEffect(() => { if (state.ok) { const f = form.current?.elements.namedItem("email"); if (f instanceof HTMLInputElement) f.value = ""; } }, [state]);
  // A role made a moment ago is picked before the page's own list has it.
  const known = !role || roles.some((r) => r.id === role);
  return (
    <form ref={form} onSubmit={submitWithoutReset(action)} aria-label="Invite a candidate" className="desk-form">
      <input type="hidden" name="org" value={orgId} />
      <div className="grid gap-3 md:grid-cols-[1.3fr_1.15fr_1fr]">
        <label className={label}>Candidate&apos;s email<input name="email" type="email" required maxLength={254} autoComplete="off" placeholder="name@example.com" className={inputCls} /></label>
        <label className={label}>Role
          <select name="role" value={role} onChange={(e) => setRole(e.target.value)} className={inputCls}>
            {!known && <option value={role}>The role you just added</option>}
            {roles.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
            <option value="">A new role</option>
          </select>
        </label>
        <label className={label}><span>Your interview <span className="font-normal text-faint">(optional)</span></span><WhenInput value={when} onChange={setWhen} /></label>
      </div>
      {!role && (
        <div className="mt-3 grid gap-3 md:grid-cols-[1.3fr_1.15fr_1fr]">
          <label className={label}>Job title<input name="title" required minLength={2} maxLength={120} placeholder="Mechanical design engineer" className={inputCls} /></label>
          <label className={label}>Field<select name="field" required defaultValue="" className={inputCls}><FieldOptions /></select></label>
          <label className={label}><span>Skills to ask about <span className="font-normal text-faint">(up to 4)</span></span><input name="skills" required placeholder="FEA, tolerance" className={inputCls} /></label>
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" disabled={pending} className="shrink-0">{pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} {pending ? "Sending…" : "Send the link"}</Button>
        {state.message && !pending ? <p role={state.ok ? "status" : "alert"} className={cn("flex items-center gap-2 text-sm", state.ok ? "text-ok" : "text-danger")}>{state.ok && <Check className="size-4" aria-hidden="true" />}{state.message}</p>
          : <p className="text-[max(12px,0.8438rem)] text-muted">We email them a private link. About ten minutes, no account needed.</p>}
      </div>
    </form>
  );
}

/** A day and time as this browser means it, sent as an exact moment. */
function WhenInput({ value, onChange, className }: { value: string; onChange: (v: string) => void; className?: string }) {
  const t = value ? new Date(value) : null;
  return <>
    <input type="datetime-local" value={value} onChange={(e) => onChange(e.target.value)} className={cn(inputCls, className)} />
    <input type="hidden" name="at" value={t && !Number.isNaN(t.getTime()) ? t.toISOString() : ""} />
  </>;
}

export function InviteForm({ roleId, times }: { roleId: string; times: boolean }) {
  const [when, setWhen] = useState("");
  const [state, action, pending] = useActionState(sendInvite, init);
  const form = useRef<HTMLFormElement>(null);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- cleared once the invite is out
  useEffect(() => { if (state.ok) { form.current?.reset(); setWhen(""); } }, [state]);
  return (
    <div>
      <form ref={form} onSubmit={submitWithoutReset(action)} aria-label="Invite a candidate" className="lift flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:p-5">
        <input type="hidden" name="role" value={roleId} />
        <label className={cn(label, "flex-1")}>Candidate&apos;s email<input name="email" type="email" required maxLength={254} autoComplete="off" placeholder="name@example.com" className={inputCls} /></label>
        {times && <label className={cn(label, "sm:w-60")}>Your interview (optional)<WhenInput value={when} onChange={setWhen} /></label>}
        <Button type="submit" disabled={pending} className="shrink-0 sm:h-10">{pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Send link</Button>
      </form>
      <Note s={state} />
    </div>
  );
}

function useAct() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<FormState>(init);
  const act = (fn: () => Promise<FormState>) => start(async () => setMsg(await fn()));
  return { pending, msg, act };
}

export function WithdrawInvite({ id, roleId, email }: { id: string; roleId: string; email: string }) {
  const { pending, msg, act } = useAct();
  const go = async () => {
    if (!(await askConfirm({ title: `Withdraw the interview sent to ${email}?`, body: "Their link stops working. You can invite them again later.", confirmLabel: "Withdraw", danger: true }))) return;
    act(() => withdrawInvite(id, roleId));
  };
  return <>
    <button type="button" onClick={go} disabled={pending} aria-label={`Withdraw the interview sent to ${email}`} className="text-xs text-muted underline-offset-2 hover:text-text hover:underline disabled:opacity-50">{pending ? "Withdrawing…" : "Withdraw"}</button>
    {!msg.ok && msg.message && <span role="alert" className="ml-2 text-xs text-danger">{msg.message}</span>}
  </>;
}

export function CloseRoleButton({ id }: { id: string }) {
  const { pending, msg, act } = useAct();
  const go = async () => {
    if (!(await askConfirm({ title: "Close this role?", body: "Open invites keep working; you can't send new ones.", confirmLabel: "Close role" }))) return;
    act(() => closeRole(id));
  };
  return <><Button variant="outline" onClick={go} disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : null} Close role</Button>{!msg.ok && msg.message && <span role="alert" className="text-xs text-danger">{msg.message}</span>}</>;
}

/** The time on a brief, and changing it. Sits on the stage. */
export function InterviewTime({ id, at }: { id: string; at: string | null }) {
  const { pending, msg, act } = useAct();
  const [open, setOpen] = useState(false);
  const [when, setWhen] = useState("");
  if (!open) return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      {at && <LocalTime at={at} />}
      <button type="button" onClick={() => setOpen(true)} className="underline decoration-current/40 underline-offset-4 hover:text-white">{at ? "Change" : "Set the interview time"}</button>
      {msg.message && !msg.ok && <span role="alert" className="text-[#ffb4a2]">{msg.message}</span>}
    </span>
  );
  return (
    <form className="inline-flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); const at2 = String(new FormData(e.currentTarget).get("at") ?? ""); act(async () => { const r = await setInterviewTime(id, at2); if (r.ok) setOpen(false); return r; }); }}>
      <label><span className="sr-only">When your interview is</span><WhenInput value={when} onChange={setWhen} className="h-9! w-56! text-text" /></label>
      <button type="submit" disabled={pending} className="font-medium underline underline-offset-4">{pending ? "Saving…" : when ? "Save" : "Clear"}</button>
      <button type="button" onClick={() => setOpen(false)}>Cancel</button>
      {msg.message && !msg.ok && <span role="alert" className="text-[#ffb4a2]">{msg.message}</span>}
    </form>
  );
}

const OUTCOMES = [["interviewed", "Interviewed them"], ["hired", "Hired"], ["not_a_fit", "Not a fit"]] as const;
export function OutcomeButtons({ id, current }: { id: string; current: string | null }) {
  const { pending, msg, act } = useAct();
  const [picked, setPicked] = useState(current);
  return (
    <div className="flex flex-col gap-2 print:hidden">
      <p className="text-sm font-semibold">What happened next?</p>
      <p className="text-[max(12px,0.8125rem)] text-muted">Your team&apos;s decision, and only your team sees it.</p>
      <div className="flex flex-wrap gap-2">
        {OUTCOMES.map(([k, l]) => (
          <button key={k} type="button" disabled={pending} aria-pressed={picked === k} onClick={() => { setPicked(k); act(() => recordOutcome(id, k)); }}
            className={cn("rounded-full border px-3 py-1.5 text-sm transition", picked === k ? "border-accent bg-accent/10 font-medium" : "border-line hover:border-line-strong")}>{l}</button>
        ))}
      </div>
      {msg.message && <p role={msg.ok ? "status" : "alert"} className={cn("text-xs", msg.ok ? "text-ok" : "text-danger")}>{msg.message}</p>}
    </div>
  );
}
