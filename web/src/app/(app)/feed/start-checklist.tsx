"use client";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/forge";
import type { GuideStep } from "@/lib/guide";
import { DismissButton } from "@/components/app/dismiss";
import { Gem } from "@/components/app/gem";

// The first five minutes on Home, until every step is done. Compact by default: your progress and
// the one next step, with the full list a tap away.
export function StartChecklist({ steps }: { steps: GuideStep[] }) {
  const [all, setAll] = useState(false);
  const done = steps.filter((s) => s.done).length;
  if (!steps.length || done === steps.length) return null;
  const next = steps.find((s) => !s.done)!;
  const pct = done / steps.length;
  return (
    // Premium pass (2026-12-01): a raised panel; progress as a copper ring sunk into a lit disc; the
    // ink button; each step on a tile (done green, next copper, the rest a quiet well).
    <section aria-label="Get started" className="panel-raised rounded-3xl p-5 sm:p-6">
      <div className="flex items-center gap-3.5">
        <div className="checklist-ring relative grid size-12 shrink-0 place-items-center rounded-full" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={done} aria-label={`${done} of ${steps.length} done`}>
          <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden="true">
            <defs>
              <linearGradient id="checklist-copper" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" style={{ stopColor: "color-mix(in oklab, var(--brand) 70%, white)" }} />
                <stop offset="1" style={{ stopColor: "var(--brand)" }} />
              </linearGradient>
            </defs>
            <circle cx="18" cy="18" r="14.5" fill="none" stroke="var(--border)" strokeWidth="3" />
            {/* At 0 a round cap still draws a dot, which read as a broken ring. */}
            {pct > 0 && <circle cx="18" cy="18" r="14.5" fill="none" stroke="url(#checklist-copper)" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${pct * 91.1} 91.1`} />}
          </svg>
          <span className="text-[11px] font-semibold tabular-nums">{done}/{steps.length}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-muted">Your first five minutes</div>
          <div className="truncate text-[15px] font-semibold tracking-tight">Next: {next.label}</div>
        </div>
        <Link href={next.href} className="btn-ink hidden h-10 shrink-0 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold sm:inline-flex">
          Start <ArrowRight className="size-4" />
        </Link>
        <DismissButton id="feed-start" label="Hide your first five minutes" className="-mr-1.5 self-start sm:self-center" />
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-muted">{next.why}</p>
      {/* One segment per step: where you are at a glance. */}
      <div className="mt-3 grid grid-flow-col gap-1" aria-hidden="true">
        {steps.map((s) => <span key={s.id} className={cn("h-1.5 rounded-full", s.done ? "bg-ok" : s.id === next.id ? "week-on" : "week-off")} />)}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Link href={next.href} className="btn-ink inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold sm:hidden">
          Start <ArrowRight className="size-4" />
        </Link>
        <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="inline-flex h-9 items-center gap-1 rounded-lg px-3 text-xs font-medium text-muted transition hover:bg-hover hover:text-text sm:-ml-2">
          All steps <ChevronDown className={cn("size-3.5 transition", all && "rotate-180")} />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {all && (
          <motion.ol initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mt-2 flex flex-col gap-0.5 border-t border-line pt-2">
              {steps.map((s, i) => (
                <li key={s.id}>
                  <Link href={s.href} aria-current={s.id === next.id ? "step" : undefined} className="flex items-center gap-3 rounded-xl px-2 py-2 text-sm transition hover:bg-hover">
                    {s.done ? <Gem tone="ok" size="xs"><Check /></Gem>
                      : s.id === next.id ? <Gem tone="brand" size="xs"><span className="text-[10px] font-semibold">{i + 1}</span></Gem>
                      : <span aria-hidden="true" className="week-off grid size-5 shrink-0 place-items-center rounded-md text-[10px] font-semibold text-faint">{i + 1}</span>}
                    <span className={cn(s.done ? "text-muted line-through decoration-faint" : "text-text")}>{s.label}</span>
                  </Link>
                </li>
              ))}
            </div>
          </motion.ol>
        )}
      </AnimatePresence>
    </section>
  );
}
