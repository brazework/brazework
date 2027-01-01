import { spread } from "@/lib/proof-graph";
import type { BrainFact } from "@/lib/record-brain";

// Where everything sits in the brain's picture (components/profile/record-brain.tsx): a mesh in the shape
// of a brain, the signed results lit inside it, and the people who signed them plugged in around it.
// Same input, same picture: no randomness and no physics. The faint mesh stands for nothing but the room
// there is; only the lit points are results. Pure (tests/record-brain.test.ts).

export const BOX = { width: 460, height: 340 };
export type Pt = { x: number; y: number };
const C = { x: 226, y: 158 };

const inEllipse = (p: Pt, cx: number, cy: number, rx: number, ry: number) => ((p.x - cx) / rx) ** 2 + ((p.y - cy) / ry) ** 2 <= 1;
/** Inside the outline: the cerebrum (three overlapping lobes), the cerebellum at the back, and the stem. */
export const inBrain = (p: Pt) =>
  inEllipse(p, 160, 146, 100, 82) || inEllipse(p, 246, 128, 118, 90) || inEllipse(p, 300, 160, 78, 72) || inEllipse(p, 186, 196, 70, 42) || inEllipse(p, 304, 232, 50, 30) || (p.x > 240 && p.x < 268 && p.y > 200 && p.y < 292);

// A repeatable wobble, so the mesh looks grown and not ruled.
const wobble = (i: number, j: number, k: number) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v) - 0.5; };
const GAP = 21;

export const MESH: { points: Pt[]; links: [number, number][] } = (() => {
  const points: Pt[] = [];
  for (let j = 0; j * GAP * 0.87 < BOX.height; j++) {
    for (let i = 0; i * GAP < BOX.width; i++) {
      const p = { x: Math.round((i * GAP + (j % 2) * (GAP / 2) + wobble(i, j, 1) * 11) * 10) / 10, y: Math.round((j * GAP * 0.87 + wobble(i, j, 2) * 11) * 10) / 10 };
      if (inBrain(p)) points.push(p);
    }
  }
  const links: [number, number][] = [];
  points.forEach((a, i) => points.forEach((b, j) => { if (j > i && Math.hypot(a.x - b.x, a.y - b.y) < GAP * 1.32) links.push([i, j]); }));
  return { points, links };
})();

export const MAX_LIT = 24;
const MAX_SIGNERS = 8;
// Where each project's results gather, the first one near the middle.
const LOBES: Pt[] = [{ x: 208, y: 112 }, { x: 306, y: 142 }, { x: 122, y: 138 }, { x: 232, y: 176 }, { x: 300, y: 226 }, { x: 164, y: 200 }];

export type LitResult = Pt & { id: string; title: string; project: string };
export type LitSigner = Pt & { key: string; name: string; from: string; results: string[] };
export type LitProject = Pt & { id: string; title: string; results: string[] };

export function placeBrain(facts: BrainFact[]): { results: LitResult[]; signers: LitSigner[]; projects: LitProject[]; hidden: number } {
  const byProject = new Map<string, BrainFact[]>();
  for (const f of facts) byProject.set(f.project.id, [...(byProject.get(f.project.id) ?? []), f]);
  const groups = [...byProject.values()].sort((a, b) => b.length - a.length || a[0].project.title.localeCompare(b[0].project.title)).slice(0, LOBES.length);
  // A turn each, so a big project can't push the others out of the picture.
  const picked = groups.map(() => [] as BrainFact[]);
  let n = 0;
  for (let k = 0; n < MAX_LIT && groups.some((g) => g.length > k); k++) groups.forEach((g, i) => { if (g[k] && n < MAX_LIT) { picked[i].push(g[k]); n++; } });

  const taken = new Set<number>();
  const near = (to: Pt) => {
    let best = -1, d = Infinity;
    MESH.points.forEach((p, i) => {
      if (taken.has(i)) return;
      // Two lit points never sit side by side: each needs room for a finger.
      for (const t of taken) if (Math.hypot(MESH.points[t].x - p.x, MESH.points[t].y - p.y) < 27) return;
      const v = Math.hypot(p.x - to.x, p.y - to.y);
      if (v < d) { d = v; best = i; }
    });
    if (best < 0) best = MESH.points.findIndex((_, i) => !taken.has(i));
    taken.add(best);
    return MESH.points[best];
  };
  const results: LitResult[] = [];
  const projects: LitProject[] = [];
  picked.forEach((g, i) => {
    const mine = g.map((f) => ({ ...near(LOBES[i]), id: f.id, title: f.title, project: f.project.title }));
    results.push(...mine);
    if (mine.length) projects.push({ id: g[0].project.id, title: g[0].project.title, results: mine.map((r) => r.id), x: mine.reduce((s, r) => s + r.x, 0) / mine.length, y: mine.reduce((s, r) => s + r.y, 0) / mine.length });
  });

  // Signers sit outside, in the direction of what they signed, apart from each other.
  const at = new Map(results.map((r) => [r.id, r]));
  const people = new Map<string, Omit<LitSigner, "x" | "y">>();
  for (const f of facts) {
    if (!at.has(f.id)) continue;
    for (const s of f.signers) {
      const key = s.name.trim().toLowerCase();
      const p = people.get(key) ?? { key, name: s.name, from: s.from, results: [] };
      if (!p.results.includes(f.id)) p.results.push(f.id);
      people.set(key, p);
    }
  }
  const shown = [...people.values()].sort((a, b) => b.results.length - a.results.length || a.key.localeCompare(b.key)).slice(0, MAX_SIGNERS);
  const toward = shown.map((p) => {
    const m = p.results.map((id) => at.get(id)!);
    const x = m.reduce((s, r) => s + r.x, 0) / m.length - C.x, y = m.reduce((s, r) => s + r.y, 0) / m.length - C.y;
    return (Math.atan2(x, -y) * 180) / Math.PI;
  });
  const angles = spread(toward, 360 / Math.max(6, shown.length + 1));
  const signers = shown.map((p, i) => {
    const a = (angles[i] * Math.PI) / 180;
    return { ...p, x: Math.round((BOX.width / 2 + 196 * Math.sin(a)) * 10) / 10, y: Math.round((160 - 132 * Math.cos(a)) * 10) / 10 };
  });
  return { results, signers, projects, hidden: facts.length - results.length };
}
