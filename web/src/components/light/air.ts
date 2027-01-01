// What hangs in the air behind every page (2027-01-01): sparks at different distances from you. The far ones are small and sharp,
// the near ones a little larger and soft. By night they're embers; by day, dust in the sun. They rise slowly,
// shift a little as you scroll or move, and quicken when something is lit ("brazework:spark"). One small draw a frame.
const VS = `
attribute vec4 seed; uniform vec2 size, ptr; uniform float t, dpr, scroll, many; uniform mediump float night;
varying float soft, show, hot;
void main(){
  float near = pow(seed.z, 5.), rise = mix(.006, .02, seed.w)*(1. + near*1.6);
  float y = fract(seed.y + t*rise + scroll*mix(.05, .5, near)/size.y), x = fract(seed.x + sin(t*.11 + seed.w*40.)*.012);
  vec2 p = vec2(x, y) + ptr*mix(.002, .02, near);
  float side = smoothstep(.12, .5, abs(x - .5));
  float blink = .55 + .45*sin(t*(.5 + seed.w*1.4) + seed.x*60.);
  soft = smoothstep(.02, .5, near); hot = seed.w;
  show = step(seed.w*.999, many)*smoothstep(0., .1, y)*smoothstep(1., .55, y)*mix(.35, 1., side)*mix(blink, 1., soft)*mix(.85, mix(.7, .5, night), soft);
  gl_Position = vec4(p.x*2. - 1., p.y*2. - 1., 0., 1.);
  gl_PointSize = mix(1.5 + seed.w*1.9, 5. + seed.w*6., near)*dpr;
}`;
const FS = `
precision mediump float; varying float soft, show, hot; uniform mediump float night;
void main(){
  float r = length(gl_PointCoord - .5)*2., al = mix(smoothstep(1., .35, r), pow(max(0., 1. - r), 1.6), soft)*show;
  vec3 dust = mix(mix(vec3(.5,.27,.15), vec3(1.), step(.38, hot)), vec3(1.), soft), ember = mix(vec3(.82,.42,.2), vec3(1.,.84,.64), hot);
  gl_FragColor = vec4(mix(dust, ember, night)*al, al*(1. - night*.6));
}`;
export type Air = { stop: () => void };
export function startAir(c: HTMLCanvasElement, o: { still: boolean; isNight: () => boolean; quiet: () => boolean }): Air | null {
  const gl = c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [kind, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const MAX = 520, seed = new Float32Array(MAX * 4); let r = 23; for (let i = 0; i < seed.length; i++) seed[i] = (r = (r * 16807) % 2147483647) / 2147483647;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, seed, gl.STATIC_DRAW);
  const at = gl.getAttribLocation(prog, "seed"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n), U = { size: u("size"), ptr: u("ptr"), t: u("t"), dpr: u("dpr"), scroll: u("scroll"), many: u("many"), night: u("night") };
  let W = 1, H = 1, d = 1, t = 40, raf = 0, last = 0, dead = false, lit = 0, many = o.quiet() ? 0.75 : 1, sx = 0, sy = 0, night = o.isNight() ? 1 : 0;
  const ptr = { x: 0, y: 0 };
  const draw = () => {
    if (dead) return;
    gl.uniform2f(U.size, W, H); gl.uniform2f(U.ptr, sx, sy);
    for (const [k, v] of [["t", t], ["dpr", d], ["scroll", scrollY], ["many", Math.min(1, many + lit * 0.5)], ["night", night]] as const) gl.uniform1f(U[k], v);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, Math.min(MAX, Math.round((W * H) / 3200)));
  };
  // Half the screen's pace is plenty for something this slow, and it leaves the page its time.
  const step = (now: number) => {
    raf = 0; if (now - last > 30) { const dt = Math.min(0.06, (now - last) / 1000); last = now; lit *= Math.exp(-dt * 0.8); t += dt * (1 + lit * 9); sx += (ptr.x - sx) * dt * 2; sy += (ptr.y - sy) * dt * 2; many += ((o.quiet() ? 0.75 : 1) - many) * dt * 2; night += ((o.isNight() ? 1 : 0) - night) * Math.min(1, dt * 6); draw(); }
    wake();
  };
  const wake = () => { if (!raf && !o.still && !document.hidden && !dead) raf = requestAnimationFrame(step); };
  const size = () => { d = Math.min(devicePixelRatio || 1, 1.5); W = c.clientWidth || 1; H = c.clientHeight || 1; c.width = Math.round(W * d); c.height = Math.round(H * d); gl.viewport(0, 0, c.width, c.height); draw(); };
  const move = (e: PointerEvent) => { ptr.x = 0.5 - e.clientX / W; ptr.y = e.clientY / H - 0.5; }, spark = () => { lit = Math.min(1, lit + 1); wake(); }, lost = (e: Event) => { e.preventDefault(); dead = true; };
  const ro = new ResizeObserver(size), mo = new MutationObserver(() => { if (o.still) { night = o.isNight() ? 1 : 0; draw(); } });
  ro.observe(c); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  addEventListener("pointermove", move, { passive: true }); addEventListener("brazework:spark", spark); document.addEventListener("visibilitychange", wake); c.addEventListener("webglcontextlost", lost); wake();
  return { stop() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); removeEventListener("pointermove", move); removeEventListener("brazework:spark", spark); document.removeEventListener("visibilitychange", wake); c.removeEventListener("webglcontextlost", lost); } };
}
