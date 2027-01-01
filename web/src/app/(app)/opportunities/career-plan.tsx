"use client";
import { Check, Copy, ExternalLink, Loader2, Mail, RotateCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { GOAL_ICON } from "@/components/app/goal-card";
import { Seal } from "@/components/app/verified-seal";
import { WorkTrail } from "@/components/copilot/work-trail";
import { Ember } from "@/components/ember/ember";
import { MAX_INTRO_NOTE, introLine, introLink, introMessage, type CareerPlan, type Freshness, type Intro } from "@/lib/career";
import { dropIntro, markIntroSent, markMove } from "@/lib/career-actions";
import { cn, timeAgo } from "@/lib/forge";
import { setGoal } from "@/lib/goal-actions";
import { GOAL_HELP, GOAL_KINDS, goalChoices, goalTitle, type Goal, type GoalKind } from "@/lib/goals";
import type { BrainFact } from "@/lib/record-brain";
import type { StepState } from "@/lib/work-trail";

// The career engine's place on Opportunities (lib/career.ts): where you're headed, what teams there ask for beside
// what you've had signed, the one thing to do this week, and who to show your work to. Torch writes; the member
// sends. It works before any company is on Brazework, because it reads the web.
const ink = "btn-ink inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-[0.9375rem] font-medium disabled:opacity-50";
const quiet = "inline-flex h-11 items-center gap-2 rounded-full px-4 text-[max(13px,0.875rem)] text-muted transition hover:bg-hover hover:text-text disabled:opacity-50";
const sheet = "overflow-hidden rounded-3xl border border-line bg-surface shadow-[var(--shadow)]";
type Stage = "read" | "search" | "write";
const STAGES: { id: Stage; doing: string; done: string }[] = [
  { id: "read", doing: "Reading your signed work", done: "Read your signed work" },
  { id: "search", doing: "Reading what teams there ask for", done: "Read what teams there ask for" },
  { id: "write", doing: "Writing your week", done: "Wrote your week" },
];

/** Asks for a plan and follows it line by line (app/api/career/plan). */
function usePlanner() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage | null>(null);
  const [msg, setMsg] = useState("");
  const [, start] = useTransition();
  const plan = async () => {
    setMsg(""); setStage("read");
    let end = "Torch stopped before it finished. Try again.";
    try {
      const r = await fetch("/api/career/plan", { method: "POST" });
      if (!r.ok || !r.body) throw new Error();
      const read = r.body.pipeThrough(new TextDecoderStream()).getReader();
      for (let rest = ""; ;) {
        const { value, done } = await read.read();
        if (done) break;
        const lines = (rest + value).split("\n");
        rest = lines.pop() ?? "";
        for (const l of lines.filter(Boolean)) {
          const v = JSON.parse(l) as { stage?: Stage; done?: boolean; message?: string };
          if (v.stage) setStage(v.stage);
          if (v.done !== undefined) end = v.done ? "" : v.message || end;
        }
      }
    } catch { /* the message below says so */ }
    setMsg(end);
    start(() => { router.refresh(); setStage(null); });
  };
  return { stage, msg, plan };
}

function Working({ stage, target }: { stage: Stage; target: string }) {
  const now = STAGES.findIndex((s) => s.id === stage);
  return (
    <section aria-label="Torch is planning your week" className={cn(sheet, "px-6 py-7 sm:px-8 sm:py-8")}>
      <div role="status" className="flex items-center gap-4">
        <Ember size={44} mood="thinking" className="shrink-0" />
        <div><h2 className="text-[1.375rem] leading-tight font-semibold tracking-[-0.022em]">{STAGES[now].doing}</h2><p className="mt-1 text-[max(13px,0.9062rem)] text-muted">Torch is searching the web for {target}. It usually takes under a minute, and you can leave this page.</p></div>
      </div>
      <div className="mt-6"><WorkTrail live trail={{ label: "How Torch plans your week", glances: [], steps: STAGES.map((s, i) => ({ id: s.id, state: (i < now ? "done" : i === now ? "now" : "next") as StepState, label: i < now ? s.done : s.doing })) }} /></div>
    </section>
  );
}

export function CareerEngine({ goal, facts, plan, age, madeAt, done, intros, torch, site, accountType }: {
  goal: Goal | null; facts: BrainFact[]; plan: CareerPlan | null; age: Freshness; madeAt: string | null; done: boolean; intros: Intro[]; torch: boolean; site: string; accountType: "student" | "professional" | null | undefined;
}) {
  const planner = usePlanner();
  const [changing, setChanging] = useState(false);
  const { stage, msg, plan: go } = planner;
  if (stage) return <Working stage={stage} target={goal ? `teams that fit ${goalTitle(goal)}` : "teams that fit your goal"} />;
  if (!goal || changing) return <PickGoal top={!goal} goal={goal} torch={torch} accountType={accountType} onBack={goal ? () => setChanging(false) : undefined} onSet={() => { setChanging(false); if (torch) go(); }} />;
  const by = new Map(facts.map((f) => [f.id, f]));
  const change = <button type="button" onClick={() => setChanging(true)} className={quiet}>Change goal</button>;
  const oops = msg && <p role="alert" className="mt-3 text-[max(13px,0.875rem)] text-danger">{msg}</p>;
  if (!plan) return (
    <section aria-labelledby="career" className={cn(sheet, "px-6 py-7 sm:px-8 sm:py-8")}>
      <div className="flex items-start gap-4">
        <Ember size={44} className="shrink-0" />
        <div className="min-w-0">
          <h2 id="career" className="text-[1.375rem] leading-tight font-semibold tracking-[-0.022em] text-balance">Ready to plan your week</h2>
          <p className="mt-2 max-w-[56ch] text-[0.9375rem] leading-relaxed text-muted">Torch reads what teams there ask for, checks it against your {facts.length === 1 ? "signed result" : facts.length ? `${facts.length} signed results` : "record"}, and gives you one thing to do this week{facts.length ? " and people to show your work to" : ""}.</p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">{torch ? <button type="button" onClick={go} className={ink}>Plan my week</button> : <p className="text-[max(13px,0.9062rem)] text-muted">Torch is off right now.</p>}{change}</div>
      {oops}
    </section>
  );
  const open = intros.filter((i) => i.state === "draft"), out = intros.filter((i) => i.state !== "draft");
  const help = plan.move && `This is my one thing to do this week toward ${goalTitle(goal)}: ${plan.move.title}. ${plan.move.how} Help me start: the first step, what to measure, and who should see it.`;
  const match = plan.move ? plan.asks.findIndex((a) => a.ask.toLowerCase() === plan.move!.ask.toLowerCase()) : -1;
  return (
    <div className="flex flex-col gap-6">
      {plan.move && (
        <section aria-labelledby="this-week" data-career-move className={cn(sheet, "px-6 py-6 sm:px-8 sm:py-8")}>
          <p className="flex items-center gap-2.5 text-[max(13px,0.9062rem)] text-muted"><Ember size={24} className="shrink-0" /> {done ? "Done this week" : "Do this one thing this week"}</p>
          <h2 id="this-week" className="mt-3 max-w-[24ch] text-[1.75rem] leading-[1.12] font-semibold tracking-[-0.028em] text-balance sm:text-[2.125rem]">{plan.move.title}</h2>
          <p className="mt-3 max-w-[60ch] text-[1rem] leading-relaxed text-text-2">{plan.move.how}</p>
          {plan.move.signer && <p className="mt-2 text-[0.9375rem] text-muted">Have {plan.move.signer.replace(/^(\S)/, (c) => c.toLowerCase())} there to see it, so they can sign it.</p>}
          <MoveButtons done={done} help={help ?? ""} torch={torch} />
        </section>
      )}

      <section aria-labelledby="asks" className={sheet}>
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-6 pt-6 sm:px-8 sm:pt-7">
          <div className="min-w-0">
            <h2 id="asks" className="text-[1.375rem] leading-tight font-semibold tracking-[-0.022em]">What teams there ask for</h2>
            <p className="mt-1 text-[max(13px,0.9062rem)] text-muted">Next to what you&apos;ve had signed.</p>
          </div>
        </div>
        <ul className="mt-5 border-t border-line">
          {plan.asks.map((a, i) => {
            const f = by.get(a.results[0]);
            return (
              <li key={a.ask} data-ask={f ? "shown" : "gap"} className="grid gap-x-6 gap-y-1.5 border-b border-line px-6 py-4 sm:grid-cols-[14rem_minmax(0,1fr)] sm:px-8">
                <div>
                  <p className="text-[0.9375rem] font-medium">{a.ask}</p>
                  {a.source && <a href={a.source.url} target="_blank" rel="noopener noreferrer nofollow" title={a.source.title} className="mt-0.5 inline-flex items-center gap-1 text-[max(12px,0.8125rem)] text-muted underline-offset-4 hover:underline">{host(a.source.url)}<ExternalLink className="size-3" aria-hidden="true" /><span className="sr-only"> (opens the page it came from)</span></a>}
                </div>
                {f ? (
                  <div className="flex min-w-0 items-start gap-2.5">
                    <Seal size={20} className="mt-px shrink-0" />
                    <div className="min-w-0">
                      <Link href={`/v/${encodeURIComponent(f.id)}`} prefetch={false} className="text-[0.9375rem] leading-snug underline-offset-4 hover:underline">{f.title}</Link>
                      <p className="mt-0.5 text-[max(12px,0.8438rem)] text-muted">{a.why ? `${a.why.replace(/[.\s]+$/, "")}. ` : ""}Signed by {f.signers[0]?.name ?? "someone who saw it"}.</p>
                    </div>
                  </div>
                ) : (
                  <p className="flex items-center gap-2.5 text-[0.9375rem] text-muted"><span aria-hidden="true" className="size-5 shrink-0 rounded-full border-2 border-dashed border-wait" />{i === match ? "This week's work would show it" : "Nothing signed shows this yet"}</p>
                )}
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-6 py-4 sm:px-8">
          <p className="min-w-0 flex-1 basis-56 text-[max(13px,0.875rem)] text-muted" suppressHydrationWarning>{age === "changed" ? "Your signed work changed since Torch planned this." : age === "week" ? "This plan is more than a week old." : `Planned ${madeAt && timeAgo(madeAt) !== "now" ? `${timeAgo(madeAt)} ago` : "just now"} from ${plan.sources.length} ${plan.sources.length === 1 ? "page" : "pages"} on the web.`}</p>
          {change}
          {torch && <button type="button" onClick={go} className={age === "fresh" ? quiet : ink}><RotateCw className="size-4" aria-hidden="true" /> {age === "fresh" ? "Plan again" : "Plan this week"}</button>}
        </div>
        {msg && <p role="alert" className="px-6 pb-5 text-[max(13px,0.875rem)] text-danger sm:px-8">{msg}</p>}
      </section>

      {(open.length > 0 || out.length > 0) && (
        <section aria-labelledby="show" className={sheet}>
          <div className="px-6 pt-6 pb-5 sm:px-8 sm:pt-7">
            <h2 id="show" className="text-[1.375rem] leading-tight font-semibold tracking-[-0.022em]">Show them your work</h2>
            <p className="mt-1 max-w-[60ch] text-[max(13px,0.9062rem)] leading-relaxed text-muted">You send these yourself, to someone on the team. They don&apos;t need Brazework. The link shows the work and who signed it, and you&apos;ll see here when it&apos;s opened.</p>
          </div>
          <ul>{[...out, ...open].map((i, n) => <Letter key={i.id} intro={i} fact={by.get(i.milestone_id)} site={site} startOpen={!out.length && n === 0} />)}</ul>
        </section>
      )}
      {!facts.length && <p className="px-1 text-[max(13px,0.9062rem)] leading-relaxed text-muted">Once one result is signed, Torch also writes messages to teams that would want to see it.</p>}
    </div>
  );
}

/** The messages you send companies yourself, and what came back. Someone who wants to talk comes first. */
export function Letters({ intros, facts, site }: { intros: Intro[]; facts: BrainFact[]; site: string }) {
  const rank = (i: Intro) => (i.state === "yes" ? 0 : i.state === "draft" ? 2 : 1), list = [...intros].sort((a, b) => rank(a) - rank(b));
  return (
    <section aria-labelledby="show" className="op-part scroll-mt-24">
      <h2 id="show" className="op-h">{list[0]?.state === "yes" ? "Someone wants to talk" : "Messages you send yourself"}</h2>
      <p className="op-sub">The link in each one shows the work and who signed it. They don&apos;t need Brazework, and you&apos;ll see here when it&apos;s opened.</p>
      <ul className={`${sheet} mt-3 [&>li:first-child]:border-t-0`}>{list.map((i) => <Letter key={i.id} intro={i} fact={facts.find((f) => f.id === i.milestone_id)} site={site} startOpen={false} />)}</ul>
    </section>
  );
}

const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return "the page"; } };

function MoveButtons({ done, help, torch }: { done: boolean; help: string; torch: boolean }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");
  const mark = (v: boolean) => start(async () => { const r = await markMove(v); setMsg(r.ok ? "" : r.message); });
  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {done ? (
          <><Link href={`/copilot?q=${encodeURIComponent("I finished this week's work. Help me log it and get it verified.")}`} className={ink}>Log it and get it verified</Link><button type="button" disabled={pending} onClick={() => mark(false)} className={quiet}>Not done yet</button></>
        ) : (
          <>{torch && <Link href={`/copilot?q=${encodeURIComponent(help)}`} className={ink}>Start it with Torch</Link>}<button type="button" disabled={pending} onClick={() => mark(true)} className={quiet}><Check className="size-4" aria-hidden="true" /> I did it</button></>
        )}
      </div>
      {msg && <p role="alert" className="mt-3 text-[max(13px,0.875rem)] text-danger">{msg}</p>}
    </>
  );
}

function Letter({ intro, fact, site, startOpen }: { intro: Intro; fact?: BrainFact; site: string; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const [note, setNote] = useState(intro.note);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const link = introLink(site, intro), body = introMessage(note, link);
  const run = (f: () => Promise<{ ok: boolean; message: string }>) => start(async () => { const r = await f(); setMsg(r.ok ? "" : r.message); });
  const copy = async () => { try { await navigator.clipboard.writeText(body); setCopied(true); setMsg(""); } catch { setMsg("Couldn't copy. Select the message and copy it."); } };
  const yes = intro.state === "yes", draft = intro.state === "draft";
  return (
    <li data-intro={intro.state} className="border-t border-line px-6 py-5 sm:px-8">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-64">
          <h3 className="text-[1.0625rem] font-semibold tracking-[-0.012em]">{intro.url ? <a href={intro.url} target="_blank" rel="noopener noreferrer nofollow" className="underline-offset-4 hover:underline">{intro.company}<ExternalLink className="ml-1.5 inline size-3.5 text-muted" aria-hidden="true" /></a> : intro.company}</h3>
          {intro.why && <p className="mt-1 max-w-[62ch] text-[max(13px,0.9062rem)] leading-relaxed text-muted">{intro.why}</p>}
          {fact && <p className="mt-2 flex items-start gap-2 text-[max(13px,0.9062rem)]"><Seal size={18} className="mt-px shrink-0" /><span className="min-w-0">{fact.title}</span></p>}
        </div>
        {!draft && <p role="status" className={cn("inline-flex items-center gap-1.5 text-[max(13px,0.9062rem)] font-medium", yes ? "text-ok" : intro.opens ? "text-text" : "text-muted")}>{yes && <Check className="size-4" aria-hidden="true" />}{introLine(intro)}</p>}
        {draft && !open && <button type="button" onClick={() => setOpen(true)} className={quiet} aria-label={`Read the message to ${intro.company}`}>Read the message</button>}
      </div>
      {yes && (
        <div className="mt-4 rounded-2xl bg-surface-2 px-4 py-3.5">
          {intro.answer_words && <blockquote className="text-[0.9375rem] leading-relaxed whitespace-pre-line">{intro.answer_words}</blockquote>}
          <a href={`mailto:${intro.answer_email}?subject=${encodeURIComponent(`Re: ${fact?.title ?? "my work"}`)}`} className="mt-1.5 inline-flex items-center gap-2 text-[0.9375rem] font-medium underline underline-offset-4"><Mail className="size-4" aria-hidden="true" /> Write to {intro.answer_email}</a>
          <p className="mt-1.5 text-[max(12px,0.8125rem)] text-muted">They typed this name and address themselves. Check it&apos;s them before you share anything private.</p>
        </div>
      )}
      {draft && open && (
        <div className="mt-4">
          <label htmlFor={`letter-${intro.id}`} className="text-[max(13px,0.875rem)] font-medium">Your message</label>
          <textarea id={`letter-${intro.id}`} value={note} maxLength={MAX_INTRO_NOTE} onChange={(e) => { setNote(e.target.value); setCopied(false); }} rows={4} className="field-well mt-2 w-full resize-y rounded-2xl px-4 py-3 text-[0.9375rem] leading-relaxed outline-none [field-sizing:content]" />
          <p className="mt-2 text-[max(12px,0.8125rem)] break-all text-muted">Your link goes under it: {link.replace(/^https?:\/\//, "")}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {copied
              ? <button type="button" disabled={pending} onClick={() => run(() => markIntroSent(intro.id, note))} className={ink}>{pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} I sent it</button>
              : <button type="button" onClick={copy} className={ink}><Copy className="size-4" aria-hidden="true" /> Copy the message</button>}
            <a href={`mailto:?subject=${encodeURIComponent(fact?.title ?? "My work")}&body=${encodeURIComponent(body)}`} onClick={() => setCopied(true)} className={quiet}><Mail className="size-4" aria-hidden="true" /> Open in email</a>
            <button type="button" disabled={pending} onClick={() => run(() => dropIntro(intro.id))} className={quiet}>Not this one</button>
          </div>
          {copied && <p role="status" className="mt-2.5 text-[max(12px,0.8438rem)] text-muted">Copied. Send it to an engineer or manager on the team, on LinkedIn or by email, then come back and tell Torch.</p>}
        </div>
      )}
      {msg && <p role="alert" className="mt-3 text-[max(13px,0.875rem)] text-danger">{msg}</p>}
    </li>
  );
}

export function PickGoal({ top, goal, torch, accountType, onSet, onBack }: { /** It opens the page, so its question is the page's title. */ top: boolean; goal: Goal | null; torch: boolean; accountType: "student" | "professional" | null | undefined; onSet: () => void; onBack?: () => void }) {
  const [kind, setKind] = useState<GoalKind | null>(goal?.kind ?? null);
  const [target, setTarget] = useState(goal?.target ?? "");
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const save = () => kind && start(async () => {
    const r = await setGoal(kind, target, goal?.visible ?? true);
    if (r.ok) onSet(); else setMsg(r.message);
  });
  return (
    <section aria-labelledby="where" className={top ? undefined : cn(sheet, "px-6 py-7 sm:px-8 sm:py-8")}>
      {top ? <h1 id="where">Where are you headed?</h1> : <h2 id="where" className="text-[1.75rem] leading-[1.12] font-semibold tracking-[-0.028em] text-balance sm:text-[2.125rem]">Where are you headed?</h2>}
      <p className="mt-2.5 max-w-[56ch] text-[0.9375rem] leading-relaxed text-muted">Torch reads what teams there ask for, shows which of it you&apos;ve already had signed, and gives you one thing to do each week.</p>
      <form className="mt-6" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <fieldset>
          <legend className="sr-only">Your goal</legend>
          <div className="flex flex-wrap gap-2">
            {goalChoices(accountType).map(({ kind: k, label }) => {
              const Icon = GOAL_ICON[k];
              return (
                <label key={k} className={cn("inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-[0.9375rem] transition has-focus-visible:ring-2 has-focus-visible:ring-[var(--accent)]", kind === k ? "border-text bg-text text-bg" : "border-line hover:border-line-strong hover:bg-hover")}>
                  <input type="radio" name="goal" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" /><Icon className="size-4" aria-hidden="true" />{label}
                </label>
              );
            })}
          </div>
        </fieldset>
        {kind && (
          <div className="mt-5">
            <label htmlFor="goal-target" className="block text-[0.9375rem] font-medium">{GOAL_KINDS[kind].title[0].toUpperCase() + GOAL_KINDS[kind].title.slice(1)} in…</label>
            <input id="goal-target" value={target} onChange={(e) => setTarget(e.target.value)} maxLength={80} autoComplete="off" placeholder={GOAL_HELP[kind].examples[0]} className="field-well mt-2 h-12 w-full rounded-2xl px-4 text-[1rem] outline-none sm:max-w-md" />
          </div>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button type="submit" disabled={!kind || !target.trim() || pending} className={ink}>{pending && <Loader2 className="size-4 animate-spin" />}{torch ? "Plan my week" : "Save my goal"}</button>
          {onBack && <button type="button" onClick={onBack} className={quiet}>Keep my goal</button>}
        </div>
        {msg && <p role="alert" className="mt-3 text-[max(13px,0.875rem)] text-danger">{msg}</p>}
      </form>
    </section>
  );
}
