import type * as THREE_NS from "three";
import { kindOfFile } from "@/lib/project-file-types";

// Torch can open pictures and PDFs. So a 3D model is drawn from three sides with its size written on, and a video becomes
// four of its own frames, in the person's browser, and Torch looks at that picture. Null when this browser can't do it:
// the file then goes as it is.

type Three = typeof THREE_NS;

/** A model file as an object, standing the way it does in the viewer. */
export async function readModel(THREE: Three, buf: ArrayBuffer, ext: string, plain: () => THREE_NS.Material): Promise<THREE_NS.Object3D> {
  let object: THREE_NS.Object3D;
  if (ext === "stl") {
    const { STLLoader } = await import("three/examples/jsm/loaders/STLLoader.js");
    const geo = new STLLoader().parse(buf);
    geo.computeVertexNormals();
    object = new THREE.Mesh(geo, geo.hasAttribute("color") ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }) : plain());
  } else if (ext === "obj") {
    const { OBJLoader } = await import("three/examples/jsm/loaders/OBJLoader.js");
    object = new OBJLoader().parse(new TextDecoder().decode(buf));
    object.traverse((c) => { if ((c as THREE_NS.Mesh).isMesh) (c as THREE_NS.Mesh).material = plain(); });
  } else if (ext === "3mf") {
    const { ThreeMFLoader } = await import("three/examples/jsm/loaders/3MFLoader.js");
    object = new ThreeMFLoader().parse(buf);
  } else {
    const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
    object = (await new GLTFLoader().parseAsync(buf, "")).scene;
  }
  // STL and 3MF from CAD tools are Z-up; stand them up the way three.js expects (Y-up).
  if (ext === "3mf" || ext === "stl") { const up = new THREE.Group(); object.rotation.x = -Math.PI / 2; up.add(object); object = up; }
  return object;
}

const S = 640;
const page = (cols: number, rows: number, w: number, h: number) => {
  const c = document.createElement("canvas"); c.width = cols * w; c.height = rows * h;
  const g = c.getContext("2d"); if (!g) throw new Error("no canvas");
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.font = "600 24px system-ui, sans-serif";
  return { c, g };
};
const file = (c: HTMLCanvasElement, name: string) => new Promise<File | null>((done) => c.toBlob((b) => done(b && new File([b], name, { type: "image/jpeg" })), "image/jpeg", 0.88));

async function drawModel(f: File, ext: string): Promise<File | null> {
  const THREE = await import("three");
  const object = await readModel(THREE, await f.arrayBuffer(), ext, () => new THREE.MeshStandardMaterial({ color: 0x9aa3b0, metalness: 0.1, roughness: 0.6, side: THREE.DoubleSide }));
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  try {
    renderer.setSize(S, S, false); renderer.setClearColor(0xffffff);
    const scene = new THREE.Scene(); scene.add(object, new THREE.HemisphereLight(0xffffff, 0x8a8f99, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(1, 2, 1.5); scene.add(sun);
    object.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(object), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), r = Math.max(size.length() / 2, 1e-6);
    object.traverse((o) => { const m = o as THREE_NS.Mesh; if (m.isMesh && (m.geometry.getAttribute("position")?.count ?? 0) < 600_000) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 28), new THREE.LineBasicMaterial({ color: 0x23272f }))); });
    const { c, g } = page(2, 2, S, S);
    const views: [string, [number, number, number]][] = [["From the front corner", [1, 0.75, 1.25]], ["Front", [0, 0.001, 1]], ["Side", [1, 0.001, 0]], ["Top", [0, 1, 0.001]]];
    views.forEach(([label, d], i) => {
      const cam = new THREE.OrthographicCamera(-r * 1.08, r * 1.08, r * 1.08, -r * 1.08, 0.01 * r, 10 * r);
      cam.position.copy(mid).add(new THREE.Vector3(...d).normalize().multiplyScalar(r * 4)); cam.lookAt(mid);
      renderer.render(scene, cam);
      const x = (i % 2) * S, y = Math.floor(i / 2) * S;
      g.drawImage(renderer.domElement, x, y, S, S); g.fillStyle = "#23272f"; g.fillText(label, x + 20, y + 38);
    });
    // STL and OBJ carry no unit, so none is claimed.
    const n = (v: number) => Number(v.toPrecision(4));
    g.fillText(`Size: ${n(size.x)} wide, ${n(size.y)} tall, ${n(size.z)} deep${ext === "stl" || ext === "obj" ? " (the file doesn't say the unit)" : ""}`, 20, S * 2 - 22);
    return await file(c, `${f.name} (3D model).jpg`);
  } finally { renderer.dispose(); renderer.forceContextLoss(); }
}

async function drawVideo(f: File): Promise<File | null> {
  const url = URL.createObjectURL(f), v = document.createElement("video");
  try {
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; });
    if (!Number.isFinite(v.duration) || !v.videoWidth) return null;
    const w = 760, h = Math.round((w * v.videoHeight) / v.videoWidth), { c, g } = page(2, 2, w, h);
    for (const [i, at] of [0.08, 0.36, 0.64, 0.92].entries()) {
      const t = v.duration * at;
      await new Promise((ok, no) => { v.onseeked = ok; v.onerror = no; v.currentTime = t; });
      const x = (i % 2) * w, y = Math.floor(i / 2) * h;
      g.drawImage(v, x, y, w, h); g.fillStyle = "#fff"; g.strokeStyle = "#000"; g.lineWidth = 5;
      const label = `${t.toFixed(1)} s`; g.strokeText(label, x + 16, y + 34); g.fillText(label, x + 16, y + 34);
    }
    return await file(c, `${f.name} (frames).jpg`);
  } finally { v.removeAttribute("src"); v.load(); URL.revokeObjectURL(url); }
}

const soon = <T,>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<null>((done) => setTimeout(() => done(null), ms))]);

/** The picture of a model or a video for Torch to look at; null for anything else, or when it can't be made. */
export async function pictureOf(f: File): Promise<File | null> {
  const kind = kindOfFile(f.name);
  try {
    if (kind === "model") return await soon(drawModel(f, (/\.([a-z0-9]+)$/i.exec(f.name)?.[1] ?? "").toLowerCase()), 12_000);
    if (kind === "video") return await soon(drawVideo(f), 12_000);
  } catch { /* the file goes as it is */ }
  return null;
}

/** Work already on their project, fetched back so Torch looks at it too. */
export async function fetchWork(work: { file: string; src: string } | null): Promise<File[]> {
  if (!work?.src) return [];
  try {
    const r = await fetch(work.src);
    if (!r.ok) return [];
    const b = await r.blob();
    return b.size > 25 * 1024 * 1024 ? [] : [new File([b], work.file || "work", { type: b.type })];
  } catch { return []; }
}
