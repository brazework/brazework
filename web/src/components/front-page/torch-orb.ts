// Torch's picture on the landing page (torch.tsx), drawn on a plain canvas: loose sparks of your work that fall into
// an orb, turn hot while it reads, fly out into a written page, and come back to the orb. By day they're ember on
// paper, by night light in the dark. `look` says where it all is; torch.tsx works that out from the scroll.

/** cx, cy: where the orb stands, in shares of the stage. gather: 0 loose, 1 orb. page: 1 is the written page. heat: 0 to 1. size: of the orb. */
export type OrbLook = { cx: number; cy: number; gather: number; page: number; heat: number; size: number };

const NIGHT = { ink: ["150 52 16", "214 88 32", "255 142 66", "255 200 140", "255 240 220"], mix: "lighter" as const, glow: "255 110 34", glow2: "190 50 12", power: 0.5 };
const DAY = { ink: ["222 160 124", "206 120 78", "184 86 44", "150 58 22", "108 36 12"], mix: "source-over" as const, glow: "255 158 88", glow2: "255 200 156", power: 0.6 };

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => v * v * (3 - 2 * v);

export function createOrb(c: HTMLCanvasElement, o: { look: () => OrbLook; small: boolean; still: boolean }) {
  const g = c.getContext("2d");
  if (!g) return null;
  const N = o.small ? 1500 : 2800;
  // Seeded, so it's the same picture every visit.
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const loose = new Float32Array(N * 3), orb = new Float32Array(N * 3), page = new Float32Array(N * 3), own = new Float32Array(N);
  const nests = o.small ? [[-0.8, 0.95], [0.85, 0.35], [-0.45, -1.05]] : [[-1.25, 0.95], [1.2, 0.35], [-0.85, -1.0]];
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.39996, deep = i % 5 ? 1 : 0.55 + rnd() * 0.4;
    orb.set([Math.cos(a) * r * deep, y * deep, Math.sin(a) * r * deep], i * 3);
    const n = nests[i % 3], q = rnd() * 6.283, w = Math.pow(rnd(), 0.7) * 0.95;
    loose.set([n[0] + Math.cos(q) * w, n[1] + Math.sin(q) * w * 0.7, (rnd() - 0.5) * 1.6], i * 3);
    // The page: the light gathers round its edge, thick at the paper and thinning out, with a little behind it.
    const edge = i % 4 !== 0, off = Math.pow(rnd(), 2.6) * 0.75, W = 1.2 + off, H = 0.86 + off;
    if (edge) { const t = rnd() * 4, s = (t % 1) * 2 - 1; page.set(t < 1 ? [s * W, H, 0] : t < 2 ? [W, s * H, 0] : t < 3 ? [s * W, -H, 0] : [-W, s * H, 0], i * 3); }
    else page.set([(rnd() * 2 - 1) * W, (rnd() * 2 - 1) * H, -0.25 - rnd() * 0.5], i * 3);
    own[i] = rnd();
  }
  let W = 1, H = 1, raf = 0, on = false, t = 0, last = 0;
  const draw = () => {
    const L = o.look(), K = document.documentElement.dataset.theme === "dark" ? NIGHT : DAY;
    const R = Math.min(W, H * 0.9) * (o.small ? 0.3 : 0.2) * L.size, mx = L.cx * W, my = L.cy * H;
    g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.globalCompositeOperation = K.mix;
    const reach = R * (2.3 + L.heat * 1.5), w = K.power * (0.3 + L.heat * 0.7) * (1 + 0.06 * Math.sin(t * 1.7)), warm = g.createRadialGradient(mx, my, 0, mx, my, reach);
    warm.addColorStop(0, `rgb(${K.glow} / ${w})`); warm.addColorStop(0.42, `rgb(${K.glow2} / ${w * 0.42})`); warm.addColorStop(1, `rgb(${K.glow2} / 0)`);
    g.fillStyle = warm; g.fillRect(0, 0, W, H);
    const spin = t * (0.22 + L.heat * 0.9), bands: number[][] = [[], [], [], [], []];
    for (let i = 0; i < N; i++) {
      const j = i * 3, k = own[i], late = (v: number) => ease(clamp(v * 1.6 - k * 0.6)), a = late(L.gather), b = late(L.page);
      // Each spark falls in on a curl, so they swirl into the orb rather than slide.
      const curl = (1 - a) * a * 5 + spin * a * (0.7 + k * 0.6), ca = Math.cos(curl), sa = Math.sin(curl), wob = 1 + L.heat * 0.07 * Math.sin(t * 5 + k * 40);
      let x = loose[j] + Math.sin(t * 0.5 + k * 30) * 0.06, y = loose[j + 1] + Math.cos(t * 0.45 + k * 22) * 0.06, z = loose[j + 2];
      const ox = orb[j] * ca + orb[j + 2] * sa, oz = orb[j + 2] * ca - orb[j] * sa;
      x += (ox * wob - x) * a; y += (orb[j + 1] * wob - y) * a; z += (oz * wob - z) * a;
      x += (page[j] * 1.06 - x) * b; y += (page[j + 1] * 1.06 - y) * b; z += (page[j + 2] - z) * b;
      const f = 3.6 / (3.6 - z), near = clamp((z + 1) / 2);
      const tone = Math.min(4, Math.floor((near * 0.62 + L.heat * 0.36 + k * 0.12) * 5));
      bands[tone].push(mx + x * R * f, my - y * R * f, (0.45 + near * 0.95) * f * (R / 170 + 0.3));
    }
    bands.forEach((p, i) => {
      g.fillStyle = `rgb(${K.ink[i]} / ${0.42 + i * 0.12})`; g.beginPath();
      for (let j = 0; j < p.length; j += 3) { g.moveTo(p[j] + p[j + 2], p[j + 1]); g.arc(p[j], p[j + 1], p[j + 2], 0, 6.2832); }
      g.fill();
    });
  };
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); W = c.clientWidth; H = c.clientHeight; c.width = Math.round(W * d); c.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0); draw(); };
  const loop = (now: number) => { raf = 0; t += Math.min(0.05, (now - last) / 1000); last = now; draw(); wake(); };
  const wake = () => { if (on && !raf && !o.still && !document.hidden) { if (performance.now() - last > 200) last = performance.now(); raf = requestAnimationFrame(loop); } };
  const ro = new ResizeObserver(size); ro.observe(c);
  const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); }); io.observe(c);
  const mo = new MutationObserver(draw); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  document.addEventListener("visibilitychange", wake);
  return () => { cancelAnimationFrame(raf); on = false; ro.disconnect(); io.disconnect(); mo.disconnect(); document.removeEventListener("visibilitychange", wake); };
}
