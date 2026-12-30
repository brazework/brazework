// The scroll films on the marketing pages (components/film): which moment of the shot each point of the
// scroll shows. Pure, so the numbers can be tested (tests/film.test.ts) and the engine only draws.

export type Look = {
  draw: number;    // the line drawing: 0 gone, 1 glowing
  solid: number;   // the metal: 0 gone, 1 there
  explode: number; // 1 in pieces, 0 together
  heat: number;    // 1 at brazing heat, 0 cold
  sparks: number;
  dust: number;    // 0 the machine, 1 the brain
  turn: number;    // the camera around it, radians
  tilt: number;    // the camera's angle down from straight above
  zoom: number;    // the camera's distance: 1 fills the stage
  x: number; y: number; // where it stands on the stage, as a share of its size from the middle
  labels: number;
  apart: number;   // two of the same machine, this far each side of the middle (engine `twin`)
  hollow: number;  // 1: the second one turns out to be only an outline
};
export type Shot = { at: number } & Partial<Look>;

export const REST: Look = { draw: 0, solid: 1, explode: 0, heat: 0, sparks: 0, dust: 0, turn: 0, tilt: 1.18, zoom: 1.2, x: 0, y: 0, labels: 0, apart: 0, hollow: 0 };
const KEYS = Object.keys(REST) as (keyof Look)[];

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };
/** 0 before `a`, 1 after `b`, eased between. */
export const ramp = (p: number, a: number, b: number) => (b <= a ? (p >= b ? 1 : 0) : ease((p - a) / (b - a)));

/** The look at `p` of the way through. A shot leaves out what doesn't change: it keeps the last value said. */
export function lookAt(shots: readonly Shot[], p: number): Look {
  const out = { ...REST };
  for (const k of KEYS) {
    const said = shots.filter((s) => s[k] !== undefined);
    if (!said.length) continue;
    const next = said.findIndex((s) => s.at >= p);
    if (next === 0) out[k] = said[0][k]!;
    else if (next < 0) out[k] = said[said.length - 1][k]!;
    else { const a = said[next - 1], b = said[next]; out[k] = a[k]! + (b[k]! - a[k]!) * ramp(p, a.at, b.at); }
  }
  return out;
}

/** How visible something shown from `a` to `b` is at `p`, and how far through its entrance and exit it is. */
export function seen(p: number, a: number, b: number, soft = 0.035): { opacity: number; shift: number } {
  const i = a <= 0 ? 1 : ramp(p, a, a + soft), o = b >= 1 ? 0 : ramp(p, b - soft, b);
  return { opacity: i * (1 - o), shift: 1 - i - o };
}

// The brain, as solid lobes (x right, y up, z towards you), about 2 across: the same outline as the flat
// one on a record (lib/brain-shape.ts), given depth, in two halves.
const LOBES: [number, number, number, number, number, number][] = [
  [-0.34, 0.12, 0.2, 0.62, 0.52, 0.36], [-0.34, 0.12, -0.2, 0.62, 0.52, 0.36],
  [0.2, 0.22, 0.22, 0.72, 0.56, 0.38], [0.2, 0.22, -0.22, 0.72, 0.56, 0.38],
  [0.56, 0.02, 0.2, 0.46, 0.44, 0.34], [0.56, 0.02, -0.2, 0.46, 0.44, 0.34],
  [-0.12, -0.2, 0.34, 0.46, 0.24, 0.24], [-0.12, -0.2, -0.34, 0.46, 0.24, 0.24],
  [0.56, -0.44, 0, 0.32, 0.2, 0.36], [0.2, -0.62, 0, 0.09, 0.34, 0.09],
];
const rand = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

/** `n` points on the brain's surface, with its folds. The same every time. */
export function brainPoints(n: number): Float32Array {
  const out = new Float32Array(n * 3);
  const sizes = LOBES.map(([, , , a, b, c]) => a * b + b * c + a * c), sum = sizes.reduce((s, v) => s + v, 0);
  let k = 0, i = 0;
  while (k < n && i < n * 40) {
    i++;
    let r = rand(i * 4.13) * sum, l = 0;
    while (r > sizes[l] && l < LOBES.length - 1) r -= sizes[l++];
    const [cx, cy, cz, a, b, c] = LOBES[l];
    const u = rand(i * 1.7) * 2 - 1, th = rand(i * 2.9) * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const nx = s * Math.cos(th), ny = u, nz = s * Math.sin(th);
    const x = cx + nx * a, y = cy + ny * b, z = cz + nz * c;
    // Only the outside of the whole, not where one lobe runs through another.
    if (LOBES.some(([X, Y, Z, A, B, C], j) => j !== l && ((x - X) / A) ** 2 + ((y - Y) / B) ** 2 + ((z - Z) / C) ** 2 < 0.94)) continue;
    const fold = l < 8 ? 0.028 * Math.sin(x * 15 + Math.sin(y * 9) * 2.2 + z * 6) : 0.012 * Math.sin(y * 40);
    out[k * 3] = x + nx * fold; out[k * 3 + 1] = y + ny * fold; out[k * 3 + 2] = z + nz * fold;
    k++;
  }
  return out;
}

/** Where the brain's lit places are: each question's answer glows at one of them. */
export const PLACES_LIT: readonly [number, number, number][] = [[-0.5, 0.34, 0.5], [0.34, 0.6, 0.42], [0.86, 0.12, 0.36], [0.05, -0.1, 0.58], [0.62, -0.42, 0.34]];

/**
 * The shot for a page with `beats` lines after its opening (components/film/page-film.tsx).
 * "make": pieces in the fire come together, cool and stand finished. "open": the finished machine is taken
 * apart, piece by piece, and put back: what an interview does. "twins": two that look the same, until both are
 * taken apart; one is full of parts and the other is only an outline.
 */
export function pageShots(mode: "make" | "open" | "twins", beats: number): { shots: Shot[]; phone: Shot[]; ranges: [number, number][]; open: number; screens: number } {
  const screens = 1.7 + beats * 1.15, open = beats ? 0.85 / (screens - 1) : 1, each = (1 - open) / Math.max(1, beats);
  const ranges = Array.from({ length: beats }, (_, i): [number, number] => [open + each * i + 0.012, i === beats - 1 ? 1 : open + each * (i + 1)]);
  const b = (i: number, f: number) => open + each * (i + f);
  const shots: Shot[] = !beats
    ? [{ at: 0, draw: 0.55, explode: 0.75, heat: 0.6, sparks: 0.3, turn: -0.4, zoom: 1.24, x: 0.21, y: 0.02 }, { at: 1, draw: 0.1, explode: 0, heat: 0.75, sparks: 0.9, turn: 0.3, zoom: 1.08 }]
    : mode === "make"
      ? [{ at: 0, draw: 0.6, explode: 0.8, heat: 0.6, sparks: 0.25, turn: -0.5, tilt: 1.14, zoom: 1.24, x: 0.21, y: 0.02, labels: 0 },
        { at: open, explode: 0.62, heat: 0.82, sparks: 0.5, turn: -0.15, zoom: 1.12 },
        { at: b(0, 0.5), explode: 0, heat: 1, draw: 0.5, sparks: 1, turn: 0.35, zoom: 1.04 },
        { at: b(0, 0.92), heat: 0.3, sparks: 0.2, draw: 0.15 },
        { at: b(1, 0.12), heat: 0.04, sparks: 0, draw: 0, turn: 0.8, x: 0.21 },
        { at: b(1, 0.3), y: -0.05, x: 0.23, zoom: 1.12 },
        { at: b(1, 1), y: -0.05, x: 0.23, zoom: 1.12, turn: 1.15 },
        { at: b(2, 0.3), y: 0, x: 0.2, zoom: 0.98, labels: 0 }, { at: b(2, 0.5), labels: 1 }, { at: 1, turn: 1.7, labels: 1 }]
      : [{ at: 0, explode: 0, heat: 0.04, draw: 0, turn: -0.5, tilt: 1.14, zoom: 1.12, x: 0.21, y: 0.02, labels: 0 },
        { at: open, explode: 0, draw: 0.1, turn: 0 },
        { at: b(0, 0.6), explode: 0.12, draw: 0.35, heat: 0.12, turn: 0.35 },
        { at: b(1, 0.3), explode: 0.46, draw: 0.6, heat: 0.22, turn: 0.75, zoom: 1.2, labels: 0 }, { at: b(1, 0.42), labels: 1 },
        { at: b(1, 0.9), explode: 0.5, turn: 1.05, labels: 1 }, { at: b(2, 0.05), labels: 0 },
        { at: b(2, 0.6), explode: 0, draw: 0.1, heat: 0.05, turn: 1.6, zoom: 1.06 }, { at: 1, turn: 1.75 }];
  if (mode === "twins") {
    const pair: Shot[] = [
      { at: 0, explode: 0, heat: 0.05, draw: 0, sparks: 0, turn: -0.5, tilt: 1.2, zoom: 1.2, x: 0.2, y: 0.01, labels: 0, apart: 0.56, hollow: 0 },
      { at: open, turn: -0.1 }, { at: b(0, 0.9), turn: 0.35, explode: 0, hollow: 0, heat: 0.05, draw: 0 },
      { at: b(1, 0.3), explode: 0.42, hollow: 1, heat: 0.3, draw: 0.3, labels: 0, zoom: 1.24 }, { at: b(1, 0.42), labels: 1 },
      { at: b(1, 0.92), explode: 0.45, labels: 1, heat: 0.3 }, { at: b(2, 0.04), labels: 0 },
      { at: b(2, 0.4), explode: 0, heat: 0.7, sparks: 0.8, draw: 0.3 }, { at: b(2, 0.75), heat: 0.06, sparks: 0, draw: 0, zoom: 1.14 }, { at: 1, turn: 1.1 }];
    return { shots: pair, phone: [{ at: 0, x: 0, y: 0.34, zoom: 1.06 }, { at: open, x: 0, y: 0.28, zoom: 1.02 }, { at: b(0, 0.5), x: 0, y: -0.14, zoom: 1.02 }, { at: 1, x: 0, y: -0.14, zoom: 1.02 }], ranges, open, screens };
  }
  const up = (z: number, y = -0.13): Partial<Look> => ({ x: 0, y, zoom: z });
  const phone: Shot[] = !beats ? [{ at: 0, ...up(0.92, 0.3) }, { at: 1, ...up(0.88, 0.22) }]
    : [{ at: 0, ...up(0.92, 0.36) }, { at: open, ...up(0.88, 0.28) }, { at: b(0, 0.5), ...up(0.86) }, { at: b(1, 0), ...up(0.86) }, { at: b(1, 0.3), ...up(mode === "make" ? 1.02 : 1, mode === "make" ? -0.23 : -0.13) }, { at: b(2, 0), ...up(mode === "make" ? 1.02 : 1, mode === "make" ? -0.23 : -0.13) }, { at: b(2, 0.35), ...up(0.88) }];
  // With fewer lines than three the shot ends whole and cool; no mark past the end pulls it round early.
  if (beats && beats < 3) return { shots: [...shots.filter((s) => s.at < 1), { at: 1, explode: 0, heat: 0.05, draw: 0, sparks: 0, turn: beats === 1 ? 0.05 : 1.2, x: 0.21, y: 0, labels: 0 }], phone: phone.filter((s) => s.at <= 1), ranges, open, screens };
  return { shots, phone, ranges, open, screens };
}
