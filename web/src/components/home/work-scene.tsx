"use client";
import { Paperclip } from "lucide-react";
import { useRef } from "react";
import { Seal, Signature } from "./braid";
import { KINDS } from "./work";
import { SceneCount, useScrollScene } from "./scene-stack";

// Each kind of work shows the same record format with its evidence and signer.
export function WorkScene() {
  const { ref, step, go } = useScrollScene(KINDS.length);
  const f = KINDS[step];
  const strip = useRef<HTMLDivElement>(null);
  const onKey = (e: React.KeyboardEvent) => {
    const d = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const k = (step + d + KINDS.length) % KINDS.length;
    go(k);
    strip.current?.querySelector<HTMLElement>(`[data-k="${k}"]`)?.focus();
  };

  return (
    <section id="work" ref={ref} aria-labelledby="work-h" className="pin bw-paper" data-step={step}>
      <div className="pin-stage flex items-center">
        <div className="relative mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 px-5 sm:px-6 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-14">
          <div className="min-w-0">
            <p className="bw-eyebrow"><span>03</span>Own it</p>
            <h2 id="work-h" className="bw-h2 mt-3">One record for everything you build.</h2>
            <p className="mt-4 max-w-[28rem] text-[16.5px] leading-relaxed text-[var(--bw-muted)]">Keep class projects, research, club work and professional results together. Each piece shows what you did, what backs it up and who signed it.</p>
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
              <span className="tabular-nums">{step + 1} of {KINDS.length}</span>
            </p>
          </div>
        </div>
      </div>
      <SceneCount step={step} total={KINDS.length} go={go} />
    </section>
  );
}
