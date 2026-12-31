import { Scene } from "@/components/film/film";
import { KINDS } from "./work";
import { Seal } from "./braid";

// Any work someone saw (2026-12-29): signed sheets laid along a bench. On a laptop the scroll walks along it;
// on a phone, or with reduced motion, it's a row you swipe. Every piece, name and place is an example.
const MORE = [
  { id: "canoe", name: "Competitions", where: "Concrete canoe, regional finals", work: "Poured a 180 lb concrete canoe that floated, raced and placed second", signer: "M. Diaz", role: "Faculty advisor", date: "Apr 26, 2026" },
  { id: "trade", name: "Trades", where: "Harbor Pump and Motor", work: "Rebuilt a seized feed pump and had the line running by the next shift", signer: "T. Brandt", role: "Shift supervisor", date: "Jun 11, 2026" },
  { id: "design", name: "Design", where: "Campus library, student project", work: "Redrew the room booking screen, and no-shows fell from 18 a week to 7", signer: "Elise Okafor", role: "Library manager", date: "Oct 30, 2026" },
];
const SHEETS = [KINDS[1], MORE[1], KINDS[2], KINDS[4], MORE[2], MORE[0], KINDS[3], KINDS[5]];

export function KindsScene() {
  return (
    <Scene id="kinds" labelledby="kinds-h" screens={3.4} className="ks">
      <div className="ks-head">
        <h2 id="kinds-h" className="bw-h2">It doesn’t have to be a robot.</h2>
        <p>If someone saw you do it, it counts.</p>
      </div>
      <div className="ks-view" tabIndex={0} role="group" aria-label="Examples of signed work">
        <ul className="ks-row" data-fill="0.04 0.96" style={{ "--n": SHEETS.length } as React.CSSProperties}>
          {SHEETS.map((s) => (
            <li key={s.id} className="ks-sheet">
              <p className="ks-where"><strong>{s.name}</strong>{s.where}</p>
              <p className="ks-work">{s.work}</p>
              <p className="ks-pen bw-script" aria-hidden="true">{s.signer.replace(/^(Prof\.|Dr\.) /, "")}</p>
              <p className="ks-by"><Seal size={17} /><span>Signed by {s.signer}, {s.role.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}</span></p>
            </li>
          ))}
        </ul>
      </div>
      <p className="ks-eg">Example work and people</p>
    </Scene>
  );
}
