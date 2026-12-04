"use client";
import { Box, Code2, FileBox, Gauge, Move3d, Paperclip, Scissors } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CadStage, type Mode } from "@/components/landing/cad-stage";
import { EXAMPLES, type Example } from "@/components/landing/journey-data";
import { cn } from "@/lib/forge";
import { Seal } from "./braid";
import { PIN_QUERY, usePin } from "./use-pin";

// The work itself (redesign 2026-12), scroll-locked: the 3D simulation from the first landing page
// as a clean viewer. The section locks once, and while it's held the scroll turns the build (BRA-80:
// one clean lock, not a stop for every view). Pick a build, and a view: how it was modeled (Render),
// cut open (Section), or where it's loaded (Stress; software names its own three views). Each view has its own
// controls under the model: the specs and the CAD edges; a section plane you slide through it; the
// load, with the peak and the safety factor that follow it. The line under that is the signed record
// that carries the proof. three.js loads when the page is idle (components/landing/cad-stage.tsx)
// and only draws while the scene is on screen. Every number and person here is an example.
const PICKS: Example["id"][] = ["arm", "fsae", "bridge", "drone", "pcb", "avionics", "rover"];
const VIEWS: { id: Mode; icon: typeof Box; say: string }[] = [
  { id: "render", icon: Box, say: "The build as it was modeled, with the numbers that matter on its parts." },
  { id: "section", icon: Scissors, say: "Slide a plane through it to see what's inside and how it goes together." },
  { id: "stress", icon: Gauge, say: "Where it's loaded, from the team's own tests. Push the load and watch where it gives first." },
];
const NAMES = ["Render", "Section", "Stress"];

// What each view reads out, per build. `load`: the stress view's peak at the tested load, where it
// is, and the limit it's measured against (a safety factor for stress, a margin for heat).
type Read = { specs: [string, string][]; inside: string; load?: { what: string; peak: number; unit: string; at: string; limit: number; kind: "factor" | "margin" }; field?: string };
const READ: Record<string, Read> = {
  arm: { specs: [["Material", "6061 aluminum"], ["Mass", "4.2 kg"], ["Reach", "620 mm"]], inside: "Motor, harmonic drive and cable run inside the elbow",
    load: { what: "Von Mises stress", peak: 118, unit: "MPa", at: "J2 housing", limit: 276, kind: "factor" } },
  fsae: { specs: [["Material", "4130 chromoly"], ["Mass", "31.6 kg"], ["Stiffness", "2,950 N·m/°"]], inside: "Tube walls, 2.4 mm at the main hoop, 1.6 mm in the bays",
    load: { what: "Von Mises stress", peak: 286, unit: "MPa", at: "front bulkhead node", limit: 460, kind: "factor" } },
  bridge: { specs: [["Material", "A36 steel, 1:10"], ["Span", "2.4 m"], ["Members", "29"]], inside: "Gusset plates and bolted joints at each panel point",
    load: { what: "Axial stress", peak: 164, unit: "MPa", at: "midspan bottom chord", limit: 250, kind: "factor" } },
  drone: { specs: [["Frame", "5 mm carbon"], ["Weight", "612 g"], ["Motors", "2207, 1,750 kV"]], inside: "Flight controller stack, ESC and the battery strap",
    load: { what: "Bending stress", peak: 74, unit: "MPa", at: "arm root, full throttle", limit: 230, kind: "factor" } },
  pcb: { specs: [["Board", "4 layers, 1.6 mm"], ["Size", "48 × 36 mm"], ["Sleep", "9 µA"]], inside: "Ground plane, power layers and the via fence",
    load: { what: "Temperature", peak: 68, unit: "°C", at: "buck converter", limit: 85, kind: "margin" } },
  avionics: { specs: [["Airframe", "Ø98 mm carbon"], ["Logging", "200 Hz"], ["Bay mass", "1.1 kg"]], inside: "The sled, two batteries and the drogue and main pyro channels",
    load: { what: "Von Mises stress", peak: 41, unit: "MPa", at: "sled mount, 18 g boost", limit: 172, kind: "factor" } },
  rover: { specs: [["Lidar", "900 points a turn"], ["Cells", "5 cm"], ["Replans", "10 a second"]], inside: "Lidar, the compute board and the drive train",
    field: "Blue is free, red is blocked: the planner keeps to the blue, and replans as the yard changes." },
};

export function BuildScene() {
  // Scrolling through the lock turns the build half a turn, read by the 3D stage each frame.
  const turn = useRef(0);
  const { ref, pinned } = usePin(1, PIN_QUERY, (p) => { turn.current = (p - 0.5) * 1.8; });
  const [step, setStep] = useState(0);
  const go = setStep;
  const [pick, setPick] = useState<Example["id"]>("arm");
  const ex = EXAMPLES.find((e) => e.id === pick)!;
  const read = READ[pick];
  const names = ex.modes ?? NAMES;
  const [lo, hi] = ex.field ?? ["Low", "High"];
  const [cut, setCut] = useState(0.5);
  const [load, setLoad] = useState(1);
  const [edges, setEdges] = useState(true);
  const [spin, setSpin] = useState(true);
  // A new build starts at its tested load and a cut down the middle.
  const choose = (id: Example["id"]) => { setPick(id); setCut(0.5); setLoad(1); };
  // Draw only while the scene is on screen.
  const [seen, setSeen] = useState(false);
  const stage = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const mode = VIEWS[step].id;
  const l = read.load;
  const peak = l ? l.peak * load : 0;

  return (
    <section id="build" ref={ref as React.RefObject<HTMLElement>} aria-labelledby="build-h" className="pin bw-paper bw-paper-2" style={{ "--steps": 1 } as React.CSSProperties} data-pinned={pinned || undefined} data-step={step}>
      <div className="pin-stage flex items-center">
        <div className="relative mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-5 px-5 sm:px-6 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] lg:gap-12">
          <div className="min-w-0">
            <h2 id="build-h" className="bw-h2">Show the work, not a bullet point.</h2>
            <p className="mt-4 max-w-[26rem] text-[16.5px] leading-relaxed text-[var(--bw-muted)] max-lg:hidden">Every piece keeps its proof: the model, the code, the test data. Pick a build and a view, then scroll to turn it.</p>
            <div role="group" aria-label="Example builds" className="bw-chips mt-4 lg:mt-7">
              {PICKS.map((id) => {
                const e = EXAMPLES.find((x) => x.id === id)!;
                return <button key={id} type="button" aria-pressed={pick === id} onClick={() => choose(id)} className="bw-chip">{e.chip}</button>;
              })}
            </div>
            <ol className="bw-view-steps mt-8 flex flex-col gap-1 max-lg:hidden" aria-label="The three views">
              {VIEWS.map((v, k) => (
                <li key={v.id} data-state={k === step ? "now" : k < step ? "done" : "ahead"}>
                  <button type="button" onClick={() => go(k)} className="flex w-full items-start gap-3 text-left">
                    <v.icon className="mt-0.5 size-4.5 shrink-0" aria-hidden="true" />
                    <span><span className="block text-[17px] tracking-[-0.01em]">{names[k]}</span><span className="bw-view-body"><span className="overflow-hidden"><span className="block pt-1 text-[14.5px] leading-relaxed text-[var(--bw-muted)]">{v.say}</span></span></span></span>
                  </button>
                </li>
              ))}
            </ol>
          </div>

          <figure ref={stage} className="bw-build relative min-w-0">
            <div className="bw-cad-bar">
              <span className="flex min-w-0 items-center gap-2 text-[13px] text-[var(--bw-muted)]">
                {ex.repo ? <Code2 className="size-4 shrink-0" aria-hidden="true" /> : <FileBox className="size-4 shrink-0" aria-hidden="true" />}
                <span className="truncate">{ex.repo ?? ex.model}</span>
              </span>
              <div role="radiogroup" aria-label="View" className="bw-seg">
                {VIEWS.map((v, k) => (
                  <button key={v.id} type="button" role="radio" aria-checked={k === step} onClick={() => go(k)} className="bw-seg-btn">
                    <v.icon className="size-3.5 max-sm:hidden" aria-hidden="true" />{names[k]}
                  </button>
                ))}
              </div>
            </div>

            <CadStage build={ex.id} mode={mode} callouts={ex.callouts} active={seen} fit={1.16} cut={cut} load={load} edges={edges} spin={spin} turn={turn}
              className="bw-cad h-[clamp(10.5rem,calc(100svh-33rem),17rem)] sm:h-[clamp(13rem,calc(100svh-30rem),21rem)] lg:h-[clamp(15rem,calc(100svh-24rem),27rem)]">
              <span aria-hidden="true" className="bw-cad-hint"><Move3d className="size-3.5" />Drag to turn</span>
              {mode === "stress" && <span aria-hidden="true" className="bw-heat-key"><span>{lo}</span><span className="bw-heat-bar" /><span>{hi}</span></span>}
            </CadStage>

            {/* The view's own controls and readout. */}
            <div className="bw-cad-read" aria-live="polite">
              {mode === "render" && (
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                  <dl className="grid grid-cols-3 gap-x-5 gap-y-1 max-sm:gap-x-3">
                    {read.specs.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-[11.5px] text-[var(--bw-faint)]">{k}</dt><dd className="truncate text-[14px] font-medium tracking-[-0.01em]">{v}</dd></div>)}
                  </dl>
                  <div className="flex gap-1.5 max-sm:hidden">
                    <button type="button" aria-pressed={edges} onClick={() => setEdges(!edges)} className="bw-toggle">Edges</button>
                    <button type="button" aria-pressed={spin} onClick={() => setSpin(!spin)} className="bw-toggle">Turn</button>
                  </div>
                </div>
              )}
              {mode === "section" && (
                <div className="grid grid-cols-1 items-center gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                  <label className="block">
                    <span className="flex justify-between text-[11.5px] text-[var(--bw-faint)]"><span>Section plane</span><span className="tabular-nums">{Math.round((1 - cut) * 100)}% in</span></span>
                    <input type="range" min={0.12} max={0.88} step={0.01} value={cut} onChange={(e) => setCut(Number(e.target.value))} className="bw-range mt-1.5" aria-label="Move the section plane" />
                  </label>
                  <p className="text-[14px] leading-snug max-sm:hidden"><span className="block text-[11.5px] text-[var(--bw-faint)]">Inside</span>{read.inside}</p>
                </div>
              )}
              {mode === "stress" && (
                l ? (
                  <div className="grid grid-cols-1 items-center gap-x-6 gap-y-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    <label className="block">
                      <span className="flex justify-between text-[11.5px] text-[var(--bw-faint)]"><span>Load</span><span className="tabular-nums">{Math.round(load * 100)}% of the tested load</span></span>
                      <input type="range" min={0.5} max={1.5} step={0.05} value={load} onChange={(e) => setLoad(Number(e.target.value))} className="bw-range bw-range-heat mt-1.5" aria-label="Change the load" />
                    </label>
                    <div className="flex items-end justify-between gap-4">
                      <p className="min-w-0 text-[14px] leading-snug"><span className="block text-[11.5px] text-[var(--bw-faint)]">{l.what}, peak</span><span className="font-medium tabular-nums">{Math.round(peak)} {l.unit}</span><span className="text-[var(--bw-muted)] max-sm:hidden">, {l.at}</span></p>
                      <Verdict l={l} peak={peak} />
                    </div>
                  </div>
                ) : <p className="text-[14px] leading-snug text-[var(--bw-muted)]">{read.field}</p>
              )}
            </div>

            <div id="build-card" aria-live="polite" className="bw-cad-record">
              <p className="min-w-0 line-clamp-2 text-[14.5px] leading-snug font-[450] tracking-[-0.01em]">{ex.milestone}</p>
              <p className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
                <span className="max-xl:hidden"><span className="bw-file">{ex.repo ? <Code2 className="size-3.5" aria-hidden="true" /> : <Paperclip className="size-3.5" aria-hidden="true" />}{ex.repo ? "GitHub repo" : ex.proof}</span></span>
                <span className="inline-flex items-center gap-1.5 text-[var(--bw-muted)]"><Seal size={17} className="text-[var(--accent-bw)]" />Signed by {ex.signer}{ex.kind === "club" ? `, ${ex.role}` : ""}</span>
              </p>
            </div>
            <figcaption className="sr-only">An example build in 3D, with the signed record that carries it.</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

// The stress view's verdict: a safety factor (yield over peak) or a margin to the rating, in the
// page's ink while it holds and in copper once it's close.
function Verdict({ l, peak }: { l: NonNullable<Read["load"]>; peak: number }) {
  const factor = l.limit / peak, margin = l.limit - peak;
  const close = l.kind === "factor" ? factor < 1.25 : margin < 8;
  return (
    <p className={cn("bw-verdict shrink-0", close && "is-close")}>
      <span className="block text-[11.5px] text-[var(--bw-faint)]">{l.kind === "factor" ? "Safety factor" : "Margin to rating"}</span>
      <span className="text-[1.35rem] leading-none font-medium tracking-[-0.03em] tabular-nums">{l.kind === "factor" ? factor.toFixed(1) : `${Math.round(margin)} ${l.unit}`}</span>
    </p>
  );
}
