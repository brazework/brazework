"use client";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GOAL_ICON } from "@/components/app/goal-card";
import { useWay } from "@/components/auth/way-panel";
import { Button, Field, inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";
import { GOAL_HELP, goalTitle, signupGoals, type GoalKind } from "@/lib/goals";
import { rememberGoal, type PickedGoal } from "@/lib/way";

// Sign-up starts with where you're going, before it asks for anything about you: pick one, say what it's in, then
// make the account. Two small questions, one at a time. Skipping is always there, and Opportunities asks again.
const quiet = "min-h-11 text-[0.9375rem] text-muted underline-offset-4 transition hover:text-text hover:underline";
const title = "text-[2.25rem] leading-[1.05] font-[380] tracking-[-0.04em] text-balance outline-none";

export function GoalStart() {
  const router = useRouter();
  const [kind, setKind] = useState<GoalKind | null>(null);
  const [target, setTarget] = useState("");
  const head = useRef<HTMLHeadingElement>(null);
  useWay(kind ? { wake: 0.14, goal: { kind, target: target.trim() } } : { wake: 0.05, say: "goal" });
  useEffect(() => { if (kind) head.current?.focus({ preventScroll: true }); }, [kind]);
  const on = (goal: PickedGoal | null) => { rememberGoal(goal); router.push(goal ? `/signup?goal=${goal.kind}` : "/signup?goal=later"); };
  const skip = <button type="button" onClick={() => on(kind ? { kind, target: "" } : null)} className={quiet}>{kind ? "Not sure yet" : "I'm not sure yet"}</button>;
  if (kind) return (
    <form key={kind} onSubmit={(e) => { e.preventDefault(); on({ kind, target: target.trim() }); }} className="rise-in flex flex-col gap-6">
      <button type="button" onClick={() => { setKind(null); setTarget(""); }} className="-ml-1 inline-flex min-h-11 w-fit items-center gap-1.5 text-[0.9375rem] text-muted transition hover:text-text"><ArrowLeft className="size-4" aria-hidden="true" /> Change goal</button>
      <h1 ref={head} tabIndex={-1} className={title}>{ASK[kind]}</h1>
      <TargetField kind={kind} target={target} onTarget={setTarget} focus />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><Button type="submit" size="lg" disabled={!target.trim()}>Continue</Button>{skip}</div>
    </form>
  );
  return (
    <div className="rise-in flex flex-col gap-6">
      <div>
        <h1 className={title}>Where are you headed?</h1>
        <p className="mt-2.5 text-[1rem] leading-relaxed text-muted">Pick one. Torch works toward it with you from day one.</p>
      </div>
      <ul className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow)]">
        {signupGoals().map(({ kind: k, label }) => {
          const Icon = GOAL_ICON[k];
          return (
            <li key={k} className="border-b border-line last:border-b-0">
              <button type="button" data-goal={k} onClick={() => setKind(k)} className="flex min-h-[4rem] w-full items-center gap-4 px-4 py-2.5 text-left transition hover:bg-hover">
                <Icon className="size-5 shrink-0 text-text-2" aria-hidden="true" />
                <span className="min-w-0"><span className="block text-[1rem] font-medium">{label}</span><span className="block text-[max(13px,0.875rem)] text-muted">{GOAL_HELP[k].line}</span></span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-x-5">{skip}<a href="/login" className={cn(quiet, "inline-flex items-center")}>I have an account</a></div>
    </div>
  );
}

const ASK: Record<GoalKind, string> = {
  internship: "What kind of internship?", job: "What kind of work?", research: "What kind of lab?",
  grad: "What would you study?", competition: "Which competition?", funding: "What are you building?",
};

function TargetField({ kind, target, onTarget, focus = false }: { kind: GoalKind; target: string; onTarget: (t: string) => void; focus?: boolean }) {
  return (
    <div className="flex flex-col gap-3">
      <Field label="In your own words">
        <input name="goalIn" value={target} onChange={(e) => onTarget(e.target.value)} maxLength={80} autoComplete="off" autoFocus={focus} placeholder={GOAL_HELP[kind].examples[0]} className={inputCls} />
      </Field>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Examples">
        {GOAL_HELP[kind].examples.map((x) => (
          <button key={x} type="button" aria-pressed={target === x} onClick={() => onTarget(x)} className="min-h-10 rounded-full border border-line px-3.5 text-[max(13px,0.875rem)] text-text-2 transition hover:border-line-strong hover:bg-hover aria-pressed:border-text aria-pressed:text-text">{x}</button>
        ))}
      </div>
    </div>
  );
}

/** On About you: the goal that came along, or the question for someone who came another way. Never in the way. */
export function GoalAsk({ goal, onGoal }: { goal: PickedGoal | null; onGoal: (g: PickedGoal | null) => void }) {
  const [open, setOpen] = useState(!goal?.target);
  if (goal && !open) return (
    <div className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-surface-2 py-2 pr-2 pl-4 text-[0.9375rem]">
      <p className="min-w-0"><span className="text-muted">Working toward</span> <span className="font-medium">{goalTitle(goal)}</span></p>
      <button type="button" onClick={() => setOpen(true)} className="min-h-11 shrink-0 rounded-full px-3 text-[max(13px,0.875rem)] text-muted transition hover:bg-hover hover:text-text">Change</button>
    </div>
  );
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-sm font-medium text-text-2">Where are you headed? <span className="font-normal text-muted">You can skip this.</span></legend>
      <div role="radiogroup" aria-label="Your goal" className="flex flex-wrap gap-2">
        {signupGoals().map(({ kind: k, label }) => (
          <button key={k} type="button" role="radio" aria-checked={goal?.kind === k} onClick={() => onGoal(goal?.kind === k ? null : { kind: k, target: "" })}
            className="min-h-10 rounded-full border border-line px-3.5 text-[max(13px,0.875rem)] text-text-2 transition hover:border-line-strong hover:bg-hover aria-checked:border-text aria-checked:bg-text aria-checked:text-surface">{label}</button>
        ))}
      </div>
      {goal && <TargetField kind={goal.kind} target={goal.target} onTarget={(target) => onGoal({ kind: goal.kind, target })} />}
    </fieldset>
  );
}
