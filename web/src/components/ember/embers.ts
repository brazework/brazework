// Torch's small flame, made of sparks like the one on the homepage (2027-01-01).
// The homepage's burns on the graphics card, and a browser only allows about sixteen of those on a page, so the marks
// share this instead: one loop, about thirty frames a second, that draws each look (size, mood, colours) once and copies it to
// every mark that has it. Ten marks cost what one does. Marks off screen, hidden tabs and still motion cost nothing.
export type Mood = "idle" | "thinking" | "happy" | "sleepy" | "surprised";
type Look = { size: number; mood: Mood; night: boolean; ink: [number, number, number][]; c: HTMLCanvasElement; at: number };
type Mark = { c: HTMLCanvasElement; size: number; mood: Mood; look: string; seen: boolean };

/** The canvas is this much wider than the mark, so sparks can leave it. */
export const ROOM = 1.9;
const MOOD: Record<Mood, { pace: number; heat: number; loose: number }> = { idle: { pace: 0.8, heat: 0.25, loose: 1 }, happy: { pace: 1, heat: 0.45, loose: 1.3 }, thinking: { pace: 1.7, heat: 0.95, loose: 1.9 }, surprised: { pace: 1.4, heat: 0.8, loose: 1.6 }, sleepy: { pace: 0.45, heat: 0.05, loose: 0.5 } };

const marks = new Map<HTMLCanvasElement, Mark>(), looks = new Map<string, Look>();
let raf = 0, last = 0, t = 6, still = false, io: IntersectionObserver | null = null, mo: MutationObserver | null = null;

let r = 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
const SEED = Array.from({ length: 260 }, () => [rnd(), rnd(), rnd(), rnd()] as const);
const fract = (v: number) => v - Math.floor(v), ease = (a: number, b: number, v: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const mix = (a: number[], b: number[], k: number) => `${Math.round(a[0] + (b[0] - a[0]) * k)},${Math.round(a[1] + (b[1] - a[1]) * k)},${Math.round(a[2] + (b[2] - a[2]) * k)}`;
/** From the outside of the flame (0) to its heart (1). */
const tone = (ink: number[][], h: number) => (h < 0.4 ? mix(ink[1], ink[0], h / 0.4) : h < 0.8 ? mix(ink[0], ink[2], (h - 0.4) / 0.4) : mix(ink[2], ink[3], (h - 0.8) / 0.2));
const rgb = (s: string): [number, number, number] => { const h = s.trim().replace("#", ""), f = h.length === 3 ? [...h].map((x) => x + x).join("") : h; return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) || 0) as [number, number, number]; };

function paint(l: Look) {
  const d = Math.min(devicePixelRatio || 1, 3), S = l.size, W = Math.round(S * ROOM * d), g = l.c.getContext("2d"); if (!g) return;
  if (l.c.width !== W) l.c.width = l.c.height = W;
  const m = MOOD[l.mood], T = t * m.pace, pad = (S * (ROOM - 1)) / 2;
  g.setTransform(d, 0, 0, d, pad * d, pad * d); g.clearRect(-pad, -pad, S * ROOM, S * ROOM);
  const X = S * 0.5, Y = S * 0.97, tall = S * (0.88 + m.heat * 0.12), sway = (k: number) => (Math.sin(k * 3.4 - T * 2.2) * 0.085 + Math.sin(k * 8.5 - T * 4.1) * 0.04) * k;
  // The body of the fire: what makes it a flame at 18 pixels. It gives way to the sparks as there's room for them. Its widest
  // part is low and it runs up to a point that leans with the draught.
  const solid = (S < 26 ? 0.95 : S < 40 ? 0.75 : 0.5) * (l.night ? 0.85 : 1), high = tall * (1 + 0.04 * Math.sin(T * 2.3));
  for (const [k, a] of [[1, solid * 0.8], [0.6, solid]] as const) {
    const grad = g.createLinearGradient(0, Y, 0, Y - high * k), side = (q: number) => 0.68 * k * q ** 0.42 * (1 - q) ** 0.95 * tall;
    grad.addColorStop(0, `rgba(${tone(l.ink, k < 1 ? (l.night ? 1 : 0.86) : 0.42)},${a})`); grad.addColorStop(0.5, `rgba(${tone(l.ink, k < 1 ? 0.7 : 0.3)},${a})`); grad.addColorStop(1, `rgba(${tone(l.ink, k < 1 ? 0.5 : 0.12)},${a * 0.35})`);
    g.fillStyle = grad; g.beginPath(); g.moveTo(X, Y);
    for (let q = 0; q <= 1.001; q += 0.04) g.lineTo(X + (sway(q * k) * tall) - side(Math.min(1, q)), Y - q * high * k);
    for (let q = 1; q >= 0; q -= 0.04) g.lineTo(X + (sway(q * k) * tall) + side(Math.max(0, q)), Y - q * high * k);
    g.fill();
  }
  if (l.night) g.globalCompositeOperation = "lighter";
  const dot = (x: number, y: number, q: number, c: string, a: number) => { g.fillStyle = `rgba(${c},${a})`; g.beginPath(); g.arc(x, y, q, 0, 6.283); g.fill(); };
  const n = Math.min(210, Math.round(20 + S * 3.2));
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = SEED[i], k = fract(a + T * (0.2 + b * 0.22) * (0.8 + m.heat * 0.5)), s = c * 2 - 1, edge = Math.sign(s) * Math.abs(s) ** 1.2;
    const show = ease(0, 0.08, k) * (1 - ease(0.72, 1, k)), hot = Math.min(1, Math.max(0, (1 - Math.abs(edge)) * (1.15 - k) * ((l.night ? 0.72 : 0.56) + m.heat * 0.5)));
    dot(X + (edge * 0.77 * k ** 0.4 * (1 - k) ** 0.92 + sway(k)) * tall, Y - k * tall * 1.04, Math.max(0.42, S * (0.013 + e * 0.017) * (1.35 - k * 0.7)), tone(l.ink, hot), show * (l.night ? 0.72 : 0.95));
  }
  // The sparks around it: up both sides and over the top, each at its own pace, twinkling.
  const loose = Math.round((S < 26 ? 7 : S < 40 ? 11 : 16) * m.loose);
  for (let i = 0; i < loose; i++) {
    const [a, b, c, e] = SEED[240 - i], k = fract(a + T * (0.1 + b * 0.11)), side = i % 2 ? 1 : -1, x = X + side * S * (0.3 + c * 0.34 - k * 0.14) + Math.sin(T * 1.3 + a * 50) * S * 0.05, y = Y - S * (0.06 + k * 1.22);
    const show = ease(0, 0.18, k) * (1 - ease(0.62, 1, k)) * (0.62 + 0.38 * Math.sin(T * 5 + e * 40)), q = Math.max(0.5, S * (0.016 + e * 0.016)), col = tone(l.ink, l.night ? 0.5 + e * 0.5 : 0.3 + e * 0.25);
    if (l.night) dot(x, y, q * 2.6, col, show * 0.16);
    dot(x, y, q, col, show);
  }
  g.globalCompositeOperation = "source-over"; l.at = t;
}

function show(m: Mark) {
  const l = looks.get(m.look); if (!l) return;
  if (l.at !== t) paint(l);
  if (m.c.width !== l.c.width) m.c.width = m.c.height = l.c.width;
  const g = m.c.getContext("2d"); if (!g) return;
  g.clearRect(0, 0, m.c.width, m.c.height); g.drawImage(l.c, 0, 0);
}
/** The mark's colours come from the page (light.css), so the same mark is copper on paper and lit on a dark stage. */
function read(m: Mark) {
  const css = getComputedStyle(m.c), ink = [1, 2, 3, 4].map((i) => css.getPropertyValue(`--flame-${i}`).trim()), night = css.getPropertyValue("--flame-night").trim() === "1";
  m.look = `${m.size}|${m.mood}|${night}|${ink.join()}`;
  if (!looks.has(m.look)) looks.set(m.look, { size: m.size, mood: m.mood, night, ink: ink.map(rgb), c: document.createElement("canvas"), at: -1 });
  show(m);
}
function prune() { const used = new Set([...marks.values()].map((m) => m.look)); for (const k of looks.keys()) if (!used.has(k)) looks.delete(k); }
function step(now: number) {
  raf = 0; const gone = now - last;
  if (gone >= 30) { last = now; t += Math.min(0.06, gone / 1000); for (const m of marks.values()) if (m.seen) show(m); }
  wake();
}
function wake() { if (!raf && !still && !document.hidden && [...marks.values()].some((m) => m.seen)) raf = requestAnimationFrame(step); }

/** Light a mark. Returns what puts it out. */
export function light(c: HTMLCanvasElement, size: number, mood: Mood): () => void {
  const quiet = matchMedia("(prefers-reduced-motion: reduce)");
  if (!io) {
    io = new IntersectionObserver((es) => { for (const e of es) { const m = marks.get(e.target as HTMLCanvasElement); if (m) m.seen = e.isIntersecting; } wake(); });
    mo = new MutationObserver(() => { for (const m of marks.values()) read(m); prune(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    document.addEventListener("visibilitychange", wake);
  }
  still = quiet.matches;
  const m: Mark = { c, size, mood, look: "", seen: false }; marks.set(c, m); read(m); io.observe(c);
  return () => { marks.delete(c); io?.unobserve(c); prune(); };
}
