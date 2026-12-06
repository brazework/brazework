import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { buildProofGraph, graphBounds, graphHeadline, initials, labelFor, PHONE_GEOMETRY, PROFILE_GEOMETRY, type Geometry, type GraphMilestone, type GraphNode, type ProofGraph } from "@/lib/proof-graph";
import { verifyDay } from "@/lib/verify-public";

// The proof graph (lib/proof-graph.ts) as a card: the sentence it makes, the picture, and the same
// facts as a list behind a toggle (the picture is hidden from screen readers; the list is the
// accessible version, and its links are the keyboard path). Two drawings of one graph: a wide one with
// organization names, and a compact one for phones whose initials stay readable at 375px.
// Colour is proof only (docs/design/app.md): green for a signature, ink for everything else.

export function ProofGraphCard({ member, milestones, own, action }: { member: { id: string; name: string; photo?: string | null }; milestones: GraphMilestone[]; own: boolean; action?: React.ReactNode }) {
  const wide = buildProofGraph({ member, milestones, geometry: PROFILE_GEOMETRY });
  if (!wide.totals.milestones) return null;
  const phone = buildProofGraph({ member, milestones, geometry: PHONE_GEOMETRY });
  const first = member.name.split(" ")[0] || "this member";
  return (
    <section id="proof-graph" data-proof-graph aria-labelledby="proof-graph-title" className="scroll-mt-24 rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow)] sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="proof-graph-title" className="text-[14px] font-semibold tracking-[-0.01em]">Who stands behind {own ? "your" : `${first}'s`} work</h2>
          <p data-proof-graph-headline className="mt-0.5 text-sm text-text-2">{graphHeadline(wide.totals)}</p>
        </div>
        {action}
      </div>
      <div className="mt-3">
        <GraphSvg graph={wide} geometry={PROFILE_GEOMETRY} labels photo={member.photo} className="mx-auto hidden max-h-[22rem] sm:block" />
        <GraphSvg graph={phone} geometry={PHONE_GEOMETRY} labels={false} photo={member.photo} className="sm:hidden" />
      </div>
      <Legend />
      {(wide.hidden.projects > 0 || wide.hidden.milestones > 0) && <p className="mt-1 text-xs text-muted">The picture shows the first {wide.nodes.filter((n) => n.kind === "milestone").length} results; the list has all {wide.totals.milestones}.</p>}
      <GraphList graph={wide} />
    </section>
  );
}

function Legend() {
  const item = "inline-flex items-center gap-1.5";
  return (
    <p aria-hidden="true" className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      <span className={item}><span className="block size-2.5 rounded-[3px] border-[1.5px] border-text" /> Project</span>
      <span className={item}><span className="block size-2 rounded-full bg-ok" /> Signed result</span>
      <span className={item}><span className="block size-3 rounded-full border-2 border-ok" /> Who signed</span>
      <span className={item}><span className="block size-2.5 rotate-45 rounded-[2px] border-[1.5px] border-text bg-surface-2" /> Their club, school or company</span>
    </p>
  );
}

const halo = { paintOrder: "stroke", stroke: "var(--surface)", strokeWidth: 5, strokeLinejoin: "round" } as const;

/** The drawing. Hidden from screen readers (the list below says the same); its links are mouse-only. */
export function GraphSvg({ graph, geometry, labels, className, photo }: { graph: ProofGraph; geometry: Geometry; labels: boolean; className?: string; photo?: string | null }) {
  const at = new Map(graph.nodes.map((n) => [n.id, n]));
  const small = geometry.width < 600;
  // Cropped to what's drawn (lib/proof-graph.ts graphBounds), and never drawn bigger than life size, so
  // two results make a neat strip rather than a dot in an empty square.
  const b = graphBounds(graph, { labels });
  return (
    <svg viewBox={`${b.x} ${b.y} ${b.width} ${b.height}`} style={{ maxWidth: b.width }} className={`mx-auto h-auto w-full overflow-visible ${className ?? ""}`} aria-hidden="true" focusable="false" data-proof-graph-svg={small ? "phone" : "wide"}>
      {graph.edges.map((e) => {
        const a = at.get(e.from)!;
        const b = at.get(e.to)!;
        const signed = b.kind === "person";
        return <line key={`${e.from}>${e.to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} style={{ stroke: signed ? "var(--ok)" : "var(--border-strong)", strokeWidth: signed ? 1.75 : 1.25, opacity: signed ? 0.75 : 1 }} />;
      })}
      {graph.nodes.map((n) => <GraphNodeMark key={n.id} n={n} small={small} labels={labels} photo={photo} clip={`pg-face-${geometry.width}`} />)}
    </svg>
  );
}

function GraphNodeMark({ n, small, labels, photo, clip }: { n: GraphNode; small: boolean; labels: boolean; photo?: string | null; clip?: string }) {
  const tip = [n.label, n.detail].filter(Boolean).join(" · ");
  const body = (() => {
    switch (n.kind) {
      case "member":
        return (
          <g data-node="member">
            <circle cx={n.x} cy={n.y} r={small ? 24 : 30} style={{ fill: "var(--text)" }} />
            {photo && clip ? (
              // Their face at the center of their record, ringed in ink like the other nodes.
              <>
                <clipPath id={clip}><circle cx={n.x} cy={n.y} r={(small ? 24 : 30) - 2} /></clipPath>
                <image href={photo} x={n.x - (small ? 24 : 30)} y={n.y - (small ? 24 : 30)} width={(small ? 24 : 30) * 2} height={(small ? 24 : 30) * 2} clipPath={`url(#${clip})`} preserveAspectRatio="xMidYMid slice" data-member-photo />
              </>
            ) : (
              <text x={n.x} y={n.y} textAnchor="middle" dominantBaseline="central" style={{ fill: "var(--surface)", fontSize: small ? 17 : 20, fontWeight: 600 }}>{initials(n.label)}</text>
            )}
          </g>
        );
      case "project": {
        const s = small ? 16 : 20;
        return (
          <g data-node="project">
            <rect x={n.x - s / 2} y={n.y - s / 2} width={s} height={s} rx={4} style={{ fill: "var(--surface)", stroke: "var(--text)", strokeWidth: 2 }} />
            {labels && <NodeLabelText n={n} />}
          </g>
        );
      }
      case "milestone":
        return <circle data-node="milestone" cx={n.x} cy={n.y} r={small ? 6 : 7} style={{ fill: "var(--ok)" }} />;
      case "more":
        return (
          <g data-node="more">
            <circle cx={n.x} cy={n.y} r={small ? 13 : 15} style={{ fill: "var(--surface)", stroke: "var(--muted)", strokeWidth: 1.5, strokeDasharray: "3 3" }} />
            <text x={n.x} y={n.y} textAnchor="middle" dominantBaseline="central" style={{ fill: "var(--muted)", fontSize: small ? 11 : 12, fontWeight: 600 }}>{n.label.replace(/ more$/, "")}</text>
          </g>
        );
      case "person":
        return (
          <g data-node="person">
            <circle cx={n.x} cy={n.y} r={small ? 15 : 17} style={{ fill: "var(--surface)", stroke: "var(--ok)", strokeWidth: 2.5 }} />
            <text x={n.x} y={n.y} textAnchor="middle" dominantBaseline="central" style={{ fill: "var(--text)", fontSize: small ? 12 : 13, fontWeight: 600 }}>{initials(n.label)}</text>
          </g>
        );
      case "org": {
        const s = small ? 21 : 22;
        return (
          <g data-node="org">
            <rect x={n.x - s / 2} y={n.y - s / 2} width={s} height={s} rx={4} transform={`rotate(45 ${n.x} ${n.y})`} style={{ fill: "var(--surface-2)", stroke: "var(--text)", strokeWidth: 1.75 }} />
            {small && <text x={n.x} y={n.y} textAnchor="middle" dominantBaseline="central" style={{ fill: "var(--text)", fontSize: 10, fontWeight: 600 }}>{initials(n.label)}</text>}
            {labels && <NodeLabelText n={n} />}
          </g>
        );
      }
    }
  })();
  return n.href ? <a href={n.href} tabIndex={-1}><title>{tip}</title>{body}</a> : <g><title>{tip}</title>{body}</g>;
}

/** A project's or organization's name, where lib/proof-graph.ts labelFor puts it (beside a project's line, outward from an organization). */
function NodeLabelText({ n }: { n: GraphNode }) {
  const l = labelFor(n);
  if (!l) return null;
  return <text x={l.x} y={l.y} textAnchor={l.anchor} dominantBaseline={l.baseline} style={{ ...halo, fill: "var(--text)", fontSize: l.size, fontWeight: 500 }}>{l.text}</text>;
}

/** The same facts as a list: every project, result, signer and where they're from (nothing folded). */
function GraphList({ graph }: { graph: ProofGraph }) {
  return (
    <details className="group/graph-list mt-3">
      <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-lg border border-line px-3 text-[13px] font-medium hover:bg-hover [&::-webkit-details-marker]:hidden">
        Show as a list
        <ChevronDown aria-hidden="true" className="ml-auto size-4 text-muted transition-transform group-open/graph-list:rotate-180" />
      </summary>
      <ul data-proof-graph-list className="mt-3 space-y-4 text-sm">
        {graph.facts.map((p) => (
          <li key={p.project.id}>
            <p className="font-semibold">{p.project.title}</p>
            <ul className="mt-1.5 space-y-2 border-l border-line pl-3">
              {p.milestones.map((m) => (
                <li key={m.id}>
                  <Link href={`/v/${encodeURIComponent(m.id)}`} prefetch={false} className="font-medium underline-offset-4 hover:underline">{m.title}</Link>
                  {m.achieved_on && <span className="text-muted"> · {verifyDay(m.achieved_on)}</span>}
                  <ul className="mt-0.5 text-text-2">
                    {m.signatures.map((s) => (
                      <li key={s.personKey}>
                        Signed by <Link href={s.personHref} prefetch={false} className="text-text underline-offset-4 hover:underline">{s.person}</Link>
                        {[s.role, s.title].filter(Boolean).length > 0 && <>, {[s.role, s.title].filter(Boolean).join(", ")}</>}
                        {s.org && <> · <Link href={s.orgHref} prefetch={false} className="text-text underline-offset-4 hover:underline">{s.org}</Link></>}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </details>
  );
}
