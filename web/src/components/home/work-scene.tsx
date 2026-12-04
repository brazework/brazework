"use client";
import { Paperclip } from "lucide-react";
import { useEffect, useRef } from "react";
import { Seal, Signature } from "./braid";
import { KINDS } from "./work";
import { usePin } from "./use-pin";

// What counts (redesign 2026-12), scroll-locked: the scene pins and each stretch of scrolling turns
// to the next kind of work, so the visitor sees the same signed record for a class build, a
// capstone signed by its sponsor, research, a club, an internship and a job. Engineering-led. The kinds are also tabs;
// choosing one scrolls the page to its stretch. Each record ends in a printed signature block, and
// the signature writes itself as it changes.
export function WorkScene() {
  const { ref, pinned, step, go } = usePin(KINDS.length);
  const f = KINDS[step];
  const strip = useRef<HTMLDivElement>(null);
  // On a phone the kinds are one sliding strip: keep the one shown in the middle of it.
  useEffect(() => {
    const s = strip.current;
    const tab = s?.querySelector<HTMLElement>(`[data-k="${step}"]`);
    if (!s || !tab || getComputedStyle(s).overflowX !== "auto") return;
    s.scrollTo({ left: tab.offsetLeft - s.clientWidth / 2 + tab.offsetWidth / 2, behavior: "smooth" });
  }, [step]);
  const onKey = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const k = (step + d + KINDS.length) % KINDS.length;
    go(k);
    strip.current?.querySelector<HTMLElement>(`[data-k="${k}"]`)?.focus();
  };

  return (
    <section id="work" ref={ref as React.RefObject<HTMLElement>} aria-labelledby="work-h" className="pin bw-paper" style={{ "--steps": KINDS.length } as React.CSSProperties} data-pinned={pinned || undefined}>
      <div className="pin-stage flex items-center">
        <div className="relative mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 px-5 sm:px-6 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-14">
          <div className="min-w-0">
            <h2 id="work-h" className="bw-h2">Everything you build, on one record.</h2>
            <p className="mt-4 max-w-[28rem] text-[16.5px] leading-relaxed text-[var(--bw-muted)] max-lg:hidden">Class, capstone, lab, club or job: it&apos;s logged and signed the same way. Only the person who signs changes.</p>
            <div ref={strip} role="tablist" aria-label="Kinds of work" aria-orientation="vertical" onKeyDown={onKey} className="bw-kinds mt-6 lg:mt-8">
              {KINDS.map((x, k) => (
                <button key={x.id} type="button" role="tab" id={`work-tab-${x.id}`} aria-selected={k === step} aria-controls="work-card" tabIndex={k === step ? 0 : -1} data-k={k}
                  onClick={() => go(k)} className="bw-kind">{x.name}</button>
              ))}
            </div>
          </div>

          <div id="work-card" role="tabpanel" aria-labelledby={`work-tab-${f.id}`} aria-live="polite" className="relative min-w-0 self-center">
            <article key={f.id} className="bw-record">
              <p className="bw-record-where"><span className="font-medium text-[var(--bw-text)]">{f.name}</span><span aria-hidden="true">/</span><span className="truncate">{f.where}</span></p>
              <h3 className="bw-record-work">{f.work}</h3>
              <ul aria-label="Proof" className="mt-5 flex flex-wrap gap-2">
                {f.proof.map((p) => <li key={p} className="bw-file"><Paperclip className="size-3.5" aria-hidden="true" />{p}</li>)}
              </ul>
              <Signature name={f.signer} role={f.role} date={f.date} write className="mt-7" />
              <p className="mt-4 flex items-center gap-2 text-[13.5px] text-[var(--bw-muted)]">
                <Seal size={17} className="shrink-0 text-[var(--accent-bw)]" />
                <span>Signed by {f.signer}, {f.role}</span>
              </p>
            </article>
            <p className="mt-3 flex items-center justify-between text-[12px] text-[var(--bw-faint)]">
              <span>Example work and people</span>
              {pinned && <span className="tabular-nums">{step + 1} of {KINDS.length}</span>}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
