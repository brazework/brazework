// What someone might show Torch, one per kind of work on the front page: a chart, a drawing, a plate, a
// section, a set of photos. Drawn as each field draws them, from the numbers in talks.ts. Decoration for a
// screen reader: the words beside them say the same thing.
const T = { fontSize: 11.5, fill: "currentColor", opacity: 0.72 } as const;
const HOT = "var(--brand)";

/** Checkout time over two weeks: a peak each day near 900 ms, then the release, then near 220. */
function Checkout() {
  const x = (d: number) => 44 + d * 30, y = (ms: number) => 206 - (ms / 1000) * 176;
  const at = (d: number) => { const day = Math.max(0, Math.sin((d % 1) * Math.PI)) ** 2, n = Math.sin(d * 23.7) * 0.5 + Math.sin(d * 57.3) * 0.5; return d < 8 ? 250 + 640 * day + n * 26 : 120 + 98 * day + n * 8; };
  const pts = Array.from({ length: 337 }, (_, i) => i / 24);
  const line = (list: number[]) => list.map((d, i) => `${i ? "L" : "M"}${x(d).toFixed(1)} ${y(at(d)).toFixed(1)}`).join("");
  return (
    <>
      {[0, 250, 500, 750, 1000].map((v) => <g key={v}><path d={`M44 ${y(v)}H466`} stroke="currentColor" opacity={v ? 0.1 : 0.35} /><text x="36" y={y(v) + 4} textAnchor="end" {...T}>{v}</text></g>)}
      <path d={line(pts.filter((d) => d <= 8))} fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.6" />
      <path d={`${line(pts.filter((d) => d >= 8))}V${y(0)}H${x(8)}Z`} fill={HOT} opacity="0.12" />
      <path d={line(pts.filter((d) => d >= 8))} fill="none" stroke={HOT} strokeWidth="2.4" />
      <path d={`M${x(8)} 24V206`} stroke={HOT} strokeWidth="1.4" strokeDasharray="4 4" />
      <text x={x(8) + 8} y="33" {...T} opacity={1} fill={HOT}>Release</text>
      <text x="44" y="14" {...T}>Checkout time, p95 (ms)</text>
      <text x={x(3.5)} y="226" textAnchor="middle" {...T}>900 at peak</text><text x={x(11)} y="226" textAnchor="middle" {...T}>220 at peak</text>
    </>
  );
}

/** A bent bracket in two views, lined up: the face with its hole, and the side with the hole as hidden lines. */
function Bracket() {
  return (
    <>
      <g fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M60 24H296V104H60Z" /><path d="M282 24V104" strokeWidth="1" />
        <circle cx="152" cy="64" r="13" />
        <path d="M60 182H263A19 19 0 0 0 282 163V126H296V163A33 33 0 0 1 263 196H60Z" />
        <path d="M139 182V196M165 182V196" strokeWidth="1.2" strokeDasharray="4 3" />
      </g>
      <g fill="none" stroke="currentColor" strokeWidth="0.9" opacity="0.6">
        <path d="M128 64H176M152 40V88M152 168V210" strokeDasharray="12 3 3 3" />
        <path d="M152 212V230M282 200V230M152 224H282" /><path d="M160 220.5L152 224L160 227.500M274 220.500L282 224L274 227.5" />
      </g>
      <g fill="none" stroke={HOT} strokeWidth="1.5">
        <circle cx="206" cy="64" r="13" strokeDasharray="4 3" />
        <path d="M219 60L230 66L241 60L254 67L268 61L282 66" strokeWidth="2.2" />
        <path d="M276.4 176.4L330 150" strokeWidth="1" />
      </g>
      <text x="217" y="219" textAnchor="middle" {...T}>28</text>
      <text x="336" y="146" {...T}>Inside radius 4</text><text x="336" y="162" {...T}>(was 1)</text>
      <text x="312" y="44" {...T} opacity={1} fill={HOT}>First bracket cracked</text><text x="312" y="60" {...T} opacity={1} fill={HOT}>between hole and bend</text>
      <text x="312" y="92" {...T}>Hole moved away</text>
      <text x="336" y="196" {...T}>3 mm plate</text>
    </>
  );
}

/** A 96-well plate: samples in the middle, controls in the outside columns. On this one they don't agree. */
function Plate() {
  const strong = [0.95, 0.9, 0.62, 0.93, 0.5, 0.88, 0.42, 0.9], weak = [0.08, 0.1, 0.34, 0.09, 0.42, 0.12, 0.5, 0.1];
  return (
    <>
      <path d="M78 26H436Q446 26 446 36V212Q446 222 436 222H78L58 202V46Z" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.55" />
      {Array.from({ length: 96 }, (_, i) => {
        const c = i % 12, r = Math.floor(i / 12), v = c === 0 ? strong[r] : c === 11 ? weak[r] : 0.12 + 0.6 * Math.abs(Math.sin(c * 5.1 + r * 2.7)) ** 2;
        const off = (c === 0 && v < 0.8) || (c === 11 && v > 0.2);
        return <g key={i}><circle cx={94 + c * 29.5} cy={47 + r * 22} r="8.6" fill={HOT} fillOpacity={v.toFixed(2)} stroke="currentColor" strokeOpacity="0.4" />{off && <circle cx={94 + c * 29.5} cy={47 + r * 22} r="11" fill="none" stroke="currentColor" strokeWidth="1.8" />}</g>;
      })}
      <text x="94" y="16" textAnchor="middle" {...T}>High</text><text x="418" y="16" textAnchor="middle" {...T}>Low</text><text x="256" y="16" textAnchor="middle" {...T}>Samples</text>
      <text x="44" y="51" textAnchor="end" {...T}>A</text><text x="44" y="205" textAnchor="end" {...T}>H</text>
    </>
  );
}

/** A building on bearings: the frame, the bearings under each column, the gap around it, and the pipe that has to cross it. */
function Bearings() {
  const cols = [140, 200, 260, 320];
  return (
    <>
      <g fill="none" stroke="currentColor" strokeWidth="2.2">
        {cols.map((x) => <path key={x} d={`M${x} 20V160`} />)}
        {[20, 55, 90, 125].map((y) => <path key={y} d={`M140 ${y}H320`} />)}
        <path d="M126 160H334V170H126Z" fill="currentColor" fillOpacity="0.14" />
      </g>
      {cols.map((x) => <g key={x}><path d={`M${x - 13} 170H${x + 13}V190H${x - 13}Z`} fill={HOT} />{[174, 178, 182, 186].map((y) => <path key={y} d={`M${x - 13} ${y}H${x + 13}`} stroke="#fff" strokeWidth="1.2" />)}</g>)}
      <path d="M20 150H100V190H360V150H460V226H20Z" fill="currentColor" fillOpacity="0.1" stroke="currentColor" strokeWidth="1.6" />
      
      <g stroke="currentColor" fill="none" strokeWidth="5"><path d="M460 138H378M332 138H316" opacity="0.7" /><path d="M378 138H332" stroke={HOT} /></g>
      <g stroke="currentColor" strokeWidth="0.9" opacity="0.7"><path d="M100 204V216M126 176V216M88 210H138" /></g>
      <text x="113" y="222" textAnchor="middle" {...T} fontSize={11}>Gap</text>
      <text x="230" y="209" textAnchor="middle" {...T} opacity={1} fill={HOT}>Bearings</text>
      <text x="334" y="116" {...T} opacity={1} fill={HOT}>Pipes cross the gap</text>
      
      <text x="410" y="194" textAnchor="middle" {...T}>Ground</text>
    </>
  );
}

/** Photos of parts off a line: the scratched ones it found are boxed; under glare it misses them. */
function Parts() {
  const found = new Set([1, 7]), missed = new Set([4, 10]);
  return (
    <>
      <defs>
        <radialGradient id="wa-part"><stop offset="0" stopColor="#cfc9c3" /><stop offset="0.72" stopColor="#a39b94" /><stop offset="1" stopColor="#6f6761" /></radialGradient>
        <radialGradient id="wa-glare"><stop offset="0" stopColor="#fff" /><stop offset="0.45" stopColor="#fff" stopOpacity="0.85" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
      </defs>
      {Array.from({ length: 12 }, (_, i) => {
        const x = 26 + (i % 6) * 72, y = 14 + Math.floor(i / 6) * 100, hit = found.has(i), miss = missed.has(i);
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <rect width="66" height="66" rx="5" fill="#2a2421" />
            <circle cx="33" cy="33" r="25" fill="url(#wa-part)" /><circle cx="33" cy="33" r="8" fill="#2a2421" />
            {(hit || miss) && <path d="M41 15L52 30M44 14L54 26" stroke="#3a322d" strokeWidth="1.3" opacity={miss ? 0.45 : 1} />}
            {miss && <circle cx="46" cy="22" r="19" fill="url(#wa-glare)" />}
            {hit && <rect x="36" y="10" width="22" height="24" fill="none" stroke="#ff9a52" strokeWidth="2" />}
            {(hit || miss) && <text x="33" y="82" textAnchor="middle" {...T} opacity={miss ? 1 : 0.72} fill={miss ? HOT : "currentColor"}>{miss ? "Missed: glare" : "Found"}</text>}
          </g>
        );
      })}
      <text x="26" y="226" {...T}>4% of defects missed</text>
    </>
  );
}

const ART: Record<string, () => React.ReactNode> = { software: Checkout, mechanical: Bracket, biology: Plate, civil: Bearings, data: Parts };
export function WorkArt({ id }: { id: string }) {
  const Art = ART[id];
  return Art ? <svg viewBox="0 0 480 236" aria-hidden="true" className="hx-art"><Art /></svg> : null;
}
