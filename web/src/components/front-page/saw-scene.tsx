import { Scene } from "@/components/front-page/film";

// Why it counts, in three lines the scroll lights one after another (2026-12-29; it was a three-column table).
const LINES = [["A résumé says it.", "-0.25 0.02"], ["A profile repeats it.", "0.08 0.3"], ["Your work shows it.", "0.36 0.58"]] as const;

export function SawScene() {
  return (
    <Scene id="compare" labelledby="compare-h" screens={2} className="ss">
      <div aria-hidden="true" className="film-fire" data-in={0.34} data-out={1} data-rise={0} />
      <div className="ss-in">
        <h2 id="compare-h">
          {LINES.map(([line, fill], i) => <span key={line} data-fill={fill} data-last={i === 2 || undefined}><b>{line}</b> </span>)}
        </h2>
        <p data-in={0.58} data-out={1}>Anyone can write the words. Here the files, the numbers and the people who were there stay with the work, and it shows what’s backed up and what isn’t.</p>
      </div>
    </Scene>
  );
}
