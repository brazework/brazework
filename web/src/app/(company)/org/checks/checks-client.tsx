"use client";
import { Check, Link2, Loader2, Printer, Send } from "lucide-react";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { askConfirm } from "@/components/app/confirm-dialog";
import { Button, inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";
import { submitWithoutReset } from "@/lib/submit";
import type { SendState } from "@/lib/work-check-send";
import { sendCheck, withdrawCheck } from "./actions";

const init: SendState = { ok: false, message: "" };

// Send a work check on one line (BRA-133): the applicant's email, the role, Send. On success the form
// clears and says where it went; the list above refreshes from the server.
export function SendCheckForm() {
  const [state, action, pending] = useActionState(sendCheck, init);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) form.current?.reset(); }, [state]);
  return (
    <div>
      <form ref={form} onSubmit={submitWithoutReset(action)} aria-label="Send a work check" className="panel-raised flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-end sm:gap-3.5 sm:p-5">
        <label className="flex min-w-0 flex-[1.3] flex-col gap-1.5 text-[max(12px,0.8125rem)] font-medium text-text-2">Applicant&apos;s email
          <input name="email" type="email" required maxLength={254} autoComplete="off" placeholder="name@example.com" className={inputCls} />
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-[max(12px,0.8125rem)] font-medium text-text-2">Role
          <input name="role" type="text" required minLength={2} maxLength={120} placeholder="Embedded Software Engineer" className={inputCls} />
        </label>
        <Button type="submit" disabled={pending} className="shrink-0 sm:h-10">{pending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Send work check</Button>
      </form>
      {state.message && (
        <p role={state.ok ? "status" : "alert"} className={cn("mt-2.5 flex items-center gap-2 text-sm", state.ok ? "text-ok" : "text-danger")}>
          {state.ok && <Check className="size-4" aria-hidden="true" />}{state.message}
        </p>
      )}
    </div>
  );
}

export function WithdrawCheck({ id, email }: { id: string; email: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  // Ask first, outside the transition: the dialog's own state can't show while a transition waits on it.
  const withdraw = async () => {
    if (!(await askConfirm({ title: `Withdraw the check sent to ${email}?`, body: "Their link stops working. You can send a new one later.", confirmLabel: "Withdraw", danger: true }))) return;
    start(async () => {
      setError("");
      const r = await withdrawCheck(id);
      if (!r.ok) setError(r.message);
    });
  };
  return (
    <>
      <button type="button" onClick={withdraw} disabled={pending} aria-label={`Withdraw the check sent to ${email}`} className="text-xs text-muted underline-offset-2 transition hover:text-text hover:underline disabled:opacity-50">
        {pending ? "Withdrawing…" : "Withdraw"}
      </button>
      {error && <span role="alert" className="ml-2 text-xs text-danger">{error}</span>}
    </>
  );
}

// The report's own tools (BRA-133): print it, or copy its address for a teammate who is also one of the
// company's admins. The page is never public, so the link opens only for them.
export function ReportTools() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { setCopied(false); }
  };
  return (
    <div className="flex flex-col gap-2 print:hidden">
      <Button type="button" variant="outline" onClick={copy} className="w-full">{copied ? <Check className="size-4" /> : <Link2 className="size-4" />} {copied ? "Link copied" : "Share with my team"}</Button>
      <p className="text-xs text-faint">Copies this page&apos;s link. It opens only for your company&apos;s admins.</p>
      <Button type="button" variant="ghost" onClick={() => window.print()} className="w-full"><Printer className="size-4" /> Print</Button>
    </div>
  );
}
