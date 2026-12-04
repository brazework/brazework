"use client";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/forge";
import type { BuildId } from "./cad/models";
import type { Lab, Mode } from "./cad/engine";

// The 3D stage behind the landing page's hero (redesign 2026-11): a build drawn the way its maker sees
// it in CAD, with callouts that follow their parts. three.js (cad/engine.ts) loads once the page is
// idle, so the headline paints first; where WebGL can't start, the stage says so and the rest of the
// hero works the same. `data-state` (waiting, ready, failed) is what the tests read.
export type { BuildId, Mode };

// The optional controls (the landing page's viewer, components/home/build-scene.tsx): where the section
// cuts (0 to 1), the stress view's load (1 is the tested load), CAD edges and the slow turn; `fit`
// stands the camera back a little (more than 1) so callouts above the build stay on the stage.
// `turn`: an angle (radians) the page sets as it scrolls, read each frame, so scrolling turns the build
// without re-rendering React.
type Controls = { cut?: number; load?: number; edges?: boolean; spin?: boolean; fit?: number; turn?: React.RefObject<number> };

export function CadStage({ build, mode, callouts, active = true, className, children, cut = 0.5, load = 1, edges = true, spin = true, fit = 1, turn }: { build: BuildId; mode: Mode; callouts: Record<string, string>; active?: boolean; className?: string; children?: React.ReactNode } & Controls) {
  const [state, setState] = useState<"waiting" | "ready" | "failed">("waiting");
  const host = useRef<HTMLDivElement>(null);
  const lab = useRef<Lab | null>(null);
  const tags = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let gone = false;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = async () => {
      try {
        const { createLab } = await import("./cad/engine");
        if (gone) return;
        lab.current = createLab(el, {
          build, mode, still, dark: true, fit,
          turn: () => turn?.current ?? 0,
          place: (id, x, y, show, right) => {
            const c = tags.current[id];
            if (!c) return;
            c.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
            c.style.opacity = show ? "1" : "0";
            // Labels lead away from the middle, unless that side has no room. On a stage too narrow
            // for room on both sides (a phone), toward whichever side has more.
            const room = 190, width = el.clientWidth;
            const side = width < room * 2 ? (x < width / 2 ? "r" : "l") : x < room ? "r" : x > width - room ? "l" : right ? "r" : "l";
            if (c.dataset.side !== side) c.dataset.side = side;
            // And never past the stage's edge: the label slides back in (its width is read once).
            const tag = c.querySelector<HTMLElement>(".cad-tag");
            if (!tag) return;
            const w = Number(tag.dataset.w) || (tag.dataset.w = String(tag.offsetWidth), tag.offsetWidth);
            const pad = 6, start = side === "r" ? x + 34 : x - 34 - w;
            const shift = Math.min(0, width - pad - (start + w)) + Math.max(0, pad - start);
            tag.style.transform = shift ? `translateX(${shift.toFixed(1)}px)` : "";
          },
        });
        setState("ready");
      } catch {
        if (!gone) setState("failed");
      }
    };
    // After first paint and the page's own work, not before.
    const idle = "requestIdleCallback" in window;
    const id = idle ? window.requestIdleCallback(() => void start(), { timeout: 1200 }) : window.setTimeout(() => void start(), 300);
    return () => {
      gone = true;
      if (idle) window.cancelIdleCallback(id); else window.clearTimeout(id);
      lab.current?.dispose();
      lab.current = null;
    };
    // The stage starts once with the current build and mode; changes go through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { lab.current?.setBuild(build); }, [build]);
  useEffect(() => { lab.current?.setMode(mode); }, [mode]);
  useEffect(() => { lab.current?.setCut(cut); }, [cut, state, build]);
  useEffect(() => { lab.current?.setLoad(load); }, [load, state, build, mode]);
  useEffect(() => { lab.current?.setEdges(edges); }, [edges, state, build]);
  useEffect(() => { lab.current?.setSpin(spin); }, [spin, state]);
  // Parked while another view of the hero is showing: no frames drawn for nobody.
  useEffect(() => { lab.current?.setActive(active); }, [active, state]);

  return (
    <div id="cad-stage" data-state={state} className={cn("cad-sheet relative overflow-hidden", className)}>
      <div ref={host} aria-hidden="true" className={cn("absolute inset-0 transition-opacity duration-700", state === "ready" ? "opacity-100" : "opacity-0")} />
      {state === "waiting" && <div aria-hidden="true" className="absolute inset-0 grid place-items-center"><div className="cad-scan h-px w-2/3" /></div>}
      {state === "failed" && <p className="absolute inset-x-0 top-1/3 px-6 text-center text-sm text-muted">This browser can&apos;t draw 3D right now. Everything else here still works.</p>}
      {state === "ready" && Object.entries(callouts).map(([id, text]) => (
        <div key={`${build}-${id}`} ref={(n) => { tags.current[id] = n; }} data-side="r" className="cad-callout pointer-events-none absolute top-0 left-0 opacity-0 transition-opacity duration-300" aria-hidden="true">
          <span className="block size-2 -translate-x-1 -translate-y-1 rounded-full border-2 border-brand bg-surface" />
          <span className="cad-leader absolute top-[-1px] h-px w-9 bg-brand/70" />
          <span className="cad-tag absolute top-[-24px] rounded-md border border-line bg-surface/90 px-2 py-1 font-mono text-[11px] whitespace-nowrap text-text shadow-[var(--shadow)] backdrop-blur-sm">{text}</span>
        </div>
      ))}
      {children}
    </div>
  );
}
