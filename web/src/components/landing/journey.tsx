import { ArrowRight, Box, Check, Code2, Eye, FileText, Gauge, GraduationCap, Link2, Scissors, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Seal } from "@/components/app/verified-seal";
import { cn } from "@/lib/forge";
import { CadStage, type Mode } from "./cad-stage";
import { EXAMPLES, STUDENT, type Example } from "./journey-data";

// Client components, imported by hero.tsx. The three acts of the landing hero's product window (components/landing/hero.tsx), one per line of the headline: Build it, Prove it, Own it. One project
// followed from the student who logs it to everywhere it counts. Each view is a panel the same size,
// so switching never moves the page. What the visitor typed is the milestone in every one of them.
// The caption under the window (hero.tsx) says what's example data.

export type ViewProps = { ex: Example; title: string; on: boolean; still: boolean; next: () => void };
const MONO = "font-mono text-[11px] text-faint";
const Initials = ({ name, className }: { name: string; className?: string }) => (
  <span aria-hidden="true" className={cn("grid size-8 shrink-0 place-items-center rounded-full bg-raised text-[11px] font-semibold text-text-2", className)}>{name.split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>
);
const Verified = ({ ex, className }: { ex: Example; className?: string }) => (
  <span className={cn("inline-flex min-w-0 items-center gap-1.5 text-xs text-text-2", className)}><Seal size={16} /><span className="truncate">Verified by <span className="font-medium text-text">{ex.signer}</span>, {ex.role}</span></span>
);
// Views 2 to 5 start over for each build: hero.tsx gives them the build as their key.
// Runs `f` once a view has been on screen for `ms` (at once with reduced motion), and not again.
function useOnce(on: boolean, still: boolean, ms: number, f: () => void, key: unknown) {
  useEffect(() => {
    if (!on) return;
    const t = window.setTimeout(f, still ? 0 : ms);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, still, key]);
}

const MODES: { id: Mode; label: string; icon: typeof Box }[] = [
  { id: "render", label: "Render", icon: Box },
  { id: "section", label: "Section", icon: Scissors },
  { id: "stress", label: "Stress", icon: Gauge },
];

// 1. The student: a build to turn and cut open, and the milestone with its proof, under its class or club.
export function StudentView({ ex, title, on, pick, choose, next, cycling }: ViewProps & { pick: string; choose: (id: Example["id"]) => void; cycling?: boolean }) {
  const [mode, setMode] = useState<Mode>("render");
  const row = useRef<HTMLDivElement>(null);
  // Keep the chosen build in view in its row when the timer moves it (sideways only, never the page).
  useEffect(() => {
    const el = row.current, b = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && b) el.scrollTo({ left: b.offsetLeft - el.clientWidth / 2 + b.offsetWidth / 2, behavior: "smooth" });
  }, [pick]);
  const [lo, hi] = ex.field ?? ["Low", "High"];
  const names = ex.modes ?? MODES.map((m) => m.label);
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center border-b border-line px-3 py-2">
        <div ref={row} role="group" aria-label="Example builds" className="no-scrollbar -mx-1 flex min-w-0 flex-1 gap-1 overflow-x-auto px-1">
          {EXAMPLES.map((e) => (
            <button key={e.id} type="button" aria-pressed={e.id === pick} tabIndex={on ? 0 : -1} onClick={() => choose(e.id)}
              className={cn("relative inline-flex h-8 shrink-0 items-center overflow-hidden rounded-lg px-2.5 text-[13px] whitespace-nowrap transition-colors", e.id === pick ? "bg-raised font-medium text-text" : "text-muted hover:bg-hover hover:text-text")}>
              {e.chip}
              {cycling && e.id === pick && <span key={pick} aria-hidden="true" className="chip-timer absolute inset-x-2 bottom-0.5 h-px origin-left bg-brand" />}
            </button>
          ))}
        </div>
      </div>
      <CadStage build={ex.id} mode={mode} callouts={ex.callouts} active={on} className="min-h-0 flex-1">
        <div role="radiogroup" aria-label="View" className="absolute bottom-3 left-3 z-10 flex rounded-lg border border-line bg-surface/90 p-0.5 backdrop-blur-sm">
          {MODES.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} tabIndex={on ? 0 : -1} onClick={() => setMode(m.id)}
              className={cn("inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors", mode === m.id ? "bg-accent text-on-accent" : "text-muted hover:text-text")}>
              <m.icon className="size-3.5" aria-hidden="true" /> {names[MODES.indexOf(m)]}
            </button>
          ))}
        </div>
        {mode === "stress" && (
          <div className="absolute top-3 left-3 flex items-center gap-2 rounded-md border border-line bg-surface/90 px-2 py-1 font-mono text-[10px] text-muted backdrop-blur-sm">
            <span>{lo}</span><span className="h-1.5 w-16 rounded-full" style={{ background: "linear-gradient(90deg,#30123b,#4686fb,#1ae4b6,#a2fc3c,#fabb39,#e4460a,#7a0403)" }} /><span>{hi}</span>
          </div>
        )}
        <p aria-hidden="true" className="absolute top-3 right-3 hidden font-mono text-[10px] text-faint sm:block">Drag to turn</p>
      </CadStage>
      <div id="hero-card" aria-live="polite" className="border-t border-line px-4 py-3.5 sm:px-5">
        <p className="flex min-w-0 items-center gap-2 text-[11px] text-faint">
          <span className="shrink-0 rounded-full border border-line px-1.5 py-px font-medium text-text-2">{ex.kind === "class" ? "Class" : "Club"}</span>
          <span className="truncate font-mono">{ex.where} · {ex.name}</span>
        </p>
        <p className="mt-1.5 line-clamp-2 min-h-[2.6em] text-[15px] leading-snug font-semibold text-pretty break-words">{title}</p>
        <div className="mt-2.5 flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <span className="flex min-w-0 max-w-full items-center gap-3 text-xs text-muted">
            <span className="inline-flex min-w-0 items-center gap-1.5"><FileText className="size-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{ex.proof}</span></span>
            <span className="inline-flex shrink-0 items-center gap-1.5 max-sm:hidden">{ex.repo ? <><Code2 className="size-3.5" aria-hidden="true" />GitHub repo</> : <><Box className="size-3.5" aria-hidden="true" />3D model</>}</span>
          </span>
          <button type="button" onClick={next} tabIndex={on ? 0 : -1} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-semibold text-on-accent transition active:scale-95">
            Ask {ex.signer} to verify <ArrowRight className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

// Sparks thrown off where the seal lands: a few hot points flying out and going dark (globals.css .sparks).
const SPARKS = [-160, -125, -95, -60, -25, 10, 40, 75, 115, 150];
export function Sparks() {
  return (
    <span aria-hidden="true" className="sparks">
      {SPARKS.map((a, i) => <i key={a} style={{ "--a": `${a}deg`, "--d": `${22 + (i % 3) * 9}px`, "--t": `${i % 2 ? 0.05 : 0}s` } as React.CSSProperties} />)}
    </span>
  );
}

// 2. Prove it. The professor (or the club officer) who saw the work opens the evidence, checks each
// teammate's part and verifies it. That's the braze: a bead of heat runs round the work and joins
// the signer's name to it, the seal comes down with a few sparks, and the joint cools to copper
// (globals.css .braze-*). Then the school counts it. Brazework is not a learning platform (founders,
// 2026-11-29; BRA-8): no assignments, rubrics or grades here.
export function ProveView({ ex, title, on, still, verified, verify }: ViewProps & { verified: boolean; verify: () => void }) {
  const steps = ex.team.length;
  const [count, setTicked] = useState(0);
  const [counted, setCounted] = useState(false);
  const done = verified ? steps : count;
  // Played: each teammate's part is checked, then the seal comes down.
  // Clicking does it at once; with reduced motion it's done as soon as the view opens.
  useEffect(() => {
    if (!on || verified) return;
    if (still) { const t = window.setTimeout(verify, 0); return () => window.clearTimeout(t); }
    const ts = Array.from({ length: steps }, (_, i) => window.setTimeout(() => setTicked((n) => Math.max(n, i + 1)), 700 + i * 320));
    ts.push(window.setTimeout(verify, 700 + steps * 320 + 300));
    return () => ts.forEach(window.clearTimeout);
  }, [on, still, verified, steps, verify]);
  // The school counts it once the joint has cooled.
  useEffect(() => {
    if (!verified || !on) return;
    const t = window.setTimeout(() => setCounted(true), still ? 0 : 1100);
    return () => window.clearTimeout(t);
  }, [verified, on, still]);
  const files = [
    { icon: FileText, name: ex.proof },
    ex.repo ? { icon: Code2, name: ex.repo } : { icon: Box, name: ex.model },
  ];
  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <Initials name={STUDENT} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm"><span className="font-semibold">{STUDENT}</span> <span className="text-muted">asks you to verify</span></p>
          <p className={cn(MONO, "truncate")}>{ex.where} · 2 min ago</p>
        </div>
      </div>

      {/* The work, with the bead that brazes the signature to it. */}
      <div className={cn("braze-joint relative rounded-xl border bg-surface p-3.5 transition-colors duration-700 sm:p-4", verified ? "border-transparent" : "border-line")} data-on={verified || undefined} data-still={still || undefined}>
        {verified && (
          <svg aria-hidden="true" className="braze-trace pointer-events-none absolute -inset-px size-[calc(100%+2px)] overflow-visible">
            <rect x="1" y="1" pathLength={1} />
          </svg>
        )}
        <p className="line-clamp-2 text-[15px] leading-snug font-semibold text-pretty break-words">{title}</p>
        <ul aria-label="Evidence" className="mt-2.5 flex flex-wrap gap-1.5">
          {files.map((f) => (
            <li key={f.name} className="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-md bg-surface-2 px-2 py-1 text-[12px] text-text-2">
              <f.icon className="size-3.5 shrink-0 text-muted" aria-hidden="true" /><span className="truncate">{f.name}</span>
            </li>
          ))}
        </ul>
        <p className={cn(MONO, "mt-3.5")}>Who did what</p>
        <ul aria-label="Teammates" className="mt-1.5 flex flex-col gap-1">
          {ex.team.map((t, i) => {
            const ok = done > i;
            return (
              <li key={t.name} className="flex items-center gap-2.5 text-[12.5px]">
                <span aria-hidden="true" className={cn("grid size-4 shrink-0 place-items-center rounded-full border transition-[background-color,border-color,transform] duration-300", ok ? "scale-100 border-brand bg-brand text-bg" : "scale-90 border-line-strong")}>{ok && <Check className="size-2.5" strokeWidth={3.5} />}</span>
                <span className="shrink-0 font-medium">{t.name}</span>
                <span className="min-w-0 truncate text-muted">{t.part}</span>
                <span className="sr-only">{ok ? "verified" : "not yet verified"}</span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex min-h-12 items-center">
        {verified ? (
          <p className="flex min-w-0 items-center gap-3 text-sm" role="status">
            <span className={cn("relative inline-grid", !still && "seal-stamp")}><Seal size={36} />{!still && <Sparks />}</span>
            <span className="min-w-0">Verified by <span className="font-semibold">{ex.signer}</span>, {ex.role}<span className="block text-xs text-faint">Their name stays on it, with the evidence.</span></span>
          </p>
        ) : (
          <button type="button" onClick={verify} tabIndex={on ? 0 : -1} className="braze-button inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-on-accent transition active:scale-95">
            <Check className="size-4" aria-hidden="true" /> Verify as {ex.signer}
          </button>
        )}
      </div>

      {/* The school counts it: the buyer's side, in one line. */}
      <div className={cn("flex items-center gap-3 rounded-xl bg-surface-2 px-3.5 py-3 transition-[opacity,translate] duration-500 ease-out", counted ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0")}>
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-brand shadow-[var(--shadow)]"><GraduationCap className="size-4" aria-hidden="true" /></span>
        <span className="min-w-0 flex-1 text-[12.5px] leading-snug">
          <span className="block font-medium sm:truncate">Counted by the School of Engineering</span>
          <span className="flex min-w-0 items-center gap-1.5 text-muted"><span className="min-w-0 sm:truncate">ABET outcome {ex.outcome}</span><span className="shrink-0 rounded-full border border-line px-1.5 py-px font-mono text-[10px] leading-4 font-normal whitespace-nowrap text-faint">With pilot schools</span></span>
        </span>
        <span className="shrink-0 rounded-full bg-ok/12 px-2 py-0.5 text-[11px] font-semibold text-ok tabular-nums">{counted ? "129" : "128"} verified</span>
      </div>
    </div>
  );
}

// 3. Own it. The verified work as one card with its link, the places it goes from there (LinkedIn,
// built; the résumé, built; anywhere else by its verify link), and who found it: a recruiter
// searching by verified work, which the student sees.
export function OwnView({ ex, title, on, still }: ViewProps) {
  const [added, setAdded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [seen, setSeen] = useState(false);
  useOnce(on, still, 1500, () => setSeen(true), ex.id);
  const rise = (i: number) => ({ transitionDelay: on ? `${160 + i * 90}ms` : "0ms" });
  const tile = cn("flex flex-col rounded-xl border border-line bg-surface p-3.5 transition-[opacity,translate] duration-500 ease-out", on ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0");
  return (
    <div className="flex h-full flex-col justify-center gap-3 overflow-hidden p-4 sm:gap-4 sm:p-6">
      <div className="own-card relative rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="flex gap-3">
          <Seal size={36} />
          <div className="min-w-0">
            <p className="line-clamp-2 text-[15px] leading-snug font-semibold break-words">{title}</p>
            <Verified ex={ex} className="mt-1 max-w-full" />
          </div>
        </div>
        <div className="mt-3.5 flex items-center gap-2 border-t border-line pt-3">
          <Link2 className="size-3.5 shrink-0 text-brand" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-text-2">brazework.com/v/8f2k4q</span>
          <button type="button" onClick={() => setCopied(true)} tabIndex={on ? 0 : -1} className="h-9 shrink-0 rounded-md border border-line-strong px-2.5 text-[11px] font-medium transition hover:bg-hover sm:h-7 sm:px-2">{copied ? "Copied" : "Copy link"}</button>
        </div>
      </div>
      <ul aria-label="Where it goes" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <li className={tile} style={rise(0)}>
          <p className="text-[13px] font-semibold">LinkedIn</p>
          <p className="mt-0.5 text-[12px] leading-snug text-muted">Under Licenses &amp; certifications.</p>
          <button type="button" onClick={() => setAdded(true)} tabIndex={on ? 0 : -1} className={cn("mt-auto inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-2.5 text-[12px] font-semibold transition active:scale-95 max-sm:mt-2.5 sm:mt-3", added ? "border border-ok/60 text-ok" : "bg-accent text-on-accent")}>
            {added ? <><Check className="size-3.5" aria-hidden="true" /> Added to LinkedIn</> : "Add to LinkedIn"}
          </button>
        </li>
        <li className={tile} style={rise(1)}>
          <p className="text-[13px] font-semibold">Résumé</p>
          <p className="mt-0.5 text-[12px] leading-snug text-muted">A Verified projects section, as a PDF.</p>
        </li>
        <li className={cn(tile, "max-sm:hidden")} style={rise(2)}>
          <p className="text-[13px] font-semibold">Any application</p>
          <p className="mt-0.5 text-[12px] leading-snug text-muted">Paste the link. Anyone can check who verified it.</p>
        </li>
      </ul>
      {/* Who found it: a recruiter searching by verified work. The student sees who looked. */}
      <div className={cn("flex items-center gap-3 rounded-xl border border-line bg-raised px-3.5 py-3 shadow-[var(--shadow-float)] transition-[opacity,translate] duration-500 ease-out", seen ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0")}>
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Eye className="size-4" aria-hidden="true" /></span>
        <span className="min-w-0 flex-1 text-[12.5px] leading-snug">
          <span className="block font-medium">Viewed by Pratt &amp; Whitney</span>
          <span className="flex min-w-0 items-center gap-1 text-muted"><Search className="size-3 shrink-0" aria-hidden="true" /><span className="truncate">Found searching “{ex.search}”</span></span>
        </span>
        <span className="shrink-0 text-[11px] text-faint">just now</span>
      </div>
    </div>
  );
}
