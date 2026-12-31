import { Scene } from "@/components/front-page/film";

// Why it counts, in three lines the scroll lights one after another (2026-12-29; it was a three-column table).
const LINES = [["A résumé says it.", "-0.25 0.02"], ["LinkedIn repeats it.", "0.08 0.3"], ["A signature backs it up.", "0.36 0.58"]] as const;

export function SawScene() {
  return (
    <Scene id="compare" labelledby="compare-h" screens={2} className="ss">
      <div aria-hidden="true" className="film-fire" data-in={0.34} data-out={1} data-rise={0} />
      <div className="ss-in">
        <h2 id="compare-h">
          {LINES.map(([line, fill], i) => <span key={line} data-fill={fill} data-last={i === 2 || undefined}><b>{line}</b> </span>)}
        </h2>
        <p data-in={0.58} data-out={1}>Someone who saw the work signs it, with the evidence attached. Put the link on LinkedIn or your résumé, and anyone can check it.</p>
      </div>
    </Scene>
  );
}
