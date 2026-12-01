import { ImageResponse } from "next/og";
import { BrandMark } from "@/components/brand-mark";
import { buildProofGraph, graphHeadline, initials, labelSide, shortLabel, type Geometry } from "@/lib/proof-graph";
import { loadProofGraph } from "@/lib/proof-graph-load";

export const alt = "Who stands behind this member's work: everyone who signed it, on Brazework";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// The proof graph as a picture (lib/proof-graph.ts): what LinkedIn shows when a member posts their
// /g/<token> link. Their name and the sentence the graph makes on the left, the graph on the right.
// Shapes are drawn in SVG; every word is a positioned div, because the renderer has no fonts inside
// an SVG.
const INK = "#1f1f1d";
const MUTED = "#5f5e5a";
const OK = "#15803d";
const LINE = "#d8d6cf";
const PAPER = "#fbfbfa";
const GEO: Geometry = { width: 640, height: 630, radii: [70, 132, 196, 248] };

export default async function GraphImage({ params }: { params: Promise<{ token: string }> }) {
  const g = await loadProofGraph((await params).token);
  const who = g ? `${g.member.first} ${g.member.last}`.trim() : "";
  const graph = g ? buildProofGraph({ member: { id: g.member.id, name: who }, milestones: g.milestones, geometry: GEO, maxNodes: 32 }) : null;
  const at = new Map((graph?.nodes ?? []).map((n) => [n.id, n]));
  const people = (graph?.facts ?? []).flatMap((p) => p.milestones.flatMap((m) => m.signatures));
  const seen = new Set<string>();
  const firstPeople = people.filter((s) => (seen.has(s.personKey) ? false : (seen.add(s.personKey), true))).slice(0, 4);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: PAPER, color: INK, fontFamily: "sans-serif" }}>
        <div style={{ width: 560, height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "56px 0 56px 64px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 28, fontWeight: 600 }}><BrandMark size={40} color={INK} seam /> Brazework</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 26, color: MUTED }}>Who stands behind the work of</div>
            <div style={{ display: "flex", fontSize: who.length > 22 ? 52 : 64, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05, marginTop: 6 }}>{who || "a Brazework member"}</div>
            {graph && <div style={{ display: "flex", fontSize: 28, fontWeight: 600, color: OK, marginTop: 24, lineHeight: 1.25 }}>{graphHeadline(graph.totals)}</div>}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 21, color: MUTED }}>
            {firstPeople.map((s) => <div key={s.personKey} style={{ display: "flex" }}>{shortLabel([s.person, s.role, s.org].filter(Boolean).join(" · "), 46)}</div>)}
          </div>
        </div>
        <div style={{ position: "relative", width: GEO.width, height: GEO.height, display: "flex" }}>
          {graph && (
            <svg width={GEO.width} height={GEO.height} viewBox={`0 0 ${GEO.width} ${GEO.height}`} style={{ position: "absolute", left: 0, top: 0 }}>
              {graph.edges.map((e) => {
                const a = at.get(e.from)!;
                const b = at.get(e.to)!;
                const signed = b.kind === "person";
                return <line key={`${e.from}>${e.to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={signed ? OK : LINE} strokeWidth={signed ? 2 : 1.5} />;
              })}
              {graph.nodes.map((n) => {
                if (n.kind === "member") return <circle key={n.id} cx={n.x} cy={n.y} r={32} fill={INK} />;
                if (n.kind === "project") return <rect key={n.id} x={n.x - 11} y={n.y - 11} width={22} height={22} rx={4} fill={PAPER} stroke={INK} strokeWidth={2.5} />;
                if (n.kind === "milestone") return <circle key={n.id} cx={n.x} cy={n.y} r={8} fill={OK} />;
                if (n.kind === "more") return <circle key={n.id} cx={n.x} cy={n.y} r={16} fill={PAPER} stroke={MUTED} strokeWidth={1.5} strokeDasharray="3 3" />;
                if (n.kind === "person") return <circle key={n.id} cx={n.x} cy={n.y} r={19} fill={PAPER} stroke={OK} strokeWidth={3} />;
                return <rect key={n.id} x={n.x - 12} y={n.y - 12} width={24} height={24} rx={4} fill="#efeee9" stroke={INK} strokeWidth={2} transform={`rotate(45 ${n.x} ${n.y})`} />;
              })}
            </svg>
          )}
          {graph?.nodes.map((n) => {
            const center = (w: number, text: string, color: string, fs: number) => (
              <div key={`t-${n.id}`} style={{ position: "absolute", left: n.x - w / 2, top: n.y - w / 2, width: w, height: w, display: "flex", alignItems: "center", justifyContent: "center", fontSize: fs, fontWeight: 700, color }}>{text}</div>
            );
            if (n.kind === "member") return center(64, initials(n.label), PAPER, 22);
            if (n.kind === "person") return center(38, initials(n.label), INK, 14);
            if (n.kind === "more") return center(32, n.label.replace(/ more$/, ""), MUTED, 12);
            if (n.kind !== "org") return null;
            const side = labelSide(n.angle);
            const top = Math.cos((n.angle * Math.PI) / 180) > 0;
            const w = 170;
            const left = side === "start" ? n.x + 20 : side === "end" ? n.x - 20 - w : n.x - w / 2;
            const y = side === "middle" ? (top ? n.y - 46 : n.y + 18) : n.y - 13;
            return <div key={`t-${n.id}`} style={{ position: "absolute", left, top: y, width: w, display: "flex", justifyContent: side === "start" ? "flex-start" : side === "end" ? "flex-end" : "center", fontSize: 18, fontWeight: 600, color: INK }}>{shortLabel(n.label, 18)}</div>;
          })}
        </div>
      </div>
    ),
    size,
  );
}
