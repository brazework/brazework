import { VouchStamp } from "@/components/app/verified-seal";

// The sign-in pages' picture (BRA-94): the product itself, under the forge. Your record as the app
// draws it on Home (components/app/record-curve.tsx): the signed total in large light type and the
// twelve-week line rising, and then the result that was just signed, with the real signed stamp.
// One entrance, in order (globals.css .auth-*): the card rises, the line draws itself in, its dot
// lands, the signed result slides up under it. Still with reduced motion. Example content, and a
// club's story on purpose (clubs are home base); decorative, so the layout hides it from readers.

// Running totals at the end of each of the last 12 weeks: 2 before the window, 8 signed in it.
const POINTS = [2, 2, 3, 3, 3, 4, 4, 5, 6, 6, 8, 10];
const W = 360;
const H = 92;

export function ForgeMoment() {
  const n = POINTS.length, lo = Math.min(...POINTS), hi = Math.max(...POINTS);
  const pts = POINTS.map((v, i) => [(i / (n - 1)) * (W - 18), 10 + (1 - (v - lo) / (hi - lo)) * (H * 0.8 - 10)] as const);
  const line = `${smooth(pts)} L${W},${pts[n - 1][1]}`;
  const [dx, dy] = pts[n - 1];
  const total = POINTS[n - 1];
  return (
    <div className="relative mx-auto w-full max-w-[400px]">
      <div className="auth-card overflow-hidden rounded-[22px] border border-white/10 bg-surface shadow-[0_24px_60px_-12px_rgb(0_0_0/0.55),0_0_0_1px_rgb(255_170_110/0.12)]">
        <div className="px-5 pt-5">
          <p className="text-[12px] text-muted">Signed results on your record</p>
          <p className="mt-1.5 flex items-baseline gap-2.5">
            <span className="text-[3.5rem] leading-[0.9] font-[300] tracking-[-0.055em] text-text tabular-nums">{total}</span>
            <span className="text-[12px] text-muted"><b className="font-medium text-ok">+{total - POINTS[0]}</b> in 12 weeks</span>
          </p>
          <p className="mt-1.5 text-[12px] text-faint">1 waiting to be signed</p>
        </div>
        <div className="relative mt-3">
          <svg viewBox={`0 0 ${W} ${H}`} className="auth-line block w-full text-ok" aria-hidden="true">
            <defs>
              <linearGradient id="auth-line-fill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="currentColor" stopOpacity="0.22" />
                <stop offset="1" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={`${line} L${W},${H} L0,${H} Z`} fill="url(#auth-line-fill)" />
            <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span aria-hidden="true" className="auth-dot absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-ok shadow-[0_0_0_4px_color-mix(in_oklab,var(--ok)_18%,transparent)]" style={{ left: `${(dx / W) * 100}%`, top: `${(dy / H) * 100}%` }} />
        </div>
        <div className="flex justify-between px-5 pt-1.5 pb-4 font-mono text-[10px] text-faint"><span>Sep 14</span><span>Oct 26</span><span>This week</span></div>
      </div>
      {/* What was just signed, the way Record lists a signed result. */}
      <div className="auth-signed relative z-10 mx-4 -mt-3 rounded-[18px] border border-line bg-surface px-4 py-3.5 shadow-[0_18px_40px_-14px_rgb(0_0_0/0.5)]">
        <p className="text-[11px] text-faint">Rocketry · Demo University · just now</p>
        <p className="mt-1 text-[14px] leading-snug font-semibold text-text">Static fire test: the motor held 4.2 s of full thrust</p>
        <VouchStamp by="Prof. Lena Ortiz, Aerospace · demo.edu" note="Saw the work" when="Dec 3" className="auth-seal mt-2.5" />
      </div>
    </div>
  );
}

// Fritsch–Carlson monotone cubic, as the app's record line: a record that only grows never dips.
function smooth(p: (readonly [number, number])[]) {
  const d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0]));
  const m = p.map((_, i) => (i === 0 ? d[0] : i === p.length - 1 ? d[i - 1] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  d.forEach((s, i) => {
    if (s === 0) { m[i] = 0; m[i + 1] = 0; return; }
    const a = m[i] / s, b = m[i + 1] / s, t = a * a + b * b;
    if (t > 9) { const k = 3 / Math.sqrt(t); m[i] = k * a * s; m[i + 1] = k * b * s; }
  });
  let path = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const dx = (p[i + 1][0] - p[i][0]) / 3;
    path += ` C${(p[i][0] + dx).toFixed(1)},${(p[i][1] + m[i] * dx).toFixed(1)} ${(p[i + 1][0] - dx).toFixed(1)},${(p[i + 1][1] - m[i + 1] * dx).toFixed(1)} ${p[i + 1][0].toFixed(1)},${p[i + 1][1].toFixed(1)}`;
  }
  return path;
}
