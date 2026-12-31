import { PERSONAL_DOMAINS } from "@/lib/signup-path";
import { roleLabel } from "@/lib/verify-public";

// The proof graph (BRA-11): a member's record as a small node diagram. The member in the middle, then
// their projects, each project's signed milestones, who signed each one, and where that signer is from
// (a club or class, a school, a company). An edge is drawn only where there's a signature, so the
// picture says at a glance how many different people and organizations vouched for the work.
//
// Pure, so the rules are tested (tests/proof-graph.test.ts): only public, signed work (the same rule
// as public_verify in supabase/verify-links.sql, minus revoked work, which no longer vouches for
// anything), a deterministic radial layout (no physics, same input, same picture), and at most
// MAX_NODES nodes, the rest folded into "+N more".

export const MAX_NODES = 40;
const MAX_PROJECTS = 8;

/** One milestone as the profile (or public_proof_graph) has it. */
export type GraphMilestone = {
  id: string;
  title: string;
  achieved_on: string | null;
  status: string;
  private?: boolean;
  project: { id: string; title: string; private?: boolean };
  // Who signed it: a club officer or professor (community_*), or someone who vouched (vouched_by is
  // "Name, Title · domain", supabase/vouches.sql).
  reviewer_name: string;
  reviewer_role?: string;
  vouched_by?: string;
  community_id: string | null;
  community_name: string;
  community_kind?: "club" | "class";
  // Engineers who also signed it off (supabase/pro-verification.sql).
  pro?: { name: string; title: string; employer: string }[];
};

export type OrgKind = "club" | "class" | "school" | "company";
export type Signature = { person: string; role: string; title: string; org: string; orgKind: OrgKind; personKey: string; orgKey: string; personHref: string; orgHref: string };
export type NodeKind = "member" | "project" | "milestone" | "person" | "org" | "more";
export type GraphNode = {
  id: string; kind: NodeKind; label: string; detail: string; href: string | null;
  ring: 0 | 1 | 2 | 3 | 4; angle: number; x: number; y: number;
  orgKind?: OrgKind;
};
export type GraphEdge = { from: string; to: string };
export type ProofFacts = { project: { id: string; title: string }; milestones: { id: string; title: string; achieved_on: string | null; signatures: Signature[] }[] }[];
export type ProofGraph = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  totals: { projects: number; milestones: number; people: number; orgs: number };
  /** Every fact, for the text list beside the picture (nothing folded away). */
  facts: ProofFacts;
  /** How much of the record the picture leaves out. */
  hidden: { projects: number; milestones: number };
};
export type Geometry = { width: number; height: number; radii: [number, number, number, number] };

/** The default drawing box: wide enough for labels left and right of the outer ring. */
export const PROFILE_GEOMETRY: Geometry = { width: 760, height: 600, radii: [70, 132, 196, 252] };

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
const verifyHref = (id: string) => `/v/${encodeURIComponent(id)}`;
// One person, however many clubs or companies they signed for: keyed by their name. A stand-in name
// ("A club officer") isn't a person, so it's kept apart per organization.
const personKey = (name: string, real: boolean, orgKey: string) => (real ? `p:${norm(name)}` : `anon:${orgKey}`);

/** Only public, signed work: the milestone and its project public, and signed now. */
export const showsInGraph = (m: Pick<GraphMilestone, "status" | "private" | "project">) => m.status === "verified" && !m.private && !m.project.private;

const isPersonalAddress = (domain: string) => domain.endsWith("(personal email)") || PERSONAL_DOMAINS.includes(domain);

/** "Dr. Priya Lee, Assistant Professor · utexas.edu" → its parts. */
export function parseVouch(label: string): { name: string; title: string; domain: string } {
  const dot = label.lastIndexOf(" · ");
  const who = dot >= 0 ? label.slice(0, dot) : label;
  const domain = dot >= 0 ? label.slice(dot + 3).trim().toLowerCase() : "";
  const comma = who.indexOf(", ");
  return { name: (comma >= 0 ? who.slice(0, comma) : who).trim(), title: comma >= 0 ? who.slice(comma + 2).trim() : "", domain };
}

/** What goes beside a signer's name: their title, and the note about their address ("utexas.edu", "northwind.io (company not
 *  verified)"). The note always travels with the name. */
export const vouchRole = (v: { title: string; domain: string }) => [v.title, v.domain].filter(Boolean).join(", ");

/** Everyone who stands behind one milestone, with where they're from. */
export function signaturesOf(m: GraphMilestone): Signature[] {
  const out: Signature[] = [];
  const href = verifyHref(m.id);
  if (m.vouched_by) {
    const v = parseVouch(m.vouched_by);
    const name = m.reviewer_name || v.name || "Someone who saw it";
    // A personal email address says who signed, not where they work: it's never an organization.
    const personal = isPersonalAddress(v.domain);
    const org = personal ? "" : v.domain;
    const orgKey = org ? `domain:${org}` : `person-only:${norm(name)}`;
    out.push({ person: name, role: roleLabel(m.reviewer_role ?? ""), title: v.title || (personal ? "personal email" : ""), org, orgKind: /\.edu$/.test(org) ? "school" : "company", personKey: personKey(name, !!(m.reviewer_name || v.name), orgKey), orgKey, personHref: href, orgHref: href });
  } else if (m.community_id) {
    const name = m.reviewer_name || "A club officer";
    const orgKey = `club:${m.community_id}`;
    const kind = m.community_kind ?? "club";
    out.push({ person: name, role: roleLabel(m.reviewer_role ?? "") || (kind === "class" ? "professor" : "club officer"), title: "", org: m.community_name || "A club", orgKind: kind, personKey: personKey(name, !!m.reviewer_name, orgKey), orgKey, personHref: href, orgHref: `/c/${encodeURIComponent(m.community_id)}` });
  }
  for (const p of m.pro ?? []) {
    if (!p.name) continue;
    const orgKey = p.employer ? `employer:${norm(p.employer)}` : `person-only:${norm(p.name)}`;
    out.push({ person: p.name, role: "engineer", title: p.title, org: p.employer, orgKind: "company", personKey: personKey(p.name, true, orgKey), orgKey, personHref: href, orgHref: href });
  }
  return out;
}

// Angles in degrees, 0 at the top, clockwise.
const wrap = (a: number) => ((a % 360) + 360) % 360;
/** The average direction of some angles (so 350° and 10° average to 0°, not 180°). */
export function meanAngle(angles: number[]): number {
  if (!angles.length) return 0;
  const x = angles.reduce((s, a) => s + Math.cos((a * Math.PI) / 180), 0);
  const y = angles.reduce((s, a) => s + Math.sin((a * Math.PI) / 180), 0);
  if (Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9) return wrap(angles[0]);
  return wrap((Math.atan2(y, x) * 180) / Math.PI);
}

/**
 * Where a signer sits: the average direction of what they signed. When that work points every which
 * way (one result on the left, one on the right), the average means nothing and its lines would cut
 * through the member in the middle, so they sit at the top, where lines from both sides meet cleanly.
 */
export function signerAngle(angles: number[]): number {
  if (angles.length < 2) return meanAngle(angles);
  const x = angles.reduce((s, a) => s + Math.cos((a * Math.PI) / 180), 0);
  const y = angles.reduce((s, a) => s + Math.sin((a * Math.PI) / 180), 0);
  return Math.hypot(x, y) / angles.length < 0.35 ? 0 : meanAngle(angles);
}

/**
 * Spread points on a ring so neighbours are at least `gap` degrees apart, moving each as little as
 * it can, in a fixed number of passes (deterministic). Order around the ring is kept.
 */
export function spread(angles: number[], gap: number): number[] {
  const n = angles.length;
  if (n < 2) return angles.map(wrap);
  const g = Math.min(gap, 360 / n);
  const order = angles.map((a, i) => ({ a: wrap(a), i })).sort((p, q) => p.a - q.a || p.i - q.i);
  const a = order.map((o) => o.a);
  for (let pass = 0; pass < 200; pass++) {
    let moved = false;
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n;
      const d = j === 0 ? a[0] + 360 - a[n - 1] : a[j] - a[k];
      if (d < g - 1e-6) {
        const push = (g - d) / 2;
        a[k] -= push;
        a[j] += push;
        moved = true;
      }
    }
    // Keep the ring in order after the pushes (an angle can't overtake its neighbour).
    for (let k = 1; k < n; k++) if (a[k] < a[k - 1]) a[k] = a[k - 1];
    if (!moved) break;
  }
  const out = new Array<number>(n);
  order.forEach((o, k) => (out[o.i] = wrap(a[k])));
  return out;
}

const round = (v: number) => Math.round(v * 10) / 10;
const at = (geo: Geometry, ring: 0 | 1 | 2 | 3 | 4, angle: number) => {
  const r = ring === 0 ? 0 : geo.radii[ring - 1];
  const rad = (angle * Math.PI) / 180;
  return { x: round(geo.width / 2 + r * Math.sin(rad)), y: round(geo.height / 2 - r * Math.cos(rad)) };
};

/** Build the graph: which nodes to draw, their edges, and where each one sits. */
export function buildProofGraph(input: { member: { id: string; name: string }; milestones: GraphMilestone[]; geometry?: Geometry; maxNodes?: number }): ProofGraph {
  const geo = input.geometry ?? PROFILE_GEOMETRY;
  const maxNodes = Math.max(8, input.maxNodes ?? MAX_NODES);
  const shown = input.milestones.filter(showsInGraph);
  const sigs = new Map(shown.map((m) => [m.id, signaturesOf(m)]));

  // By project: the most people behind it first, then the most signed work, then by title.
  const byProject = new Map<string, { id: string; title: string; ms: GraphMilestone[] }>();
  for (const m of shown) {
    const p = byProject.get(m.project.id) ?? { id: m.project.id, title: m.project.title, ms: [] };
    p.ms.push(m);
    byProject.set(m.project.id, p);
  }
  const peopleOf = (ms: GraphMilestone[]) => new Set(ms.flatMap((m) => sigs.get(m.id)!.map((s) => s.personKey))).size;
  const projects = [...byProject.values()]
    .map((p) => ({ ...p, ms: [...p.ms].sort((a, b) => sigs.get(b.id)!.length - sigs.get(a.id)!.length || (b.achieved_on ?? "").localeCompare(a.achieved_on ?? "") || a.id.localeCompare(b.id)) }))
    .sort((a, b) => peopleOf(b.ms) - peopleOf(a.ms) || b.ms.length - a.ms.length || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));

  const allSigs = [...sigs.values()].flat();
  const totals = { projects: projects.length, milestones: shown.length, people: new Set(allSigs.map((s) => s.personKey)).size, orgs: new Set(allSigs.filter((s) => s.org).map((s) => s.orgKey)).size };
  const facts: ProofFacts = projects.map((p) => ({ project: { id: p.id, title: p.title }, milestones: p.ms.map((m) => ({ id: m.id, title: m.title, achieved_on: m.achieved_on, signatures: sigs.get(m.id)! })) }));

  // Pick what to draw, round-robin across projects, within the node budget. A milestone costs itself,
  // its project (the first time), and any signer or organization not already drawn; the "+N more"
  // nodes it would leave behind are counted before it's taken, so the total never goes over.
  const candidates = projects.slice(0, MAX_PROJECTS);
  const picked = new Map<string, GraphMilestone[]>(candidates.map((p) => [p.id, []]));
  const people = new Set<string>();
  const orgs = new Set<string>();
  let used = 1; // the member
  const overflowAfter = () => {
    const empty = projects.length - candidates.filter((p) => picked.get(p.id)!.length > 0).length;
    const partial = candidates.filter((p) => { const n = picked.get(p.id)!.length; return n > 0 && n < p.ms.length; }).length;
    return (empty > 0 ? 1 : 0) + partial;
  };
  const deepest = Math.max(0, ...candidates.map((p) => p.ms.length));
  for (let k = 0; k < deepest; k++) {
    for (const p of candidates) {
      const m = p.ms[k];
      if (!m) continue;
      const list = picked.get(p.id)!;
      if (k > 0 && list.length < k) continue; // an earlier one didn't fit: keep each project's best first
      const s = sigs.get(m.id)!;
      const newPeople = new Set(s.map((x) => x.personKey).filter((key) => !people.has(key)));
      const newOrgs = new Set(s.filter((x) => x.org).map((x) => x.orgKey).filter((key) => !orgs.has(key)));
      const cost = 1 + (list.length ? 0 : 1) + newPeople.size + newOrgs.size;
      list.push(m);
      if (used + cost + overflowAfter() > maxNodes) { list.pop(); continue; }
      used += cost;
      newPeople.forEach((key) => people.add(key));
      newOrgs.forEach((key) => orgs.add(key));
    }
  }
  const drawn = candidates.filter((p) => picked.get(p.id)!.length > 0);
  const hiddenProjects = projects.length - drawn.length;
  const hiddenMilestones = shown.length - drawn.reduce((n, p) => n + picked.get(p.id)!.length, 0);

  // Angles. Each drawn project gets a slice of the circle in proportion to what hangs off it; its
  // milestones share the slice evenly. "+N more projects" takes one slot of its own.
  type Slot = { project: (typeof drawn)[number]; kids: ({ m: GraphMilestone } | { more: number })[] };
  const slots: Slot[] = drawn.map((p) => {
    const ms = picked.get(p.id)!;
    return { project: p, kids: [...ms.map((m) => ({ m })), ...(ms.length < p.ms.length ? [{ more: p.ms.length - ms.length }] : [])] };
  });
  const weight = slots.reduce((n, s) => n + s.kids.length, 0) + (hiddenProjects ? 1 : 0);
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const node = (n: Omit<GraphNode, "x" | "y">) => {
    const full = { ...n, ...at(geo, n.ring, n.angle) };
    nodes.push(full);
    return full;
  };
  node({ id: "member", kind: "member", label: input.member.name, detail: "", href: null, ring: 0, angle: 0 });
  const unit = weight ? 360 / weight : 360;
  // The biggest project points right (90°), so a small record reads left to right across a wide card
  // instead of falling down a column; the rest follow clockwise.
  let cursor = slots.length ? 90 - (slots[0].kids.length * unit) / 2 : 0;
  const msAngle = new Map<string, number>();
  for (const s of slots) {
    const span = s.kids.length * unit;
    const pid = `project:${s.project.id}`;
    node({ id: pid, kind: "project", label: s.project.title, detail: `${s.project.ms.length} signed`, href: null, ring: 1, angle: wrap(cursor + span / 2) });
    edges.push({ from: "member", to: pid });
    s.kids.forEach((kid, i) => {
      const angle = wrap(cursor + unit * (i + 0.5));
      if ("m" in kid) {
        msAngle.set(kid.m.id, angle);
        node({ id: `milestone:${kid.m.id}`, kind: "milestone", label: kid.m.title, detail: s.project.title, href: verifyHref(kid.m.id), ring: 2, angle });
        edges.push({ from: pid, to: `milestone:${kid.m.id}` });
      } else {
        node({ id: `more:${s.project.id}`, kind: "more", label: `+${kid.more} more`, detail: `${kid.more} more signed in ${s.project.title}`, href: null, ring: 2, angle });
        edges.push({ from: pid, to: `more:${s.project.id}` });
      }
    });
    cursor += span;
  }
  if (hiddenProjects) {
    node({ id: "more:projects", kind: "more", label: `+${hiddenProjects} more`, detail: `${hiddenProjects} more ${hiddenProjects === 1 ? "project" : "projects"}`, href: null, ring: 1, angle: wrap(cursor + unit / 2) });
    edges.push({ from: "member", to: "more:projects" });
  }

  // Signers sit at the average direction of the work they signed; organizations at their signers'.
  // Then each ring is spread so labels don't sit on top of each other.
  const personInfo = new Map<string, { s: Signature; angles: number[]; ms: string[] }>();
  for (const [mid, angle] of msAngle) {
    for (const s of sigs.get(mid)!) {
      const p = personInfo.get(s.personKey) ?? { s, angles: [], ms: [] };
      p.angles.push(angle);
      p.ms.push(mid);
      personInfo.set(s.personKey, p);
    }
  }
  const personKeys = [...personInfo.keys()].sort();
  const personAngles = spread(personKeys.map((k) => signerAngle(personInfo.get(k)!.angles)), 360 / 28);
  const personAngle = new Map<string, number>();
  personKeys.forEach((key, i) => {
    const { s, ms } = personInfo.get(key)!;
    const angle = personAngles[i];
    personAngle.set(key, angle);
    const role = [s.role, s.title].filter(Boolean).join(" · ");
    node({ id: `person:${key}`, kind: "person", label: s.person, detail: role, href: s.personHref, ring: 3, angle });
    for (const mid of ms) edges.push({ from: `milestone:${mid}`, to: `person:${key}` });
  });
  const orgInfo = new Map<string, { s: Signature; people: Set<string> }>();
  for (const key of personKeys) {
    for (const s of [...sigs.values()].flat().filter((x) => x.personKey === key && x.org)) {
      const o = orgInfo.get(s.orgKey) ?? { s, people: new Set<string>() };
      o.people.add(key);
      orgInfo.set(s.orgKey, o);
    }
  }
  const orgKeys = [...orgInfo.keys()].sort();
  const orgAngles = spread(orgKeys.map((k) => meanAngle([...orgInfo.get(k)!.people].map((p) => personAngle.get(p)!))), 360 / 22);
  orgKeys.forEach((key, i) => {
    const { s, people: who } = orgInfo.get(key)!;
    node({ id: `org:${key}`, kind: "org", label: s.org, detail: s.orgKind, href: s.orgHref, ring: 4, angle: orgAngles[i], orgKind: s.orgKind });
    for (const p of [...who].sort()) edges.push({ from: `person:${p}`, to: `org:${key}` });
  });

  return { nodes, edges, totals, facts, hidden: { projects: hiddenProjects, milestones: hiddenMilestones } };
}

/** The sentence the picture makes: "Signed by 5 people from 3 organizations, across 2 projects." */
export function graphHeadline(t: ProofGraph["totals"]): string {
  if (!t.milestones) return "Nothing signed and public yet.";
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  const from = t.orgs ? ` from ${n(t.orgs, "organization", "organizations")}` : "";
  return `${n(t.milestones, "result", "results")} signed by ${n(t.people, "person", "people")}${from}, across ${n(t.projects, "project", "projects")}.`;
}

export type NodeLabel = { text: string; x: number; y: number; anchor: "start" | "middle" | "end"; baseline: "auto" | "central" | "hanging"; size: number };
const LABEL = { project: { offset: 16, size: 13, max: 18 }, org: { offset: 20, size: 15, max: 20 } } as const;

/**
 * Where a project's or organization's name goes, or null for nodes without one. An organization is on
 * the outside ring, so its name goes outward. A project sits on a line that carries on outward to its
 * results, so its name goes beside the line instead of on it: under the node when the line runs
 * sideways, to its right when the line runs up or down.
 */
export function labelFor(n: GraphNode): NodeLabel | null {
  if (n.kind !== "project" && n.kind !== "org") return null;
  const { offset, size, max } = LABEL[n.kind];
  const text = shortLabel(n.label, max);
  const rad = (n.angle * Math.PI) / 180;
  const sin = Math.sin(rad);
  if (n.kind === "project") {
    // Sideways: under the node, starting at its inner edge and running outward, so it never covers
    // the member in the middle.
    if (Math.abs(sin) >= 0.5) return sin > 0 ? { text, x: n.x - 10, y: n.y + offset, anchor: "start", baseline: "hanging", size } : { text, x: n.x + 10, y: n.y + offset, anchor: "end", baseline: "hanging", size };
    return { text, x: n.x + offset, y: n.y, anchor: "start", baseline: "central", size };
  }
  // Only an organization almost straight up or down gets its name centred above or below it; two
  // near the top go left and right, so their names don't run into each other.
  const side = Math.abs(sin) < 0.08 ? "middle" : sin > 0 ? "start" : "end";
  const top = Math.cos(rad) > 0;
  if (side === "middle") return { text, x: n.x, y: n.y + (top ? -offset : offset), anchor: "middle", baseline: top ? "auto" : "hanging", size };
  return { text, x: n.x + (side === "start" ? offset : -offset), y: n.y, anchor: side, baseline: "central", size };
}

/**
 * The part of the drawing that has something in it, labels included, plus a margin: the viewBox. A
 * small record then fills its card instead of floating in the middle of an empty square, and a long
 * name near the edge is never cut off.
 */
export function graphBounds(graph: ProofGraph, opts: { labels: boolean; pad?: number }): { x: number; y: number; width: number; height: number } {
  const pad = opts.pad ?? 12;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const take = (ax: number, ay: number, bx: number, by: number) => { x0 = Math.min(x0, ax); y0 = Math.min(y0, ay); x1 = Math.max(x1, bx); y1 = Math.max(y1, by); };
  for (const n of graph.nodes) {
    const r = n.kind === "member" ? 30 : n.kind === "milestone" ? 7 : 18;
    take(n.x - r, n.y - r, n.x + r, n.y + r);
    const l = opts.labels ? labelFor(n) : null;
    if (!l) continue;
    const w = l.text.length * l.size * 0.6; // a little wider than the average glyph, so it never clips
    const h = l.size * 1.3;
    const left = l.anchor === "start" ? l.x : l.anchor === "end" ? l.x - w : l.x - w / 2;
    const top = l.baseline === "hanging" ? l.y : l.baseline === "auto" ? l.y - h : l.y - h / 2;
    take(left, top, left + w, top + h);
  }
  if (!Number.isFinite(x0)) return { x: 0, y: 0, width: 0, height: 0 };
  return { x: round(x0 - pad), y: round(y0 - pad), width: round(x1 - x0 + 2 * pad), height: round(y1 - y0 + 2 * pad) };
}

/** A label cut to fit beside a node. */
export const shortLabel = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

/** Which side of a node its label goes: outward from the centre. */
export function labelSide(angle: number): "start" | "end" | "middle" {
  const s = Math.sin((angle * Math.PI) / 180);
  return s > 0.25 ? "start" : s < -0.25 ? "end" : "middle";
}

/** Two letters for a node too small for a name: "Dr. Priya Lee" → "PL", "utexas.edu" → "UT". */
export function initials(s: string): string {
  const t = s.trim();
  if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(t)) return t.split(".")[0].slice(0, 2).toUpperCase();
  const words = t.replace(/^(dr|prof|mr|mrs|ms)\.?\s+/i, "").split(/[\s-]+/).filter((w) => /[A-Za-z0-9]/.test(w));
  if (!words.length) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/** The phone drawing: smaller, so its initials stay readable at 375px wide. */
export const PHONE_GEOMETRY: Geometry = { width: 420, height: 420, radii: [52, 96, 142, 186] };
