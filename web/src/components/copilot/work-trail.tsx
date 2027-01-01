"use client";
import { Check, FileText, FolderGit2, ImageIcon, Link2, Loader2, Play, X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/forge";
import type { Trail, TrailStep } from "@/lib/work-trail";

// What Torch is doing with your work, as it does it: Read, Write, Ask, Sign (lib/work-trail.ts). The steps
// light up on real events only. Under them, what Torch opened: the page's own title and how much of it was
// read, so you can see it understood the right thing before you look at the card.

const ICON = { page: Link2, github: FolderGit2, doc: FileText, video: Play, file: FileText, photo: ImageIcon };

function Dot({ state }: { state: TrailStep["state"] }) {
  return (
    <span aria-hidden="true" className={cn("relative z-10 grid size-6 shrink-0 place-items-center rounded-full border transition-colors duration-300",
      state === "done" ? "border-ok bg-ok text-white" : state === "now" ? "border-brand bg-surface text-brand" : state === "missed" ? "border-line-strong bg-surface text-muted" : "border-dashed border-line-strong bg-surface text-faint")}>
      {state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : state === "missed" ? <X className="size-3.5" /> : <span className={cn("size-2 rounded-full", state === "now" ? "bg-brand" : "bg-line-strong")} />}
    </span>
  );
}

const SAID = { done: "done", now: "now", next: "next", missed: "didn't work" };

export function WorkTrail({ trail, live }: { trail: Trail; live: boolean }) {
  const reduce = useReducedMotion();
  const { steps, glances } = trail;
  return (
    <div className="mb-3 pt-1.5 whitespace-normal" data-testid="work-trail">
      <ol aria-label={trail.label ?? "From your work to a signed result"} className="grid gap-0" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((s, i) => (
          <li key={s.id} data-step={s.id} data-state={s.state} className="relative min-w-0 pr-2">
            {i < steps.length - 1 && (
              <span aria-hidden="true" className="absolute top-3 right-0 left-6 h-px bg-line">
                <motion.span className="block h-full origin-left bg-ok" initial={false} animate={{ scaleX: s.state === "done" ? 1 : 0 }} transition={{ duration: reduce ? 0 : 0.45, ease: [0.16, 1, 0.3, 1] }} />
              </span>
            )}
            <Dot state={s.state} />
            <span className={cn("mt-1.5 block text-[max(12px,0.7812rem)] leading-snug text-pretty", s.state === "now" ? "font-medium text-text" : s.state === "done" ? "text-text-2" : "text-muted")}>
              {s.label}<span className="sr-only"> ({SAID[s.state]})</span>
              {live && s.state === "now" && <Loader2 className="ml-1 inline size-3 animate-spin text-muted motion-reduce:animate-none" aria-hidden="true" />}
            </span>
          </li>
        ))}
      </ol>
      {glances.length > 0 && (
        <ul aria-label="What Torch opened" className="mt-3 flex flex-col gap-1.5">
          {glances.map((g, i) => {
            const Icon = ICON[g.kind];
            return (
              <motion.li key={`${g.url ?? g.title}-${i}`} initial={reduce ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
                className="flex items-center gap-2.5 rounded-lg bg-surface-2 px-3 py-2 text-[max(12px,0.8125rem)]">
                <Icon className="size-4 shrink-0 text-muted" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-text">{g.title || g.host}</span>
                  <span className="block text-xs text-muted">{g.closed ? g.closed : [g.title && g.host, g.kind === "photo" ? "Torch looked at them to write this" : g.read && `${g.read} read`].filter(Boolean).join(" · ")}</span>
                </span>
              </motion.li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
