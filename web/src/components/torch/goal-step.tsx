"use client";
import { ArrowRight, Loader2, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { TorchMark } from "@/components/work/torch-mark";
import { BUILD_KEY, cleanBuild } from "@/lib/front-door";
import { GOAL_HELP, type GoalKind } from "@/lib/goals";
import { torchGoal, torchGoalKeep, type Who } from "@/lib/torch/actions";
import { WANTS, nextFor, wantWords, type SavedGoal, type Want } from "@/lib/torch/goal";
import type { GoalView } from "@/lib/torch/goal-load";
import type { Result } from "@/lib/torch/rules";

// Torch's last question, once the card is made (lib/torch/goal.ts): what do you want this to get you? One
// tap, a few words if they like, or skip it. Then one next step. On the card's own page (`card`) it stays
// folded until there's a goal, and the step has a button.

const ASK = "What do you want this to get you?";

export function GoalStep({ who, view, result, company, title, card = false, onSaved }: { who: Who; view: GoalView; result: Result | null; company: string | null; title: string; card?: boolean; onSaved?: () => void }) {
  const [now, setNow] = useState<SavedGoal | null>(view.now);
  const [later, setLater] = useState<Want | null>(view.later);
  const [asking, setAsking] = useState(!view.now);
  const [skipped, setSkipped] = useState(false);
  const saved = (g: SavedGoal) => { setNow(g); setLater(null); setAsking(false); onSaved?.(); };
  if (skipped) return null;
  if (asking || !now) {
    const form = <Ask who={who} member={view.member} company={company} now={now} first={now ?? later} onSaved={saved} onClose={now ? () => setAsking(false) : card ? undefined : () => setSkipped(true)} />;
    return card && !now && !later
      ? <details className="ti-goal"><summary>{ASK} <span className="text-muted">(optional)</span></summary>{form}</details>
      : <section className="ti-goal" aria-label={ASK}>{form}</section>;
  }
  const next = nextFor(now, view.topics, result);
  return (
    <section className="ti-goal" aria-label="Your next step" data-testid="torch-next">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[max(13px,0.875rem)] text-muted">
        <span>You want {wantWords(now)}.{now.visible ? "" : " Only you see this."}</span>
        <button type="button" onClick={() => setAsking(true)} className="py-1 text-text-2 underline underline-offset-4">Change</button>
      </p>
      <div className="turn" role="status"><div><b>Your next step</b><p className="ti-next">{next.title}</p><p className="mt-1.5 text-text-2">{next.why}</p></div></div>
      {card && (next.do === "send"
        ? <Button href="#share" className="mt-4">Send this card <ArrowRight className="size-4" aria-hidden="true" /></Button>
        : <Again title={title} />)}
      {!view.member && <p className="mt-4 text-[max(12px,0.8438rem)] text-muted">For now, your goal stays in this browser.</p>}
      {later && <Switch now={now} later={later} who={who} onSaved={saved} onKept={() => setLater(null)} />}
    </section>
  );
}

/** Start again on the same work, already typed (receipts-client.tsx reads it). */
function Again({ title }: { title: string }) {
  const router = useRouter();
  return <Button variant="outline" className="mt-4" onClick={() => { try { localStorage.setItem(BUILD_KEY, cleanBuild(title)); } catch {} router.push("/work/receipts"); }}>Explain it to Torch again</Button>;
}

function useSave(who: Who, onSaved: (g: SavedGoal) => void) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const save = (g: SavedGoal) => start(async () => {
    setError("");
    const r = await torchGoal(who, g.kind, g.target, g.visible).catch(() => ({ ok: false as const, message: "We lost the connection. Try again." }));
    if (r.ok) onSaved({ ...g, target: g.target.replace(/\s+/g, " ").trim() }); else setError(r.message);
  });
  return { pending, error, save };
}

function Ask({ who, member, company, now, first, onSaved, onClose }: { who: Who; member: boolean; company: string | null; now: SavedGoal | null; first: Want | null; onSaved: (g: SavedGoal) => void; onClose?: () => void }) {
  const id = useId();
  const [kind, setKind] = useState<GoalKind | null>(first?.kind ?? null);
  const [target, setTarget] = useState(first?.target ?? "");
  // A new goal starts private, even when the one it replaces wasn't.
  const [ticked, setTicked] = useState<boolean | null>(null);
  const visible = ticked ?? (!!now && now.kind === kind && now.visible);
  const { pending, error, save } = useSave(who, onSaved);
  const open = kind && GOAL_HELP[kind].openTo;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (kind) save({ kind, target, visible: member && visible }); }}>
      <fieldset>
        <legend className="flex items-center gap-2.5"><TorchMark size={26} live={pending} /> {ASK}</legend>
        <p className="mt-1.5 text-[max(13px,0.9062rem)] text-muted">Optional.{visible ? "" : company ? ` ${company} won't see your answer.` : " Only you see your answer."}</p>
        <div className="ti-wants">
          {WANTS.map((w) => <label key={w.kind}><input type="radio" name={`${id}-want`} value={w.kind} checked={kind === w.kind} onChange={() => { setKind(w.kind); setTicked(null); }} className="sr-only" />{w.label}</label>)}
        </div>
      </fieldset>
      {kind && (
        <>
          <label className="mt-4 block text-[max(13px,0.9062rem)] font-medium">In what? <span className="font-normal text-muted">(optional)</span>
            <input value={target} onChange={(e) => setTarget(e.target.value)} maxLength={80} placeholder={`For example, ${WANTS.find((w) => w.kind === kind)!.example}`} className="ti-in mt-1.5 font-normal" />
          </label>
          {member && (
            <label className="mt-3 flex cursor-pointer items-start gap-2.5 py-1 text-[max(13px,0.9062rem)] text-text-2">
              <input type="checkbox" checked={visible} onChange={(e) => setTicked(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]" />
              <span>Let companies and other members see this goal{visible && open ? <span className="block text-[max(12px,0.8125rem)] text-muted">Your profile will also say you&apos;re open to {open}.</span> : null}</span>
            </label>
          )}
          {now && now.kind !== kind && <p className="mt-2 text-[max(12px,0.8438rem)] text-muted">This replaces your goal now: {wantWords(now)}.</p>}
        </>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button type="submit" disabled={!kind || pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : null} Show my next step</Button>
        {onClose && <button type="button" onClick={onClose} className="py-1 text-[max(13px,0.9062rem)] text-text-2 underline underline-offset-4">{now ? "Cancel" : "Not now"}</button>}
        {member && !visible && kind && <span className="inline-flex items-center gap-1.5 text-[max(12px,0.8438rem)] text-muted"><Lock className="size-3.5" aria-hidden="true" /> Private</span>}
      </div>
    </form>
  );
}

/** They had a goal, and told Torch a different one before logging in. Theirs stays until they say so. */
function Switch({ now, later, who, onSaved, onKept }: { now: SavedGoal; later: Want; who: Who; onSaved: (g: SavedGoal) => void; onKept: () => void }) {
  const { pending, error, save } = useSave(who, onSaved);
  return (
    <div className="well mt-4">
      <p>Before you logged in, you told Torch you want {wantWords(later)}. Your goal is still {wantWords(now)}.</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button variant="outline" disabled={pending} onClick={() => save({ ...later, visible: false })}>Switch my goal</Button>
        <button type="button" disabled={pending} onClick={() => { onKept(); void torchGoalKeep(); }} className="py-1 underline underline-offset-4">Keep the one I have</button>
      </div>
      {error && <p role="alert" className="mt-2 text-danger">{error}</p>}
    </div>
  );
}
