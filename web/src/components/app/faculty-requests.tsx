"use client";
import { Check, GraduationCap, Loader2, X } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { Button, Field, inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";
import { decideFacultyRequest, requestFaculty, startDepartmentPilot, withdrawFacultyRequest } from "@/lib/faculty-requests";
import type { PortalState } from "@/lib/school-portal";
import { submitWithoutReset } from "@/lib/submit";

// Faculty requests (supabase/faculty-requests.sql, Linear BRA-120): a professor asks from Your school;
// the department's admins, the campus or Brazework decide; Brazework starts a pilot at one department.
const idle: PortalState = { ok: false, message: "" };

function Status({ state }: { state: PortalState }) {
  if (!state.message) return <p role="status" className="min-h-5 text-sm" />;
  return <p role="status" className={cn("flex min-h-5 items-start gap-1.5 text-sm", state.ok ? "text-ok" : "text-danger")}>{state.ok && <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}{state.message}</p>;
}

export type MyFacultyRequest = { id: number; status: "open" | "approved" | "declined"; title: string; unit: string | null; note: string; created_at: string };
export type Department = { id: string; name: string; college: string };

// The card a member at a school sees until they're on its faculty list: ask, or where their ask stands.
export function FacultyRequestCard({ school, domain, departments, mine }: { school: string; domain: string; departments: Department[]; mine: MyFacultyRequest | null }) {
  const [state, action, pending] = useActionState(requestFaculty, idle);
  const [open, setOpen] = useState(false);
  const [withdrawing, startWithdraw] = useTransition();
  if (mine?.status === "open")
    return (
      <section id="teach" aria-label="Your faculty request" className="glass-card flex flex-wrap items-start gap-3 rounded-xl p-5">
        <GraduationCap className="mt-0.5 size-5 text-text-2" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-medium">You asked to be on {school}&apos;s faculty list</p>
          <p className="mt-0.5 text-sm text-muted">As {mine.title}{mine.unit ? `, ${mine.unit}` : ""}. {mine.unit ? "The department's admins" : "Brazework, until your school joins,"} will check your page on the school&apos;s site. You can start a class as soon as it&apos;s approved.</p>
        </div>
        <button type="button" disabled={withdrawing} onClick={() => startWithdraw(async () => { await withdrawFacultyRequest(mine.id); })} className="text-sm text-muted hover:text-danger">{withdrawing ? "Withdrawing…" : "Withdraw"}</button>
      </section>
    );
  if (!open)
    return (
      <section id="teach" aria-label="Teach here" className="glass-card flex flex-wrap items-center gap-3 rounded-xl p-5">
        <GraduationCap className="size-5 text-text-2" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-medium">Teach at {school}?</p>
          <p className="mt-0.5 text-sm text-muted">
            {mine?.status === "declined" ? <>Your last request wasn&apos;t approved{mine.note ? `: ${mine.note}` : "."} You can ask again with a page that lists you.</> : "Ask to be on its faculty list. Then you can start a class, add its roster and sign what your students build."}
          </p>
        </div>
        <Button type="button" onClick={() => setOpen(true)}>Ask to be faculty</Button>
      </section>
    );
  return (
    <form id="teach" onSubmit={submitWithoutReset(action)} aria-label="Ask to be faculty" className="glass-card flex flex-col gap-4 rounded-xl p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">Ask to be on {school}&apos;s faculty list</h3>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="grid size-8 place-items-center rounded-md text-muted hover:bg-hover hover:text-text"><X className="size-4" /></button>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Your title"><input name="title" required minLength={2} maxLength={80} placeholder="Associate Professor of Mechanical Engineering" autoComplete="organization-title" className={inputCls} /></Field>
        <Field label="Department">
          <select name="unit" defaultValue="" className={inputCls}>
            <option value="">{departments.length ? "Not listed / the whole school" : "The whole school"}</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.college}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Your page on the school's site">
        <input name="evidence" type="url" required maxLength={300} pattern="https://.+" placeholder={`https://www.${domain}/faculty/your-name`} className={inputCls} />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} {pending ? "Sending…" : "Send request"}</Button>
      </div>
      <Status state={state} />
      <p className="text-xs text-faint">A faculty directory or department page that lists you. Your department&apos;s admins decide, or Brazework until your school joins.</p>
    </form>
  );
}

export type FacultyAsk = { id: number; domain: string; name: string; email: string; title: string; evidence_url: string; created_at: string; unit: string | null };

// Approve or decline one request (on /school for the school's admins, on /admin for Brazework).
export function FacultyDecision({ id }: { id: number }) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  const [declining, setDeclining] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState("");
  const decide = (approve: boolean) => start(async () => { setError(""); const r = await decideFacultyRequest(id, approve, approve ? "" : note); if (r.ok) setDone(r.message); else setError(r.message); });
  if (done) return <span role="status" className="text-sm text-muted">{done}</span>;
  return (
    <div className="flex flex-col items-end gap-2">
      {declining ? (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <label className="sr-only" htmlFor={`fr-${id}`}>Note for them</label>
          <input id={`fr-${id}`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Why (optional, they see this)" className="h-9 w-64 rounded-lg border border-line bg-surface px-3 text-sm outline-none focus:border-text" />
          <button type="button" disabled={pending} onClick={() => decide(false)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium text-danger transition hover:bg-hover">{pending ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />} Decline</button>
          <button type="button" onClick={() => setDeclining(false)} className="h-9 rounded-lg px-2 text-sm text-muted hover:text-text">Cancel</button>
        </div>
      ) : (
        <div className="flex gap-2">
          <button type="button" disabled={pending} onClick={() => decide(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-text px-3 text-sm font-medium text-surface transition hover:opacity-90">{pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Approve</button>
          <button type="button" onClick={() => setDeclining(true)} className="h-9 rounded-lg border border-line px-3 text-sm font-medium transition hover:bg-hover">Decline…</button>
        </div>
      )}
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </div>
  );
}

// One request as a row: who, their title and department, and the page that should list them.
export function FacultyAskRow({ ask, showSchool = false }: { ask: FacultyAsk; showSchool?: boolean }) {
  return (
    <div className="flex flex-wrap items-start gap-3 p-4 text-sm">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{ask.name || ask.email} · {ask.title}</p>
        <p className="mt-0.5 text-xs text-faint">{ask.email}{ask.unit ? ` · ${ask.unit}` : " · no department"}{showSchool ? ` · ${ask.domain}` : ""}</p>
        <a href={ask.evidence_url} target="_blank" rel="noopener noreferrer nofollow" className="mt-1.5 block break-all text-text-2 underline underline-offset-2">{ask.evidence_url}</a>
      </div>
      <FacultyDecision id={ask.id} />
    </div>
  );
}

// Brazework starts a school at one department: the chair runs it and decides its faculty.
export function DepartmentPilotForm() {
  const [state, action, pending] = useActionState(startDepartmentPilot, idle);
  return (
    <form onSubmit={submitWithoutReset(action)} aria-label="Start a department pilot" className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="School"><input name="school" required maxLength={160} placeholder="University of Hartford" autoComplete="off" className={inputCls} /></Field>
        <Field label="Domain"><input name="domain" required maxLength={120} placeholder="hartford.edu" autoComplete="off" className={inputCls} /></Field>
        <Field label="College"><input name="college" required maxLength={120} placeholder="College of Engineering" autoComplete="off" className={inputCls} /></Field>
        <Field label="Department"><input name="department" required maxLength={120} placeholder="Mechanical Engineering" autoComplete="off" className={inputCls} /></Field>
      </div>
      <Field label="Chair's school email"><input name="chair" type="email" required maxLength={254} placeholder="chair@hartford.edu" autoComplete="off" className={inputCls} /></Field>
      <div><Button type="submit" disabled={pending}>{pending && <Loader2 className="size-4 animate-spin" />} {pending ? "Starting…" : "Start the pilot"}</Button></div>
      <Status state={state} />
      <p className="text-xs text-faint">The chair needs a Brazework account with that email first. They become the department&apos;s admin and go on the faculty list; nobody becomes a campus admin.</p>
    </form>
  );
}
