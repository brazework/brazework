// Torch's light on the homepage (2027-01-01): a few thousand sparks that burn as a flame, lean away from the pointer, and take
// any shape they're given: words, a signature, a line out to an opening. The graphics card moves them (one small shader), so the
// page's own work stays light; nothing here is a 3D model. By day it's ink on paper, by night it's light in the dark.
// Each spark knows one target at a time: where (x, y, in px from the flame's foot, y up), how held it is there (0 loose in the
// flame, 1 held), and its place in line, so a signature writes itself from left to right. Without WebGL there's simply no
// light: everything the scene says is ordinary HTML.
export type Shape = { at: Float32Array; /** They go in line order (a pen), not all at once. */ inLine?: boolean; /** They stream along it. */ flows?: boolean };
type Opts = { count: number; still: boolean; /** Where the flame's foot stands, and its height, in px. */ place: (w: number, h: number) => { x: number; y: number; tall: number }; /** Always lit as at night, for a stage that's dark by day too. */ night?: boolean; /** How big each spark is, 1 on a full stage. */ grain?: number; /** Loose sparks drift up the whole stage instead of burning as a flame. */ drift?: boolean };
export type Sparks = { to: (s: Shape | null) => void; feed: (n?: number) => void; stop: () => void };

const VS = `
attribute vec4 seed; attribute vec4 a; attribute vec4 b;
uniform vec2 size, foot, ptr; uniform float t, mixed, inLine, flows, heat, tall, lean, dpr, drift, push, held, grain, shade; uniform mediump float night;
varying float hot, show;
float sm(float v){ v = clamp(v, 0., 1.); return v*v*(3.-2.*v); }
void main(){
  float wait = mix(seed.w, b.w, inLine), m = sm(mixed*1.75 - wait*.75);
  // The flame: five tongues that lick at their own pace. Each spark rises, sways wider as it goes, and burns out at the tip;
  // a few get away and float on above it.
  float l = fract(seed.x + t*(.2 + seed.y*.22)*(.8 + heat*.5)), s = seed.z*2.-1., k = fract(seed.w*7.31), away = step(.93, fract(seed.y*13.7));
  float g = floor(k*5.), lead = step(g, 1.5), up = mix(.5 + .12*sin(t*1.7 + g*2.1) + g*.03, 1. + .05*sin(t*2.3 + g), lead);
  float off = mix((g - 3.)*.17, (g - .5)*.05, lead);
  float wide = 1.15*pow(l, .5)*pow(1.-l, 1.55)*mix(.26, .42, lead), edge = sign(s)*pow(abs(s), 1.35);
  float sway = (sin(l*4.2 - t*2.6 + g*1.9)*.11 + sin(l*8.5 - t*4.1 + g*3.3)*.045)*l + off*(1. - l*.55)*smoothstep(0., .3, l);
  vec2 fire = vec2(edge*wide + sway + lean*l*l*.55, l*up*(.86 + heat*.25))*tall;
  fire += away*vec2(sin(t*1.3 + seed.x*50.)*.09, l*.42)*tall*l;
  float fireShow = smoothstep(0., .06, l)*(1. - smoothstep(.5, 1., l)*mix(1., .55, away))*mix(1., .42, held);
  // One in nine is a soft, wide glow: the body of the fire.
  float body = step(.89, fract(seed.z*17.3))*(1. - away)*(1. - drift);
  // Or embers, rising wide from the foot and gone before the top.
  vec2 air = vec2(sign(s)*pow(abs(s), 1.5)*min(size.x*.5, 420.)*(.5 + l*.7) + sin(t*.5 + seed.y*30. + l*5.)*30., l*size.y*.95 - 20.);
  vec2 loose = mix(fire, air, drift); float looseShow = mix(fireShow, smoothstep(.1, .24, l)*pow(1. - l, 1.5)*mix(.5, .8, night), drift);
  vec3 goal = mix(a.xyz, b.xyz, m);
  vec2 p = loose*(1.-goal.z) + goal.xy;
  // Between shapes they swirl, so a word is blown together, not slid.
  float mid = m*(1.-m)*4.; float w = seed.y*6.283 + t;
  p += vec2(cos(w*1.3), sin(w))*mid*(18. + seed.x*70.);
  p += vec2(sin(t*1.9 + seed.x*40.), cos(t*1.6 + seed.y*40.))*goal.z*.7;
  vec2 q = vec2(foot.x + p.x, foot.y - p.y), d = q - ptr; float far = length(d);
  q += d/max(far, 1.)*push*pow(max(0., 1. - far/130.), 2.)*mix(70., 34., goal.z);
  float run = mix(1., .25 + .75*pow(.5 + .5*sin(b.w*26. - t*4.2), 2.), flows*goal.z);
  show = mix(looseShow*mix(1., .075, body), run, goal.z);
  hot = mix(clamp((1.-abs(edge))*(1.2-l)*(.62+heat*.6), 0., 1.), .12 + .5*mid + (1. - night)*(seed.y*.5 + .5*pow(max(0., sin(t*.9 + seed.x*6.283 + q.x*.012)), 8.)), goal.z);
  // By day it stands off the page: the same sparks once more first, soft and dark, a little down and to the right.
  q += shade*vec2(4., 8.)*mix(.6, 1., goal.z); show *= mix(1., mix(.13, .2, goal.z), shade);
  gl_Position = vec4(q.x/size.x*2.-1., 1.-q.y/size.y*2., 0., 1.);
  gl_PointSize = mix((1.2 + seed.y*2.2)*(1.35 - l*.75)*mix(1., 1.1, drift)*mix(1., 15., body), 1.55 + seed.y*.5, goal.z)*dpr*grain*(1. + shade*1.5);
}`;
const FS = `
precision mediump float; varying float hot, show; uniform mediump float night, shade2;
void main(){
  float r = length(gl_PointCoord - .5), al = smoothstep(.5, .28, r)*show;
  vec3 day = mix(mix(vec3(.14,.1,.085), vec3(.5,.26,.14), smoothstep(.08, .55, hot)), vec3(.78,.56,.36), smoothstep(.66, 1., hot)), dark = mix(vec3(.86,.5,.28), vec3(1.,.96,.9), hot);
  vec3 c = mix(day, dark, night); al *= mix(.95, .8, night); if (shade2 > .5) { c = vec3(.16,.12,.1); al = smoothstep(.5, 0., r)*show; }
  gl_FragColor = vec4(c*al, al*(1. - night*.75));
}`;

/** Whether the page is in its dark theme now. */
export const dark = () => { const t = document.documentElement.dataset.theme; return t === "dark" || (t !== "light" && matchMedia("(prefers-color-scheme: dark)").matches); };

export function createSparks(c: HTMLCanvasElement, o: Opts): Sparks | null {
  const gl = c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [kind, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const N = o.count, seed = new Float32Array(N * 4);
  let r = 11; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N * 4; i++) seed[i] = rnd();
  const from = new Float32Array(N * 4), goal = new Float32Array(N * 4), none = new Float32Array(N * 4);
  const buf = (name: string, data: Float32Array) => { const b = gl.createBuffer()!, at = gl.getAttribLocation(prog, name); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 0, 0); return b; };
  buf("seed", seed); const A = buf("a", from), B = buf("b", goal);
  const names = ["size", "foot", "ptr", "t", "mixed", "inLine", "flows", "heat", "tall", "lean", "dpr", "drift", "push", "held", "night", "grain", "shade", "shade2"] as const;
  const u = Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(prog, n)])) as Record<(typeof names)[number], WebGLUniformLocation | null>;
  let W = 1, H = 1, d = 1, t = 8, mixed = 1, heat = 0.25, warm = 0.25, lean = 0, push = 0, inLine = 0, flows = 0, held = 0, holds = 0, raf = 0, last = 0, on = false, dead = false;
  const ptr = { x: -999, y: -999, in: 0, v: 0 }, sm = (v: number) => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
  const draw = () => {
    if (dead) return;
    const f = o.place(W, H);
    gl.uniform2f(u.size, W, H); gl.uniform2f(u.foot, f.x, f.y); gl.uniform2f(u.ptr, ptr.x, ptr.y);
    for (const [k, v] of [["t", t], ["mixed", mixed], ["inLine", inLine], ["flows", flows], ["heat", heat], ["tall", f.tall], ["lean", lean], ["dpr", d], ["drift", o.drift ? 1 : 0], ["push", push], ["held", held], ["grain", o.grain ?? 1], ["night", o.night || dark() ? 1 : 0]] as const) gl.uniform1f(u[k], v);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const s of o.night || dark() ? [0] : [1, 0]) { gl.uniform1f(u.shade, s); gl.uniform1f(u.shade2, s); gl.drawArrays(gl.POINTS, 0, N); }
  };
  const step = (now: number) => {
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    mixed = Math.min(1, mixed + dt / (inLine ? 2 : 1.25)); warm += (0.25 - warm) * dt * 0.7; heat += (warm - heat) * Math.min(1, dt * 5); held += (holds - held) * Math.min(1, dt * 2.5);
    const f = o.place(W, H), near = ptr.in * Math.max(0, 1 - Math.hypot(ptr.x - f.x, ptr.y - (f.y - f.tall * 0.5)) / (f.tall * 1.1));
    lean += ((ptr.x > f.x ? -1 : 1) * near * 0.9 + ptr.v * 0.25 - lean) * Math.min(1, dt * 3.5); ptr.v *= 1 - Math.min(1, dt * 3); push += (ptr.in - push) * Math.min(1, dt * 7);
    draw(); wake();
  };
  const wake = () => { if (on && !raf && !o.still && !document.hidden && !dead) { if (performance.now() - last > 200) last = performance.now(); raf = requestAnimationFrame(step); } };
  const size = () => { d = Math.min(devicePixelRatio || 1, 2); W = c.clientWidth || 1; H = c.clientHeight || 1; c.width = Math.round(W * d); c.height = Math.round(H * d); gl.viewport(0, 0, c.width, c.height); draw(); };
  const move = (e: PointerEvent) => { const q = c.getBoundingClientRect(), x = e.clientX - q.left; ptr.v = Math.max(-1, Math.min(1, ptr.v + (x - ptr.x) / 400 * ptr.in)); ptr.x = x; ptr.y = e.clientY - q.top; ptr.in = ptr.y > 0 && ptr.y < H ? 1 : 0; };
  const off = () => { ptr.in = 0; }, lost = (e: Event) => { e.preventDefault(); dead = true; };
  const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); }), mo = new MutationObserver(draw);
  ro.observe(c); io.observe(c); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  addEventListener("pointermove", move, { passive: true }); document.documentElement.addEventListener("pointerleave", off); document.addEventListener("visibilitychange", wake); c.addEventListener("webglcontextlost", lost);
  return {
    to(s) {
      // Wherever each spark is now is where it leaves from, so a change halfway through never jumps.
      for (let i = 0; i < N; i++) { const j = i * 4, m = sm(mixed * 1.75 - (seed[j + 3] * (1 - inLine) + goal[j + 3] * inLine) * 0.75); for (let k = 0; k < 3; k++) from[j + k] += (goal[j + k] - from[j + k]) * m; }
      goal.set(s && s.at.length === N * 4 ? s.at : none); inLine = s?.inLine ? 1 : 0; flows = s?.flows ? 1 : 0; holds = s ? 1 : 0; mixed = o.still ? 1 : 0; if (o.still) held = holds;
      gl.bindBuffer(gl.ARRAY_BUFFER, A); gl.bufferSubData(gl.ARRAY_BUFFER, 0, from); gl.bindBuffer(gl.ARRAY_BUFFER, B); gl.bufferSubData(gl.ARRAY_BUFFER, 0, goal);
      draw(); wake();
    },
    feed(n = 1) { warm = Math.min(1.3, warm + n); wake(); },
    stop() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); mo.disconnect(); removeEventListener("pointermove", move); document.documentElement.removeEventListener("pointerleave", off); document.removeEventListener("visibilitychange", wake); c.removeEventListener("webglcontextlost", lost); },
  };
}

// ---------- Shapes. `share` of the sparks go; the rest keep burning. All in px from the flame's foot, y up. ----------
const pack = (N: number, share: number, pick: (k: number) => [number, number, number]): Float32Array => {
  const at = new Float32Array(N * 4);
  for (let i = 0; i < N * share; i++) { const [x, y, line] = pick(Math.random()); at.set([x, y, 1, line], i * 4); }
  return at;
};
/** The dark pixels of something drawn, as places to stand. */
const dots = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void): [number, number][] => {
  const k = document.createElement("canvas"); k.width = Math.max(1, Math.round(w)); k.height = Math.max(1, Math.round(h));
  const g = k.getContext("2d", { willReadFrequently: true }); if (!g) return [];
  paint(g);
  const px = g.getImageData(0, 0, k.width, k.height).data, out: [number, number][] = [];
  for (let y = 0; y < k.height; y++) for (let x = 0; x < k.width; x++) if (px[(y * k.width + x) * 4 + 3] > 130) out.push([x, y]);
  return out;
};
const standOn = (N: number, share: number, all: [number, number][], dx: number, dy: number, w: number) => pack(N, all.length ? share : 0, (k) => { const [x, y] = all[Math.floor(k * all.length)]; return [x + Math.random() + dx, dy - y - Math.random(), x / w]; });

/** Words, set in lines no wider than `wide`, centred on (x, y). */
export function wordsShape(N: number, text: string, font: (px: number) => string, o: { x: number; y: number; wide: number; px: number; lines?: number; share?: number; pen?: boolean }): Shape {
  const g = document.createElement("canvas").getContext("2d")!; let px = o.px, rows: string[] = [];
  const set = () => { g.font = font(px); rows = [""]; for (const word of text.split(/\s+/)) { const now = rows[rows.length - 1], next = now ? `${now} ${word}` : word; if (g.measureText(next).width <= o.wide || !now) rows[rows.length - 1] = next; else rows.push(word); } };
  set(); while ((rows.length > (o.lines ?? 3) || rows.some((w) => g.measureText(w).width > o.wide)) && px > 15) { px *= 0.93; set(); }
  // Even lines: as narrow as they'll go without taking another, so no word is left alone at the end.
  const many = rows.length; let even = rows, fit = o.wide; while (fit > o.wide * 0.45) { fit -= 8; const keep: string[] = [""]; for (const word of text.split(/\s+/)) { const now = keep[keep.length - 1], next = now ? `${now} ${word}` : word; if (g.measureText(next).width <= fit || !now) keep[keep.length - 1] = next; else keep.push(word); } if (keep.length > many || keep.some((w) => g.measureText(w).width > fit)) break; even = keep; }
  rows = even;
  const high = px * 1.14, w = o.wide + px, h = high * rows.length + px * 0.6;
  const all = dots(w, h, (k) => { k.font = font(px); k.textAlign = "center"; k.textBaseline = "alphabetic"; rows.forEach((row, i) => k.fillText(row, w / 2, px + i * high)); });
  return { at: standOn(N, o.share ?? 0.8, all, o.x - w / 2, o.y + h / 2, w), inLine: o.pen };
}
/** Paths out to places, for sparks to run along. */
export function pathsShape(N: number, ends: { x: number; y: number }[], o: { from: { x: number; y: number }; share?: number }): Shape {
  return { flows: true, at: pack(N, ends.length ? o.share ?? 0.45 : 0, (k) => { const i = Math.floor(k * ends.length) % ends.length, e = ends[i], s = Math.random(), q = 1 - s, cx = o.from.x + (e.x - o.from.x) * 0.18, cy = e.y; const wob = (Math.random() - 0.5) * 5 * (1 - s * 0.6); return [q * q * o.from.x + 2 * q * s * cx + s * s * e.x + wob, q * q * o.from.y + 2 * q * s * cy + s * s * e.y + wob, s]; }) };
}
/** A written page: its edge, and the lines on it. */
export function pageShape(N: number, o: { x: number; y: number; w: number; h: number; share?: number }): Shape {
  const all = dots(o.w, o.h, (g) => { g.lineWidth = 3; g.strokeRect(2, 2, o.w - 4, o.h - 4); [0.72, 0.5, 0, 0.8, 0.84, 0.76, 0.4].forEach((k, i) => { if (k) g.fillRect(o.w * 0.1, o.h * (0.13 + i * 0.115), o.w * k, i < 2 ? o.h * 0.045 : o.h * 0.018); }); });
  return { at: standOn(N, o.share ?? 0.72, all, o.x - o.w / 2, o.y + o.h / 2, o.w) };
}
/** People round a table. */
export function peopleShape(N: number, o: { x: number; y: number; r: number; share?: number }): Shape {
  const s = o.r * 2.5, all = dots(s, s, (g) => { g.lineWidth = 2.5; for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283 - 1.57, x = s / 2 + Math.cos(a) * o.r, y = s / 2 + Math.sin(a) * o.r, k = o.r * 0.2; g.beginPath(); g.arc(x, y - k * 0.45, k * 0.55, 0, 7); g.fill(); g.beginPath(); g.arc(x, y + k * 1.05, k * 0.95, Math.PI, 0); g.fill(); } g.beginPath(); g.arc(s / 2, s / 2, o.r * 0.52, 0, 7); g.stroke(); });
  return { at: standOn(N, o.share ?? 0.7, all, o.x - s / 2, o.y + s / 2, s) };
}
/** The very letters of an element, where they stand on the canvas. */
export function lettersOf(N: number, el: HTMLElement, c: HTMLCanvasElement, foot: { x: number; y: number }, share = 0.9): Shape {
  const box = c.getBoundingClientRect(), css = getComputedStyle(el), node = el.firstChild;
  if (!(node instanceof Text)) return { at: new Float32Array(N * 4) };
  const all = dots(box.width, box.height, (g) => {
    g.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`; if ("letterSpacing" in g) g.letterSpacing = css.letterSpacing === "normal" ? "0px" : css.letterSpacing;
    for (const m of node.data.matchAll(/\S+/g)) { const q = document.createRange(); q.setStart(node, m.index); q.setEnd(node, m.index + m[0].length); const b = q.getBoundingClientRect(), k = g.measureText(m[0]); g.fillText(m[0], b.left - box.left, b.top - box.top + (b.height - k.fontBoundingBoxAscent - k.fontBoundingBoxDescent) / 2 + k.fontBoundingBoxAscent); }
  });
  return { at: standOn(N, share, all, -foot.x, foot.y, box.width) };
}
