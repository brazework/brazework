"use client";
import { Check, Loader2 } from "lucide-react";
import { useActionState, useState } from "react";
import { registerOrgInterest, type OrgInterestState } from "@/app/actions/org-interest";
import { Field, inputCls } from "@/components/ui";
import { submitWithoutReset } from "@/lib/submit";
import { Seal } from "@/components/home/braid";

// The pilot form (redesign 2026-12): the same request as before (registerOrgInterest, a honeypot for bots).
// The page's last shot is closing-film.tsx. /schools keeps its own (components/home/closing.tsx).
const TYPES = [{ id: "club", label: "Club" }, { id: "school", label: "School" }, { id: "company", label: "Company" }] as const;
const POINTS = ["The founders set it up with you", "Officers sign what members build", "Clubs, their members and everyone who signs use Brazework for free"];

export function Pilot() {
  const [type, setType] = useState<(typeof TYPES)[number]["id"]>("club");
  const [state, action, pending] = useActionState<OrgInterestState, FormData>(registerOrgInterest, { ok: false, message: "" });
  return (
    <section id="pilot" aria-labelledby="pilot-h" className="bw-paper scroll-mt-16 pb-24 md:pb-32">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="bw-pilot grid grid-cols-1 gap-10 p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-16 lg:p-14">
          <div>
            <h2 id="pilot-h" className="bw-h2">Bring your club or team.</h2>
            <ul className="mt-7 flex flex-col gap-3 text-[0.9688rem]">
              {POINTS.map((x) => <li key={x} className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0 text-[var(--accent-bw)]" aria-hidden="true" />{x}</li>)}
            </ul>
            <p className="mt-7 text-[max(13px,0.875rem)] text-[var(--bw-muted)]">Run a club? Pick Club and we&apos;ll set it up with you. From a school? Pick School. Hiring? Pick Company.</p>
          </div>
          {state.ok ? (
            <div role="status" className="flex min-h-[22rem] flex-col justify-center">
              <Seal size={44} className="text-[var(--bw-text)]" />
              <h3 className="mt-4 text-2xl font-medium tracking-tight">Thanks, {state.contact}.</h3>
              <p className="mt-2 max-w-sm text-[var(--bw-muted)]">We&apos;ve noted {state.name}&apos;s interest and will reach out personally. Early partners get set up by the founders.</p>
            </div>
          ) : (
            <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-5">
              <h3 className="text-xl font-medium tracking-tight">Tell us about your organization</h3>
              <input type="hidden" name="type" value={type} />
              {/* A honeypot: hidden from people and screen readers, so only a bot fills it (lib/sales-alert.ts isBot). */}
              <input name="website" aria-label="Website (leave empty)" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] size-px opacity-0" />
              <div role="group" aria-label="Organization type" className="flex flex-wrap gap-2">
                {TYPES.map((t) => <button key={t.id} type="button" aria-pressed={type === t.id} onClick={() => setType(t.id)} className="bw-choice">{t.label}</button>)}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label={type === "school" ? "School and department" : type === "club" ? "Club name" : "Company name"}><input name="name" maxLength={120} autoComplete="organization" className={inputCls} required /></Field>
                <Field label="Your name"><input name="contact" maxLength={80} autoComplete="name" className={inputCls} required /></Field>
                <Field label={type === "company" ? "Work email" : type === "school" ? "School email" : "Club or university email"}><input name="email" type="email" maxLength={120} autoComplete="email" className={inputCls} required /></Field>
                <Field label="Your role"><input name="role" maxLength={60} placeholder={type === "school" ? "e.g. Capstone coordinator" : type === "club" ? "e.g. President" : "e.g. Engineering manager"} className={inputCls} /></Field>
              </div>
              <p role="status" className="min-h-5 text-sm text-danger">{state.message}</p>
              <button type="submit" disabled={pending} className="bw-btn self-start">
                {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />} {pending ? "Sending…" : "Get in touch"}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
