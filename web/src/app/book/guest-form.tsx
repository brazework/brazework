"use client";
import { Check, Loader2 } from "lucide-react";
import { useActionState } from "react";
import { registerOrgInterest, type OrgInterestState } from "@/app/actions/org-interest";
import { Field, inputCls } from "@/components/ui";
import { SALES, type SalesKind } from "@/lib/pricing";
import { submitWithoutReset } from "@/lib/submit";

// "Book a pilot" signed out (Linear BRA-109): a company or sponsor asks without making an account first.
// Same request, table and founder alert as the home page's pilot form (app/actions/org-interest.ts),
// with its honeypot and flood guard; what they asked for rides in "role". Members get BookForm.
export function GuestBookForm({ kind }: { kind: Exclude<SalesKind, "plus"> }) {
  const [state, action, pending] = useActionState<OrgInterestState, FormData>(registerOrgInterest, { ok: false, message: "" });
  const school = kind === "school";
  if (state.ok) return (
    <p role="status" className="flex items-start gap-2 rounded-2xl border border-line bg-surface-2 p-4 text-[15px]">
      <Check className="mt-0.5 size-4 shrink-0 text-ok" /> Thanks, {state.contact}. A founder will email you within a day about {state.name}.
    </p>
  );
  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-5">
      <div>
        <p className="font-medium">{SALES[kind].label}</p>
        <p className="mt-1 text-sm text-muted">{SALES[kind].ask} No account needed.</p>
      </div>
      <input type="hidden" name="type" value={school ? "school" : "company"} />
      <input type="hidden" name="role" value={SALES[kind].label} />
      {/* A honeypot: hidden from people and screen readers, so only a bot fills it (lib/sales-alert.ts isBot). */}
      <input name="website" aria-label="Website (leave empty)" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] size-px opacity-0" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label={SALES[kind].org ?? "Organization"}><input name="name" required maxLength={120} autoComplete="organization" className={inputCls} /></Field>
        <Field label="Your name"><input name="contact" required maxLength={80} autoComplete="name" className={inputCls} /></Field>
        <Field label={school ? "School email" : "Work email"}><input name="email" type="email" required maxLength={120} autoComplete="email" className={inputCls} /></Field>
      </div>
      {state.message && <p role="alert" className="text-sm text-danger">{state.message}</p>}
      <button type="submit" disabled={pending} className="inline-flex h-11 items-center gap-2 self-start rounded-lg bg-accent px-5 text-[15px] font-medium text-on-accent hover:opacity-90 disabled:opacity-60">
        {pending && <Loader2 className="size-4 animate-spin" />} {pending ? "Sending…" : "Send request"}
      </button>
    </form>
  );
}
