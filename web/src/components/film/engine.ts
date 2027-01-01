import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";
import { buildModel, type BuildId } from "@/components/landing/cad/models";
import { brainPoints, clamp, ease, PLACES_LIT, type Look } from "@/lib/film";

// The forge's stage: one of the site's real 3D builds (landing/cad/models.ts), shown as a glowing drawing,
// as hot pieces, as the finished machine, and as the points of light that become the brain. It draws
// whatever look the scroll asks for (lib/film.ts lookAt), only while it's on screen. Loaded on demand
// (film.tsx), so the words paint first and a page without a film never downloads three.js.

export type Place = (id: string, x: number, y: number, show: number, right: boolean) => void;
export type FilmLab = { light(place: number): void; wake(): void; dispose(): void };

const HEAT = [0x000000, 0x2e0601, 0x8f1802, 0xe03c05, 0xff6a16].map((c) => new THREE.Color(c));
// What a white-hot part looks like under the lamp: it keeps its shading, so it reads as metal and not as paint.
const GLOW = new THREE.Color(0.62, 0.16, 0.035);
function hot(h: number, out: THREE.Color) {
  const v = clamp(h) * (HEAT.length - 1), i = Math.min(HEAT.length - 2, Math.floor(v));
  return out.copy(HEAT[i]).lerp(HEAT[i + 1], v - i);
}
const rand = (i: number) => { const v = Math.sin(i * 91.7 + 47.3) * 43758.5453; return v - Math.floor(v); };

function softDot() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d")!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,140,60,.9)"); r.addColorStop(0.3, "rgba(240,86,20,.36)"); r.addColorStop(0.65, "rgba(180,46,8,.09)"); r.addColorStop(1, "rgba(150,40,8,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** The soft shadow a machine throws on paper. */
function shadowDot() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d")!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(74,38,18,.42)"); r.addColorStop(0.4, "rgba(110,58,28,.2)"); r.addColorStop(0.75, "rgba(150,84,44,.05)"); r.addColorStop(1, "rgba(150,84,44,0)");
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Builds that lie flat take more of the stage's width, so the camera stands further back.
const WIDE: Partial<Record<BuildId, number>> = { rover: 1.3, cluster: 1.34, bridge: 1.3, nn: 1.5, fsae: 1.24, pcb: 1.18, drone: 1.16, avionics: 1.12 };

// `moves`: a part the build itself turns or slides (a gear, a propeller), so its place is read fresh each frame.
type Part = { m: THREE.Mesh; moves: boolean; at: THREE.Vector3; out: THREE.Vector3; q: THREE.Quaternion; spun: THREE.Quaternion; order: number; seed: number; mats: THREE.MeshStandardMaterial[]; glow: { c: THREE.Color; i: number; o: number; base: THREE.Color; env: number }[]; lines?: THREE.LineBasicMaterial };

export function createFilm(host: HTMLElement, opts: { build: BuildId; look: () => Look; place: Place; still: boolean; small: boolean; brain: boolean; twin?: boolean; night: () => boolean }): FilmLab {
  const { small, still } = opts;
  const renderer = new THREE.WebGLRenderer({ antialias: !small, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { display: "block", width: "100%", height: "100%" });
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.34;
  // Lit as in a workshop at night: a hard lamp overhead, the fire from below, a cool edge from behind.
  const lamp = new THREE.DirectionalLight(0xfff1e2, 2.1); lamp.position.set(3, 6, 4.5); scene.add(lamp);
  const edge = new THREE.DirectionalLight(0x9fb8d8, 1.5); edge.position.set(-5, 3, -5); scene.add(edge);
  const fire = new THREE.PointLight(0xff7a2a, 0, 0, 1.4); scene.add(fire);

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  const world = new THREE.Group(); scene.add(world);
  // Two of the same machine, side by side: each turns where it stands, and the camera stays put.
  const mine = new THREE.Group(), theirs = new THREE.Group(); world.add(mine, theirs);

  // ---- The machine ----
  const built = buildModel(opts.build);
  mine.add(built.root);
  built.animate(0);
  built.root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(built.root), ball = box.getBoundingSphere(new THREE.Sphere());
  const radius = ball.radius * (built.room ?? 1);
  built.root.position.sub(ball.center);
  built.root.updateMatrixWorld(true);
  const low = box.min.y - ball.center.y, tall = box.max.y - box.min.y || 1;

  const base = new THREE.Vector3(), baseQ = new THREE.Quaternion();
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), col = new THREE.Color();
  const take = (root: THREE.Object3D) => {
  const parts: Part[] = [], found: THREE.Mesh[] = [];
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) found.push(o as THREE.Mesh); });
  found.forEach((m, i) => {
    const many = (m as unknown as THREE.InstancedMesh).isInstancedMesh;
    const src = Array.isArray(m.material) ? m.material : [m.material];
    const mats = src.map((x) => x.clone() as THREE.MeshStandardMaterial);
    m.material = Array.isArray(m.material) ? mats : mats[0];
    if (many) (m as unknown as THREE.InstancedMesh).computeBoundingSphere(); else m.geometry.computeBoundingSphere();
    const s = (many ? (m as unknown as THREE.InstancedMesh).boundingSphere : m.geometry.boundingSphere)!;
    const mid = v.copy(s.center).applyMatrix4(m.matrixWorld).clone();
    const away = mid.clone().multiplyScalar(0.62).add(new THREE.Vector3(rand(i) - 0.5, (rand(i + 9) - 0.5) * 0.8, rand(i + 21) - 0.5).multiplyScalar(radius * 0.72));
    m.parent!.getWorldQuaternion(q).invert();
    const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler((rand(i + 3) - 0.5) * 1.5, (rand(i + 5) - 0.5) * 1.8, (rand(i + 7) - 0.5) * 1.5));
    const part: Part = { m, moves: false, at: m.position.clone(), out: away.applyQuaternion(q), q: m.quaternion.clone(), spun: m.quaternion.clone().multiply(spin), order: clamp((mid.y - low) / tall), seed: rand(i + 13), mats, glow: mats.map((x) => ({ c: (x.emissive ?? new THREE.Color(0)).clone(), i: x.emissiveIntensity ?? 0, o: x.opacity, base: (x.color ?? new THREE.Color(1, 1, 1)).clone(), env: x.envMapIntensity ?? 1 })) };
    if (!many && !m.userData.plain) {
      part.lines = new THREE.LineBasicMaterial({ color: 0xffa263, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 26), part.lines);
      l.renderOrder = 3; m.add(l);
    }
    parts.push(part);
  });
  return parts;
  };
  const parts = take(built.root);
  const other = opts.twin ? buildModel(opts.build) : null;
  if (other) { theirs.add(other.root); other.animate(0); other.root.position.copy(built.root.position); other.root.updateMatrixWorld(true); }
  const copies = [{ parts, group: mine, claim: false }, ...(other ? [{ parts: take(other.root), group: theirs, claim: true }] : [])];
  built.animate(1.37);
  for (const p of parts) p.moves = p.m.position.distanceTo(p.at) > 1e-5 || p.m.quaternion.angleTo(p.q) > 1e-4;
  built.animate(0);
  built.root.updateMatrixWorld(true);
  copies.forEach((c) => c.parts.forEach((p, i) => { p.moves = parts[i].moves; }));

  // ---- The fire's light on the floor, and its glow behind the metal ----
  const dot = softDot();
  const floorMat = new THREE.MeshBasicMaterial({ map: dot, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(radius * 4.6, radius * 4.6), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.y = low; world.add(floor);
  const haloMat = new THREE.SpriteMaterial({ map: dot, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false });
  const halo = new THREE.Sprite(haloMat); halo.scale.setScalar(radius * 4.4); halo.renderOrder = -1; scene.add(halo);

  // ---- Sparks: thrown from the joints, falling ----
  const SPARKS = small ? 90 : 190;
  const sGeo = new THREE.BufferGeometry(), sSeed = new Float32Array(SPARKS * 4);
  for (let i = 0; i < SPARKS * 4; i++) sSeed[i] = rand(i * 1.3 + 2);
  sGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
  sGeo.setAttribute("aSeed", new THREE.BufferAttribute(sSeed, 4));
  const sMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uOn: { value: 0 }, uDay: { value: 0 }, uR: { value: radius }, uPx: { value: 1 } },
    vertexShader: `attribute vec4 aSeed; uniform float uT, uR, uPx; varying float vL;
      void main(){ float l = fract(uT*(.32+aSeed.x*.5)+aSeed.y); float a = aSeed.z*6.2832; float s = .35+aSeed.w*1.1;
        vec3 o = vec3(cos(a*3.)*.16, (floor(aSeed.w*4.)/4.-.35)*1.2, sin(a*3.)*.16)*uR;
        vec3 p = o + vec3(cos(a)*s, 1.05+aSeed.x*1.1, sin(a)*s)*l*uR*.85 - vec3(0.,2.5,0.)*l*l*uR*.85;
        vL = 1.-l; vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = uPx*(1.2+aSeed.x*2.6)*(.4+vL)*uR/-mv.z*9.; }`,
    fragmentShader: `uniform float uOn, uDay; varying float vL; void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,.0,d); gl_FragColor = vec4(mix(mix(vec3(1.,.32,.06), vec3(1.,.86,.58), vL), mix(vec3(.72,.2,.03), vec3(1.,.5,.12), vL), uDay), a*uOn*smoothstep(0.,.25,vL)); }`,
  });
  const sparks = new THREE.Points(sGeo, sMat); sparks.frustumCulled = false; world.add(sparks);

  // ---- The light it becomes ----
  let dustMat: THREE.ShaderMaterial | null = null, webMat: THREE.LineBasicMaterial | null = null;
  const lit = PLACES_LIT.map(([x, y, z]) => new THREE.Vector3(x, y, z).multiplyScalar(radius * 0.92));
  const brain = new THREE.Group(); world.add(brain);
  if (opts.brain) {
    const N = small ? 1500 : 3000, to = brainPoints(N), from = new Float32Array(N * 3), seed = new Float32Array(N), group = new Float32Array(N);
    const solid = parts.filter((p) => !(p.m as unknown as THREE.InstancedMesh).isInstancedMesh);
    const weights = solid.map((p) => p.m.geometry.boundingSphere!.radius ** 2), total = weights.reduce((a, b) => a + b, 0);
    const samplers = solid.map((p) => new MeshSurfaceSampler(p.m).build());
    let k = 0;
    solid.forEach((p, i) => {
      const n = i === solid.length - 1 ? N - k : Math.min(N - k, Math.round((weights[i] / total) * N));
      for (let j = 0; j < n; j++, k++) { samplers[i].sample(v); v.applyMatrix4(p.m.matrixWorld); from.set([v.x, v.y, v.z], k * 3); }
    });
    const R = radius * 0.92;
    for (let i = 0; i < N; i++) {
      for (let c = 0; c < 3; c++) to[i * 3 + c] *= R;
      seed[i] = rand(i * 3.7);
      v.fromArray(to, i * 3);
      group[i] = -1;
      lit.forEach((l, g) => { if (v.distanceTo(l) < R * 0.3) group[i] = g; });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(from, 3));
    g.setAttribute("aTo", new THREE.BufferAttribute(to, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    g.setAttribute("aGroup", new THREE.BufferAttribute(group, 1));
    dustMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uMix: { value: 0 }, uT: { value: 0 }, uPx: { value: 1 }, uR: { value: radius }, uDay: { value: 0 }, uLit: { value: -2 }, uAmt: { value: 0 } },
      vertexShader: `attribute vec3 aTo; attribute float aSeed, aGroup; uniform float uMix,uT,uPx,uR,uLit,uAmt,uDay; varying float vA, vL;
        void main(){ float m = clamp(uMix*1.7-aSeed*.7,0.,1.); m = m*m*(3.-2.*m);
          float a = aSeed*43.; vec3 swirl = vec3(cos(a), sin(a*1.7), sin(a))*sin(m*3.1416)*uR*(.25+aSeed*.55);
          vec3 p = mix(position, aTo, m)+swirl; p += normalize(aTo+.001)*sin(uT*1.1+aSeed*30.)*.006*uR*m;
          vL = (1.-step(.5, abs(aGroup-uLit)))*uAmt; float tw = .55+.45*sin(uT*(.7+aSeed)+aSeed*50.);
          vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv;
          gl_PointSize = uPx*(1.1+aSeed*1.7+vL*2.6)*(1.+uDay*.3)*uR/-mv.z*11.;
          float back = smoothstep(uR*1.1,-uR*.7, -(modelMatrix*vec4(p,1.)).z);
          vA = smoothstep(0.,.12,uMix)*mix(.95, mix(.2,.78,back)*tw, m)*(1.-uAmt*.55*(1.-vL))+vL*.6; }`,
      fragmentShader: `uniform float uDay; varying float vA, vL; void main(){ float d = length(gl_PointCoord-.5); float a = smoothstep(.5,.06,d); gl_FragColor = vec4(mix(mix(vec3(.94,.5,.26), vec3(1.,.9,.68), vL), mix(vec3(.54,.17,.04), vec3(.9,.3,.02), vL), uDay), a*min(1.,vA*(1.+uDay*.8))); }`,
    });
    const pts = new THREE.Points(g, dustMat); pts.frustumCulled = false; brain.add(pts);
    // The web between neighbours, faint: it holds the shape together once the light has settled.
    const M = Math.min(N, 760), pos: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < M; i++) { let n = 0; a.fromArray(to, i * 3); for (let j = i + 1; j < M && n < 3; j++) { b.fromArray(to, j * 3); if (a.distanceTo(b) < R * 0.155) { pos.push(a.x, a.y, a.z, b.x, b.y, b.z); n++; } } }
    const w = new THREE.BufferGeometry(); w.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    webMat = new THREE.LineBasicMaterial({ color: 0xe8803f, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    brain.add(new THREE.LineSegments(w, webMat));
  }

  // ---- The size of the stage ----
  let W = 1, H = 1;
  // By night light is added to the dark. On paper there is nothing to add it to, so the same fire is laid on as
  // colour: deeper sparks and dust, the drawing in copper, and a soft shadow where the glow on the floor was.
  let night = true;
  const shade = shadowDot();
  const dayNight = () => {
    night = opts.night();
    const mix = night ? THREE.AdditiveBlending : THREE.NormalBlending;
    for (const m of [floorMat, haloMat, sMat, dustMat, webMat]) if (m) { m.blending = mix; m.needsUpdate = true; }
    for (const c of copies) for (const p of c.parts) if (p.lines) { p.lines.blending = mix; p.lines.color.set(night ? 0xffa263 : 0xb4501c); p.lines.needsUpdate = true; }
    floorMat.map = night ? dot : shade;
    webMat?.color.set(night ? 0xe8803f : 0x98401a);
    sMat.uniforms.uDay.value = night ? 0 : 1; if (dustMat) dustMat.uniforms.uDay.value = night ? 0 : 1;
    scene.environmentIntensity = night ? 0.34 : 0.62; lamp.intensity = night ? 2.1 : 2.9; renderer.toneMappingExposure = night ? 1.12 : 1.04;
  };
  const resize = () => {
    W = Math.max(1, host.clientWidth); H = Math.max(1, host.clientHeight);
    renderer.setSize(W, H, false); camera.aspect = W / H;
    const px = renderer.getPixelRatio() * (H / 900);
    sMat.uniforms.uPx.value = px; if (dustMat) dustMat.uniforms.uPx.value = px;
    wake();
  };

  // A little of the visitor's own movement: the camera leans toward the pointer.
  let px = 0, py = 0, lx = 0, ly = 0;
  const lean = (e: PointerEvent) => { if (e.pointerType === "mouse") { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; } };
  if (!still) addEventListener("pointermove", lean, { passive: true });

  let t = 0, run = 0, amt = 0, chosen = -2, last = performance.now(), raf = 0, on = false;
  function frame(dt: number) {
    const L = opts.look();
    t += dt;
    const whole = 1 - L.explode;
    run += dt * clamp((whole - 0.985) / 0.015) * (1 - L.dust);
    // A machine that turns to light goes back to the pose its light was measured in, so nothing jumps.
    built.animate(opts.brain ? 2.6 * Math.sin(run * 0.34) * (1 - ease(clamp(L.dust * 8))) : run);
    other?.animate(run);
    const spin = (built.theta ?? 0.6) * (1 - L.dust) + L.turn;
    for (const { parts, group, claim } of copies) {
    // The one that was only a claim: it never comes apart, because there is nothing in it.
    const seenMetal = L.solid * (1 - ease(clamp(L.dust * 3.2))) * (claim ? 1 - ease(L.hollow) : 1);
    const outline = claim ? Math.max(L.draw * (1 - L.hollow), L.hollow * 0.42) : L.draw, warm = claim ? L.heat * (1 - L.hollow) : L.heat;
    group.position.x = other ? (claim ? 1 : -1) * L.apart * radius : 0;
    group.rotation.y = other ? -spin : 0;
    for (const p of parts) {
      // From the ground up: what's lowest arrives first.
      const e = claim ? 0 : 1 - ease(clamp(whole * 1.7 - p.order * 0.7)), float = Math.sin(t * 0.6 + p.seed * 20) * 0.02 * radius * e;
      base.copy(p.moves ? p.m.position : p.at); baseQ.copy(p.moves ? p.m.quaternion : p.q);
      p.m.position.copy(base).addScaledVector(p.out, e); p.m.position.y += float;
      p.m.quaternion.slerpQuaternions(baseQ, p.spun, e);
      const h = clamp(warm * (1.25 - p.order * 0.35 + (p.seed - 0.5) * 0.2));
      p.mats.forEach((m, i) => {
        const g = p.glow[i], clear = seenMetal * g.o;
        m.visible = clear > 0.01;
        m.transparent = clear < 0.995; m.opacity = clear;
        if (m.emissive) { hot(h, col); m.emissive.copy(g.c).multiplyScalar(g.i * (1 - h)).add(col.multiplyScalar(0.2 + h * 0.62)); m.emissiveIntensity = 1; }
        // Hot metal gives light; it doesn't show its own colour until it cools.
        if (m.color) { m.color.copy(g.base).lerp(GLOW, Math.min(1, h * 2.6) * 0.96).multiplyScalar(1 - 0.45 * Math.min(1, h * 2.6) * (1 - h)); m.envMapIntensity = g.env * (1 - 0.7 * h); }
      });
      if (p.lines) { p.lines.opacity = outline * 0.85 * (1 - ease(clamp(L.dust * 3.2))); p.m.children.forEach((c) => { if ((c as THREE.LineSegments).isLineSegments) c.visible = p.lines!.opacity > 0.01; }); }
    }
    }
    fire.intensity = (2 + L.heat * 7) * (1 - L.dust) * radius; fire.position.set(0, low + radius * 0.2, radius * 0.6);
    floorMat.opacity = night ? (0.1 + L.heat * 0.7) * (1 - L.dust) : 0.68 * whole * (1 - L.dust); haloMat.opacity = night ? L.heat * 0.36 * (1 - L.dust) + L.dust * 0.2 : L.heat * 0.42 * (1 - L.dust) + L.dust * 0.2;
    sMat.uniforms.uT.value = t; sMat.uniforms.uOn.value = L.sparks; sparks.visible = L.sparks > 0.01;
    if (dustMat && webMat) {
      brain.visible = L.dust > 0.005;
      amt += ((chosen >= 0 && L.dust > 0.8 ? 1 : 0) - amt) * Math.min(1, dt * 5);
      dustMat.uniforms.uMix.value = L.dust; dustMat.uniforms.uT.value = t; dustMat.uniforms.uAmt.value = amt; dustMat.uniforms.uLit.value = chosen;
      webMat.opacity = clamp((L.dust - 0.8) / 0.2) * (night ? 0.13 : 0.32);
    }
    lx += (px - lx) * Math.min(1, dt * 3); ly += (py - ly) * Math.min(1, dt * 3);
    const th = (other ? 0 : spin) + lx * 0.28 + Math.sin(t * 0.18) * 0.1, phi = clamp(L.tilt + ly * 0.12, 0.5, 1.6);
    const far = (radius * L.zoom * (WIDE[opts.build] ?? 1)) / Math.sin((camera.fov * Math.PI) / 360) / Math.min(1, camera.aspect * 1.02);
    camera.position.set(far * Math.sin(phi) * Math.sin(th), far * Math.cos(phi), far * Math.sin(phi) * Math.cos(th));
    camera.lookAt(0, 0, 0);
    camera.setViewOffset(W, H, -L.x * W, -L.y * H, W, H);
    renderer.render(scene, camera);
    const put = (id: string, show: number) => { v.project(camera); opts.place(id, ((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H, show, v.x > L.x * 2); };
    for (const [id, o] of Object.entries(built.anchors)) { o.getWorldPosition(v); put(id, L.labels); }
    if (other) for (const [id, o] of Object.entries(other.anchors)) { o.getWorldPosition(v); put(`claim-${id}`, L.labels); }
    lit.forEach((l, i) => { v.copy(l); put(`lit-${i}`, clamp((L.dust - 0.85) / 0.15) * (i === chosen ? amt : 0)); });
  }
  function loop(now: number) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    frame(still ? 0 : dt);
    if (on && !document.hidden && !still) raf = requestAnimationFrame(loop);
  }
  function wake() { if (!raf && on) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  const ro = new ResizeObserver(resize); ro.observe(host);
  const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; wake(); }, { rootMargin: "80px" }); io.observe(host);
  const vis = () => { if (!document.hidden) wake(); };
  document.addEventListener("visibilitychange", vis);
  dayNight();
  const theme = new MutationObserver(() => { dayNight(); wake(); if (still) frame(0); });
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  resize();

  return {
    wake,
    light: (n) => { if (n >= 0 && n !== chosen) amt = Math.min(amt, 0.25); chosen = n; if (still) amt = n >= 0 ? 1 : 0; wake(); },
    dispose: () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); theme.disconnect();
      document.removeEventListener("visibilitychange", vis); removeEventListener("pointermove", lean);
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const x = m.material; (Array.isArray(x) ? x : x ? [x] : []).forEach((y) => y.dispose()); });
      dot.dispose(); shade.dispose(); env.dispose(); pmrem.dispose(); renderer.dispose(); canvas.remove();
    },
  };
}
