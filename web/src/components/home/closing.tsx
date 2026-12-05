"use client";
import { Check, Loader2, Plus } from "lucide-react";
import { useActionState, useState } from "react";
import { registerOrgInterest, type OrgInterestState } from "@/app/actions/org-interest";
import { Field, inputCls } from "@/components/ui";
import { cleanBuild, signupHref } from "@/lib/front-door";
import { submitWithoutReset } from "@/lib/submit";
import { cn } from "@/lib/forge";
import { Seal } from "./braid";
import { SceneCount, useScrollScene } from "./scene-stack";

// The pilot form and the finale (redesign 2026-12). The form is the same request as before
// (registerOrgInterest, a honeypot for bots); the finale asks for the first piece of work.
const TYPES = [{ id: "school", label: "School or department" }, { id: "club", label: "Club" }, { id: "company", label: "Employer or site" }] as const;
const POINTS = ["Start with one capstone program or department for a semester", "The founders help set up your pilot", "Your pilot fee goes toward your first year. Students and clubs use Brazework for free."];

export function Pilot() {
  const [type, setType] = useState<(typeof TYPES)[number]["id"]>("school");
  const [state, action, pending] = useActionState<OrgInterestState, FormData>(registerOrgInterest, { ok: false, message: "" });
  return (
    <section id="pilot" aria-labelledby="pilot-h" className="bw-paper scroll-mt-16 pb-24 md:pb-32">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="bw-pilot grid grid-cols-1 gap-10 p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-16 lg:p-14">
          <div>
            <h2 id="pilot-h" className="bw-h2">Start a pilot at your school.</h2>
            <ul className="mt-7 flex flex-col gap-3 text-[15.5px]">
              {POINTS.map((x) => <li key={x} className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0 text-[var(--accent-bw)]" aria-hidden="true" />{x}</li>)}
            </ul>
            <p className="mt-7 text-[14px] text-[var(--bw-muted)]">A club officer? Pick Club and we&apos;ll set it up with you. A company or organization that hosts students? Pick Employer or site.</p>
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
                <Field label={type === "school" ? "School and department" : type === "club" ? "Club name" : "Organization name"}><input name="name" maxLength={120} autoComplete="organization" className={inputCls} required /></Field>
                <Field label="Your name"><input name="contact" maxLength={80} autoComplete="name" className={inputCls} required /></Field>
                <Field label={type === "company" ? "Work email" : "School email"}><input name="email" type="email" maxLength={120} autoComplete="email" className={inputCls} required /></Field>
                <Field label="Your role"><input name="role" maxLength={60} placeholder={type === "school" ? "e.g. Capstone coordinator" : type === "club" ? "e.g. President" : "e.g. Internship coordinator"} className={inputCls} /></Field>
              </div>
              <p role="status" className="min-h-5 text-sm text-danger">{state.message}</p>
              <button type="submit" disabled={pending} className="bw-btn self-start">
                {pending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />} {pending ? "Sending…" : "Request a pilot"}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

// The last screen: the whole journey once more, now with the visitor's own work. What they type
// appears on their own record as they type it, waiting for the person who saw it to sign. Under it
// the three steps light as they go. Ink, over a copper horizon like a seam at brazing heat.
const EXAMPLE = ["Machined the gearbox housing for the club's rover", "Ran 40 compression tests on printed lattices", "Shipped the dashboard the plant runs every shift"];

export function Finale() {
  const [typed, setTyped] = useState("");
  const { ref, step, go } = useScrollScene(EXAMPLE.length);
  const line = typed.trim();
  const steps = [["Logged", !!line], ["Asked", false], ["Signed", false]] as const;
  return (
    <section id="start" ref={ref} data-step={step} data-tone="ink" aria-labelledby="start-h" className="bw-ink bw-finale relative isolate overflow-hidden">
      <div aria-hidden="true" className="bw-horizon" />
      {/* Sparks off the horizon's seam, as off the hero's band (BRA-96). */}
      {[[12, 10, 6.4, 0.6], [29, -12, 7, 2.8], [47, 12, 6, 1.4], [63, -10, 6.8, 3.9], [81, 8, 6.2, 0.2]].map(([x, dx, d, delay], i) => (
        <span key={i} aria-hidden="true" className="forge-spark" style={{ left: `${x}%`, "--dx": `${dx}px`, animationDuration: `${d}s`, animationDelay: `${delay}s` } as React.CSSProperties} />
      ))}
      <div className="relative mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-14 px-5 pt-28 pb-36 sm:px-6 md:pt-36 md:pb-44 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16">
        <div>
          <p className="flex items-center gap-2 text-[15px] text-white/60"><Seal size={20} className="text-[var(--glow)]" />Your turn</p>
          <h2 id="start-h" className="bw-display mt-6 text-[clamp(2.8rem,6.4vw,5.4rem)]">Do the work.<br />Get it signed.<br />Keep it.</h2>
          <p className="mt-6 max-w-[30rem] text-[18px] leading-relaxed text-white/65">Start with one thing you&apos;re proud of building. Add the evidence, invite someone to sign it and share the result when you&apos;re ready.</p>
          <form action="/signup" onSubmit={(e) => { e.preventDefault(); location.assign(signupHref("", cleanBuild(typed))); }} className="mt-9 w-full max-w-[32rem]">
            <label htmlFor="start-build" className="text-[14px] text-white/60">What did you build?</label>
            <div className="bw-ask bw-ask-ink mt-2">
              <input id="start-build" name="build" value={typed} maxLength={300} autoComplete="off" enterKeyHint="go" onChange={(e) => setTyped(e.target.value)}
                placeholder="A build, a test, a result" className="min-w-0 flex-1 bg-transparent px-4 text-[16px] outline-none placeholder:text-white/35" />
              <button type="submit" className="bw-btn bw-btn-light shrink-0">Get it signed</button>
            </div>
          </form>
          <p className="mt-5 text-[14px] text-white/50">Free to start. Your signer can review and sign by email.</p>
        </div>

        <figure className="bw-yours" aria-label="Your record, as you type">
          <p className="flex items-center justify-between gap-3 text-[13px] text-[var(--bw-muted)]">
            <span>Your record</span>
            <span className="bw-waiting"><span aria-hidden="true" className="bw-waiting-dot" />{line ? "Ready to ask for a signature" : "Waiting for your first piece"}</span>
          </p>
          <p key={line ? "typed" : step} className={cn("bw-yours-work", !line && "is-example")}>{line || EXAMPLE[step]}</p>
          <ul aria-label="Proof" className="mt-5 flex flex-wrap gap-2">
            <li className="bw-file bw-file-empty"><Plus className="size-3.5" aria-hidden="true" />Add the model, code or test data</li>
          </ul>
          <div className="bw-yours-sign">
            <div className="sigblock-line"><span className="sigblock-x" aria-hidden="true">x</span><span className="bw-yours-pen" /></div>
            <p className="mt-2 text-[12.5px] text-[var(--bw-faint)]">The professor, sponsor or manager who saw it signs here, with their name.</p>
          </div>
          <ol className="bw-yours-steps" aria-label="Where it stands">
            {steps.map(([name, done], i) => (
              <li key={name} data-done={done || undefined}><span aria-hidden="true">{done ? <Check className="size-3" /> : i + 1}</span>{name}</li>
            ))}
          </ol>
          <figcaption className="sr-only">Your first piece of work, as it will look once it is signed.</figcaption>
        </figure>
      </div>
      {!line && <SceneCount step={step} total={EXAMPLE.length} go={go} />}
    </section>
  );
}
