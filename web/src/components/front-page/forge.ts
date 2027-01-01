// The homepage's fire (2027-01-01). One flame, and it makes the work: every spark is a small square of a real photo, still
// hot. They burn, climb, find their place and cool into the picture, so the finished photo isn't shown by the sparks, it is
// them. The pointer parts them and they close again; another picture is one more turn through the fire. The graphics card moves
// them, so the page's own work stays light. Positions are in device pixels, squares land on whole ones, and the photo is exact.
import { dark } from "@/components/front-page/sparks";

export type Box = { x: number; y: number; w: number; h: number };
type Opts = { /** Where the photo stands on the canvas, in css px. */ box: () => Box; radius: number; small: boolean };
export type Forge = { /** 1 makes the photo, 0 lets it burn. */ make: (to: number, secs?: number) => void; /** The next photo, through the fire. */ turn: (img: HTMLImageElement, at: readonly [number, number]) => void; feed: (n?: number) => void; /** A shower of sparks from one point, in css px. */ spit: (x: number, y: number) => void; /** How far it has come apart as the page leaves it, 0 to 1. */ leave: (n: number) => void; stop: () => void };

const VS = `
precision highp float;
attribute vec4 seed; attribute vec3 cell;
uniform vec2 size, ptr, src; uniform vec4 box, fitA, fitB; uniform vec2 grid; uniform float px, t, made, turn, leave, heat, tall, lean, dpr, push, tau, rad;
varying vec2 uvA, uvB, step2; varying vec4 at; varying float solid, hot, show, swap;
float sm(float v){ v = clamp(v, 0., 1.); return v*v*(3.-2.*v); }
void main(){
  vec2 home = box.xy + (cell.xy + .5)*px, in01 = (cell.xy + .5)/grid;
  // The flame, as Torch's is (sparks.ts): five tongues, each at its own pace.
  float l = fract(seed.x + t*(.2 + seed.y*.22)*(.8 + heat*.5)), s = seed.z*2.-1., k = fract(seed.w*7.31), away = step(.93, fract(seed.y*13.7));
  float g = floor(k*5.), lead = step(g, 1.5), up = mix(.5 + .12*sin(t*1.7 + g*2.1) + g*.03, 1. + .05*sin(t*2.3 + g), lead);
  float off = mix((g - 3.)*.2, (g - .5)*.05, lead), wide = 1.15*pow(l, .5)*pow(1.-l, 1.55)*mix(.3, .46, lead), edge = sign(s)*pow(abs(s), 1.35);
  float sway = (sin(l*4.2 - t*2.6 + g*1.9)*.11 + sin(l*8.5 - t*4.1 + g*3.3)*.045)*l + off*(1. - l*.55)*smoothstep(0., .3, l);
  vec2 foot = vec2(box.x + box.z*.5, box.y + box.w*1.02);
  vec2 fire = vec2(edge*wide + sway + lean*l*l*.5, -l*up*(.86 + heat*.22))*tall; fire += away*vec2(sin(t*1.3 + seed.x*50.)*.1, -l*.42)*tall*l;
  float burn = smoothstep(0., .06, l)*(1. - smoothstep(.5, 1., l)*mix(1., .55, away));
  float body = step(.9, fract(seed.z*17.3))*(1. - away);
  // Each goes when its turn comes: from the bottom of the picture up, a little out of step.
  float wait = (1. - in01.y)*.62 + seed.x*.38, m = sm(made*2.1 - wait*1.1), cool = sm(made*2.6 - 1.05 - wait*.55);
  // Off the top of the page it comes apart the other way, and the sparks go up.
  float gone = sm(leave*2. - in01.y*.7 - seed.x*.3);
  // Through the fire to the next picture: a wave from the left.
  float w = clamp(turn*1.9 - in01.x*.65 - seed.x*.25, 0., 1.), over = sin(w*3.1416); swap = step(.5, w);
  float mid = m*(1.-m)*4., a = seed.y*6.283 + t*1.2;
  vec2 p = mix(foot + fire, home, m);
  p += vec2(cos(a*1.3), sin(a))*mid*(20. + seed.x*110.)*dpr;
  p += over*vec2(sin(seed.z*40. + t)*46., -30. - seed.w*120.)*dpr;
  p += gone*vec2(sin(seed.z*30. + t*1.5)*70., -60. - seed.w*520.)*dpr;
  vec2 d = p - ptr; float far = length(d)/dpr, near = push*pow(max(0., 1. - far/96.), 1.6);
  p += d/max(length(d), 1.)*near*(26. + seed.x*52.)*dpr;
  float loose = clamp(1. - m + over*.9 + gone*1.4 + near*1.5, 0., 1.);
  solid = 1. - smoothstep(.0, .55, loose);
  hot = clamp(max(1. - cool, max(over*1.15, max(near*1.1, gone))), 0., 1.);
  float core = clamp((1.-abs(edge))*(1.2-l)*(.62+heat*.6), 0., 1.);
  at = vec4(in01, core, m);
  show = mix(burn*mix(.9, .09, body)*step(seed.w, .8), 1., smoothstep(.15, .6, m))*(1. - gone*gone);
  float spark = mix((1.2 + seed.y*2.2)*(1.35 - l*.7)*mix(1., 14., body), 1.6 + seed.y*1.6, smoothstep(0., .35, m))*dpr;
  float big = mix(spark, px, solid*solid);
  // Not part of the picture: embers that hang round it, and the shower where something is ticked.
  if (cell.z > .5) {
    solid = 0.; hot = 1.; at.zw = vec2(.2 + seed.w*.5, 0.);
    float e = fract(seed.x + t*(.045 + seed.y*.06)); p = vec2(box.x + box.z*(seed.z*1.24 - .12) + sin(t*.7 + seed.w*40. + e*6.)*16.*dpr, box.y + box.w*(1.05 - e*1.5)); show = smoothstep(0., .1, e)*pow(1. - e, 1.4)*(.55 + .45*sin(t*3. + seed.w*60.))*.8; big = (1.1 + seed.y*1.9)*dpr;
    if (cell.z > 1.5) { float q = tau*(1. + seed.y*.7), an = seed.x*6.283; p = src + vec2(cos(an)*(30. + seed.z*190.)*q, sin(an)*(30. + seed.w*130.)*q - 70.*q + 330.*q*q)*dpr; show = step(tau, 1.2)*pow(max(0., 1. - q*.95), 1.3); at.z = 1. - q; big = (1.3 + seed.y*1.6)*dpr; }
  }
  uvA = fitA.xy + in01*fitA.zw; uvB = fitB.xy + in01*fitB.zw; step2 = 1./grid;
  if (solid > .995) p = floor(p/1.) + vec2(.5*mod(px, 2.));
  gl_Position = vec4(p.x/size.x*2.-1., 1.-p.y/size.y*2., 0., 1.); gl_PointSize = big;
}`;
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D picA, picB; uniform vec4 fitA, fitB, box; uniform float rad, day;
varying vec2 uvA, uvB, step2; varying vec4 at; varying float solid, hot, show, swap;
void main(){
  vec2 c = (gl_PointCoord - .5)*solid; float r = length(gl_PointCoord - .5);
  vec3 pic = mix(texture2D(picA, uvA + c*step2*fitA.zw).rgb, texture2D(picB, uvB + c*step2*fitB.zw).rgb, swap);
  vec3 fire = mix(vec3(.9,.46,.2), vec3(1.,.95,.86), at.z), glow = mix(vec3(1.,.42,.12), vec3(1.,.9,.72), hot*.7 + at.z*.2);
  // Hot metal, cooling: white, then orange, then only the thing itself.
  vec3 col = mix(pic, glow*(.55 + .75*dot(pic, vec3(.33))) + pic*.25, smoothstep(0., 1., hot)*.92); col = mix(fire, col, smoothstep(.2, .9, at.w));
  // By day the sparks are deep metal, not light: iron, bronze, a little brass where it's hottest.
  vec3 metal = mix(mix(vec3(.13,.1,.09), vec3(.46,.25,.14), smoothstep(.1, .6, at.z)), vec3(.72,.52,.34), smoothstep(.6, 1., at.z));
  col = mix(col, mix(metal, mix(metal*.55 + pic*.4, pic, 1. - smoothstep(0., 1., hot)), smoothstep(.2, .9, at.w)), day);
  float al = mix(smoothstep(.5, .26, r), 1., smoothstep(.5, 1., solid))*show;
  if (solid > .5) { vec2 q = (at.xy + c*step2)*box.zw, n = min(q, box.zw - q); if (n.x < rad && n.y < rad) al *= 1. - smoothstep(rad - 1.2, rad + .2, length(vec2(rad) - n)); }
  gl_FragColor = vec4(col*al, al*mix(mix(.3, 1., day), 1., smoothstep(.3, .9, solid)));
}`;

export function createForge(c: HTMLCanvasElement, first: HTMLImageElement, focus: readonly [number, number], o: Opts): Forge | null {
  const gl = c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [kind, text] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(prog, s); }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const LOOSE = o.small ? 110 : 260, SPIT = 90;
  const buf = () => gl.createBuffer(), B1 = buf(), B2 = buf();
  const u = new Map<string, WebGLUniformLocation | null>(), U = (n: string) => { if (!u.has(n)) u.set(n, gl.getUniformLocation(prog, n)); return u.get(n)!; };
  const tex = [gl.createTexture(), gl.createTexture()], pics: { img: HTMLImageElement; at: readonly [number, number] }[] = [{ img: first, at: focus }, { img: first, at: focus }];
  const load = (i: number, img: HTMLImageElement, at: readonly [number, number]) => { pics[i] = { img, at }; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); };
  load(0, first, focus); load(1, first, focus);
  let W = 1, H = 1, d = 1, N = 0, cols = 1, rows = 1, px = 4, B: Box = { x: 0, y: 0, w: 1, h: 1 };
  let t = 9, made = 0, to = 0, pace = 1, turn = 0, turning = false, leave = 0, heat = 0.6, warm = 0.6, lean = 0, push = 0, tau = 9, raf = 0, last = 0, on = true, dead = false;
  const ptr = { x: -9999, y: -9999, in: 0 }, src = { x: 0, y: 0 }, ease = (v: number) => v * v * (3 - 2 * v);
  const fit = (i: number) => { const { img, at } = pics[i], ir = img.naturalWidth / img.naturalHeight, br = B.w / B.h, w = ir > br ? br / ir : 1, h = ir > br ? 1 : ir / br; return [(1 - w) * at[0], (1 - h) * at[1], w, h] as const; };
  const size = () => {
    d = Math.min(devicePixelRatio || 1, 2); W = Math.round((c.clientWidth || 1) * d); H = Math.round((c.clientHeight || 1) * d); c.width = W; c.height = H; gl.viewport(0, 0, W, H);
    const b = o.box(); px = Math.round((o.small ? 3.5 : 4) * d); cols = Math.max(1, Math.round((b.w * d) / px)); rows = Math.max(1, Math.round((b.h * d) / px)); B = { x: Math.round(b.x * d), y: Math.round(b.y * d), w: cols * px, h: rows * px };
    const grid = cols * rows, n = grid + LOOSE + SPIT, seed = new Float32Array(n * 4), cell = new Float32Array(n * 3); let r = 17;
    for (let i = 0; i < n * 4; i++) seed[i] = (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { if (i < grid) { cell[i * 3] = i % cols; cell[i * 3 + 1] = Math.floor(i / cols); } else cell[i * 3 + 2] = i < grid + LOOSE ? 1 : 2; }
    N = n;
    for (const [bf, name, k, data] of [[B1, "seed", 4, seed], [B2, "cell", 3, cell]] as const) { const at = gl.getAttribLocation(prog, name); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, k, gl.FLOAT, false, 0, 0); }
    draw();
  };
  const draw = () => {
    if (dead) return;
    gl.uniform2f(U("size"), W, H); gl.uniform2f(U("ptr"), ptr.x * d, ptr.y * d); gl.uniform2f(U("src"), src.x * d, src.y * d); gl.uniform2f(U("grid"), cols, rows); gl.uniform4f(U("box"), B.x, B.y, B.w, B.h);
    gl.uniform4f(U("fitA"), ...fit(0)); gl.uniform4f(U("fitB"), ...fit(1)); gl.uniform1i(U("picA"), 0); gl.uniform1i(U("picB"), 1);
    for (const [k, v] of [["px", px], ["t", t], ["made", made], ["turn", turn], ["leave", leave], ["heat", heat], ["tall", B.h * (o.small ? 1.25 : 1.34)], ["lean", lean], ["dpr", d], ["push", push], ["tau", tau], ["rad", o.radius * d], ["day", dark() ? 0 : 1]] as const) gl.uniform1f(U(k), v);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, N);
  };
  const step = (now: number) => {
    raf = 0; const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; tau += dt;
    made = to > made ? Math.min(to, made + dt / pace) : Math.max(to, made - dt / pace);
    if (turning) { turn = Math.min(1, turn + dt / 1.7); if (turn === 1) { load(0, pics[1].img, pics[1].at); turn = 0; turning = false; } }
    warm += (0.5 - warm) * dt * 0.7; heat += (warm - heat) * Math.min(1, dt * 5); push += (ptr.in - push) * Math.min(1, dt * 6);
    const cx = (B.x + B.w / 2) / d; lean += ((ptr.in ? Math.max(-1, Math.min(1, (cx - ptr.x) / 300)) * 0.6 : 0) - lean) * Math.min(1, dt * 3);
    draw(); wake();
  };
  const wake = () => { if (on && !raf && !document.hidden && !dead) { if (performance.now() - last > 200) last = performance.now(); raf = requestAnimationFrame(step); } };
  const move = (e: PointerEvent) => { if (e.pointerType === "touch") return; const q = c.getBoundingClientRect(); ptr.x = e.clientX - q.left; ptr.y = e.clientY - q.top; ptr.in = ptr.x > B.x / d - 60 && ptr.x < (B.x + B.w) / d + 60 && ptr.y > B.y / d - 60 && ptr.y < (B.y + B.h) / d + 60 ? 1 : 0; };
  const out = () => { ptr.in = 0; }, lost = (e: Event) => { e.preventDefault(); dead = true; delete c.parentElement?.dataset.live; };
  const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); });
  ro.observe(c); io.observe(c); addEventListener("pointermove", move, { passive: true }); document.documentElement.addEventListener("pointerleave", out); document.addEventListener("visibilitychange", wake); c.addEventListener("webglcontextlost", lost);
  size(); wake();
  return {
    make(n, secs = 2.6) { to = n; pace = secs; wake(); },
    turn(img, at) { if (turning) { load(0, pics[1].img, pics[1].at); } load(1, img, at); turn = 0; turning = true; warm = 1.2; wake(); },
    feed(n = 1) { warm = Math.min(1.5, warm + n); wake(); },
    spit(x, y) { src.x = x; src.y = y; tau = 0; wake(); },
    leave(n) { const v = ease(Math.min(1, Math.max(0, n))); if (v !== leave) { leave = v; wake(); } },
    stop() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener("pointermove", move); document.documentElement.removeEventListener("pointerleave", out); document.removeEventListener("visibilitychange", wake); c.removeEventListener("webglcontextlost", lost); },
  };
}
