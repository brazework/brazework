import Link from "next/link";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { buildProofGraph, graphBounds, graphHeadline, initials, labelFor, PHONE_GEOMETRY, PROFILE_GEOMETRY, type Geometry, type GraphMilestone, type GraphNode, type ProofGraph } from "@/lib/proof-graph";
import { plotTrend, proofTrend, type Trend } from "@/lib/proof-trend";
import { verifyDay } from "@/lib/verify-public";

// The proof graph (lib/proof-graph.ts) as a card: the sentence it makes, the picture, and the same
// facts as a list behind a toggle (the picture is hidden from screen readers; the list is the
// accessible version, and its links are the keyboard path). Two drawings of one graph: a wide one with
// organization names, and a compact one for phones whose initials stay readable at 375px.
// Colour is proof only (docs/design/app.md): green for a signature, ink for everything else.
// On top, the record as a balance (lib/proof-trend.ts): one number, how it moved, and a trend line.

export function ProofGraphCard({ member, milestones, own, action }: { member: { id: string; name: string; photo?: string | null }; milestones: GraphMilestone[]; own: boolean; action?: React.ReactNode }) {
  const wide = buildProofGraph({ member, milestones, geometry: PROFILE_GEOMETRY });
  if (!wide.totals.milestones) return null;
  const phone = buildProofGraph({ member, milestones, geometry: PHONE_GEOMETRY });
  const first = member.name.split(" ")[0] || "this member";
  const trend = proofTrend(wide.facts);
  const t = wide.totals;
  return (
    <section id="proof-graph" data-proof-graph aria-labelledby="proof-graph-title" className="scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow)]">
      {/* The balance: one number, how it moved, and what it's made of, like an account at a bank. */}
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="proof-graph-title" className="text-[13px] font-medium text-muted">Who stands behind {own ? "your" : `${first}'s`} work</h2>
            <p className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
              <span data-proof-total className="text-[2.5rem] leading-none font-semibold tracking-[-0.035em] tabular-nums sm:text-[2.75rem]">{t.milestones}</span>
              <span className="text-[15px] text-text-2">signed {t.milestones === 1 ? "result" : "results"}</span>
              {trend.recent > 0 && (
                <span data-proof-recent className="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_oklab,var(--ok)_12%,transparent)] px-2 py-0.5 text-xs font-medium text-ok tabular-nums">
                  <ArrowUpRight aria-hidden="true" className="size-3.5" />{trend.recent} in the last 90 days
                </span>
              )}
            </p>
            <p data-proof-graph-headline className="mt-2 text-sm text-text-2">{graphHeadline(t)}</p>
          </div>
          {action}
        </div>
        <dl className="mt-5 grid grid-cols-3 divide-x divide-line rounded-xl border border-line">
          <Stat label={t.people === 1 ? "Signer" : "Signers"} value={t.people} />
          <Stat label={t.orgs === 1 ? "Organization" : "Organizations"} value={t.orgs} />
          <Stat label={t.projects === 1 ? "Project" : "Projects"} value={t.projects} />
        </dl>
      </div>
      <TrendChart trend={trend} />
      {/* Who signed: the same record as people and the places they're from, on its own inset panel. */}
      <div className="border-t border-line p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-[13px] font-medium text-muted">Who signed</h3>
          <p aria-hidden="true" className="text-xs text-faint tabular-nums">{t.people} {t.people === 1 ? "signer" : "signers"} · {t.orgs} {t.orgs === 1 ? "organization" : "organizations"}</p>
        </div>
        <div data-proof-graph-panel className="relative mt-3 overflow-hidden rounded-xl border border-line bg-[radial-gradient(circle_at_50%_40%,var(--surface)_0%,var(--surface-2)_75%)] px-3 py-4 sm:px-5 sm:py-6">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--border-strong)_1px,transparent_1px)] [background-size:16px_16px] opacity-50 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_80%)]" />
          <GraphSvg graph={wide} geometry={PROFILE_GEOMETRY} labels photo={member.photo} className="relative mx-auto hidden max-h-[22rem] sm:block" />
          <GraphSvg graph={phone} geometry={PHONE_GEOMETRY} labels={false} photo={member.photo} className="relative sm:hidden" />
        </div>
        <Legend />
        {(wide.hidden.projects > 0 || wide.hidden.milestones > 0) && <p className="mt-1 text-xs text-muted">The picture shows the first {wide.nodes.filter((n) => n.kind === "milestone").length} results; the list has all {wide.totals.milestones}.</p>}
        <GraphList graph={wide} />
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="px-3 py-2.5 sm:px-4 sm:py-3">
      <dt className="text-[12px] text-muted">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold tracking-[-0.02em] tabular-nums">{value}</dd>
    </div>
  );
}

/** Signed results added up over time: a smooth line with a soft fill, quiet gridlines and month marks. */
function TrendChart({ trend }: { trend: Trend }) {
  const W = 600, H = 132;
  const plot = plotTrend(trend, W, H, 14);
  if (!plot || trend.points.length < 1) return null;
  const last = plot.dots[plot.dots.length - 1];
  const pct = (x: number, of: number) => `${(x / of) * 100}%`;
  return (
    <figure data-proof-trend className="relative px-5 sm:px-6" aria-label={`Signed results over time, now ${trend.total}`}>
      <div className="relative h-[132px]">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="proof-trend-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style={{ stopColor: "var(--ok)", stopOpacity: 0.22 }} />
              <stop offset="100%" style={{ stopColor: "var(--ok)", stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          {plot.grid.map((y) => <line key={y} x1={0} x2={W} y1={y} y2={y} vectorEffect="non-scaling-stroke" style={{ stroke: "var(--border)", strokeWidth: 1, strokeDasharray: "2 4" }} />)}
          <line x1={0} x2={W} y1={H} y2={H} vectorEffect="non-scaling-stroke" style={{ stroke: "var(--border)", strokeWidth: 1 }} />
          <path d={plot.area} style={{ fill: "url(#proof-trend-fill)" }} />
          <path d={plot.line} vectorEffect="non-scaling-stroke" style={{ fill: "none", stroke: "var(--ok)", strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" }} />
        </svg>
        {plot.dots.map((d) => (
          <span key={d.day} title={`${monthDay(d.day)} · ${d.total} signed`} style={{ left: pct(d.x, W), top: pct(d.y, H) }}
            className="absolute grid size-4 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full opacity-0 transition-opacity hover:opacity-100">
            <span className="size-2 rounded-full bg-ok ring-2 ring-surface" />
          </span>
        ))}
        {last && (
          <span aria-hidden="true" style={{ left: pct(last.x, W), top: pct(last.y, H) }} className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2">
            <span className="absolute -inset-1.5 animate-ping rounded-full bg-ok/25 [animation-duration:2.4s] motion-reduce:hidden" />
            <span className="relative block size-2.5 rounded-full bg-ok ring-[3px] ring-surface" />
          </span>
        )}
      </div>
      <div aria-hidden="true" className="relative mt-2 mb-1 h-4 text-[11px] whitespace-nowrap text-faint tabular-nums">
        {plot.ticks.map((tk, i) => (
          <span key={tk.label} style={{ left: pct(tk.x, W) }} className={`absolute ${i === 0 ? "" : i === plot.ticks.length - 1 ? "-translate-x-full" : "-translate-x-1/2"}`}>{tk.label}</span>
        ))}
      </div>
    </figure>
  );
}

const monthDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

function Legend() {
  const chip = "inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2 py-0.5";
  return (
    <p aria-hidden="true" className="mt-3 flex flex-wrap gap-1.5 text-[11.5px] text-muted">
      <span className={chip}><span className="block size-2.5 rounded-[3px] border border-border-strong bg-surface shadow-[var(--shadow)]" /> Project</span>
      <span className={chip}><span className="block size-2 rounded-full bg-ok ring-[3px] ring-[color-mix(in_oklab,var(--ok)_18%,transparent)]" /> Signed result</span>
      <span className={chip}><span className="block size-3 rounded-full border-2 border-ok bg-surface" /> Who signed</span>
      <span className={chip}><span className="block size-2.5 rotate-45 rounded-[2px] border border-border-strong bg-surface" /> Their club, school or company</span>
    </p>
  );
}

const halo = { paintOrder: "stroke", stroke: "var(--surface)", strokeWidth: 6, strokeLinejoin: "round" } as const;

/** The drawing. Hidden from screen readers (the list below says the same); its links are mouse-only. */
export function GraphSvg({ graph, geometry, labels, className, photo }: { graph: ProofGraph; geometry: Geometry; labels: boolean; className?: string; photo?: string | null }) {
  const at = new Map(graph.nodes.map((n) => [n.id, n]));
  const small = geometry.width < 600;
  const id = `pg-${small ? "phone" : "wide"}`;
  // Cropped to what's drawn (lib/proof-graph.ts graphBounds), and never drawn bigger than life size, so
  // two results make a neat strip rather than a dot in an empty square.
  const b = graphBounds(graph, { labels });
  return (
    <svg viewBox={`${b.x} ${b.y} ${b.width} ${b.height}`} style={{ maxWidth: b.width }} className={`pg-svg mx-auto h-auto w-full overflow-visible ${className ?? ""}`} aria-hidden="true" focusable="false" data-proof-graph-svg={small ? "phone" : "wide"}>
      <defs>
        {/* A soft lift under every node, like cards on a table. */}
        <filter id={`${id}-lift`} x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="1" stdDeviation="1" floodColor="#0f1012" floodOpacity="0.10" />
          <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#0f1012" floodOpacity="0.10" />
        </filter>
      </defs>
      <style>{GRAPH_CSS}</style>
      {graph.edges.map((e, i) => {
        const a = at.get(e.from)!;
        const z = at.get(e.to)!;
        const signed = z.kind === "person";
        const d = edgePath(a, z);
        return (
          <g key={`${e.from}>${e.to}`}>
            {signed && <path d={d} style={{ fill: "none", stroke: "var(--ok)", strokeWidth: 6, opacity: 0.07, strokeLinecap: "round" }} />}
            <path d={d} pathLength={1} className="pg-edge" style={{ fill: "none", stroke: signed ? "var(--ok)" : "var(--border-strong)", strokeWidth: signed ? 1.75 : 1.25, opacity: signed ? 0.75 : 1, strokeLinecap: "round", animationDelay: `${Math.min(i, 12) * 40}ms` }} />
          </g>
        );
      })}
      {graph.nodes.map((n, i) => <GraphNodeMark key={n.id} n={n} i={i} small={small} labels={labels} photo={photo} clip={`${id}-face`} lift={`url(#${id}-lift)`} />)}
    </svg>
  );
}

// Lines draw in and nodes settle once, on load; nothing moves for people who'd rather it didn't.
const GRAPH_CSS = `
.pg-svg .pg-edge{stroke-dasharray:1;stroke-dashoffset:0;animation:pg-draw .9s cubic-bezier(.2,.7,.2,1) both}
.pg-svg .pg-node{animation:pg-in .5s cubic-bezier(.2,.7,.2,1) both;transform-box:fill-box;transform-origin:center}
.pg-svg a .pg-node,.pg-svg a{cursor:pointer}
.pg-svg a:hover .pg-node{filter:brightness(1.04)}
@keyframes pg-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes pg-in{from{opacity:0;transform:scale(.85)}to{opacity:1;transform:scale(1)}}
@media (prefers-reduced-motion:reduce){.pg-svg .pg-edge,.pg-svg .pg-node{animation:none}}
`;

/** A gentle curve between two nodes: level lines stay straight, the rest bow like an org chart. */
function edgePath(a: GraphNode, z: GraphNode): string {
  if (Math.abs(a.y - z.y) < 1 || Math.abs(a.x - z.x) < 1) return `M${a.x},${a.y} L${z.x},${z.y}`;
  const my = (a.y + z.y) / 2;
  return `M${a.x},${a.y} C${a.x},${my} ${z.x},${my} ${z.x},${z.y}`;
}

function Check({ x, y, r }: { x: number; y: number; r: number }) {
  // The little "signed" badge on a signer, the same green as every signature.
  return (
    <g>
      <circle cx={x} cy={y} r={r} style={{ fill: "var(--ok)", stroke: "var(--surface)", strokeWidth: 2 }} />
      <path d={`M${x - r * 0.45},${y + r * 0.02} L${x - r * 0.1},${y + r * 0.38} L${x + r * 0.5},${y - r * 0.35}`} style={{ fill: "none", stroke: "var(--surface)", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" }} />
    </g>
  );
}

function GraphNodeMark({ n, i, small, labels, photo, clip, lift }: { n: GraphNode; i: number; small: boolean; labels: boolean; photo?: string | null; clip?: string; lift: string }) {
  const tip = [n.label, n.detail].filter(Boolean).join(" · ");
  const delay = { animationDelay: `${120 + Math.min(i, 16) * 35}ms` };
  const body = (() => {
    switch (n.kind) {
      case "member": {
        const r = small ? 24 : 30;
        return (
          <g data-node="member">
            <circle cx={n.x} cy={n.y} r={r + 7} style={{ fill: "none", stroke: "var(--border)", strokeWidth: 1 }} />
            <circle cx={n.x} cy={n.y} r={r + 3.5} style={{ fill: "var(--surface)" }} filter={lift} />
            <g className="pg-node" style={delay}>
              <circle cx={n.x} cy={n.y} r={r} style={{ fill: "var(--text)" }} />
              {photo && clip ? (
                // Their face at the center of their record, ringed in ink like the other nodes.
                <>
                  <clipPath id={clip}><circle cx={n.x} cy={n.y} r={r - 2} /></clipPath>
                  <image href={photo} x={n.x - r} y={n.y - r} width={r * 2} height={r * 2} clipPath={`url(#${clip})`} preserveAspectRatio="xMidYMid slice" data-member-photo />
                </>
              ) : (
                <text x={n.x} y={n.y} textAnchor="middle" dominantBaseline="central" style={{ fill: "var(--surface)", fontSize: small ? 17 : 20, fontWeight: 600, letterSpacing: "-0.02em" }}>{initials(n.label)}</text>
              )}
            </g>
          </g>
        );
      }
      case "project": {
        const s = small ? 18 : 22;
        return (
          <g data-node="project">
            <g className="pg-node" style={delay}>
              <rect x={n.x - s / 2} y={n.y - s / 2} width={s} height={s} rx={6} filter={lift} style={{ fill: "var(--surface)", stroke: "var(--border-strong)", strokeWidth: 1 }} />
              <rect x={n.x - s / 6} y={n.y - s / 6} width={s / 3} height={s / 3} rx={1.5} style={{ fill: "var(--text)" }} />
            </g>
            {labels && <NodeLabelText n={n} />}
          </g>
        );
      }
      case "milestone": {
        const r = small ? 5.5 : 6.5;
        return (
          <g data-node="milestone" className="pg-node" style={delay}>
            <circle cx={n.x} cy={n.y} r={r + 4.5} style={{ fill: "var(--ok)", opacity: 0.14 }} />
            <circle cx={n.x} cy={n.y} r={r} style={{ fill: "var(--ok)", stroke: "var(--surface)", strokeWidth: 2 }} />
          </g>
        );
      }
      case "more":
        return (
          <g data-node="more" className="pg-node" style={delay}>
            <circle cx={n.x} cy={n.y} r={small ? 13 : 15} style={{ fill: "var(--surface)", stroke: "var(--border-strong)", strokeWidth: 1.25, strokeDasharray: "3 3" }} />
            <text x={n.x} y={n.y} textAnchor="middle" dominantBaseline="central" style={{ fill: "var(--muted)", fontSize: small ? 11 : 12, fontWeight: 600 }}>{n.label.replace(/ more$/, "")}</text>
          </g>
        );
      case "person": {
        const r = small ? 15 : 17;
        return (
          <g data-node="person" className="pg-node" style={delay}>
            <circle cx={n.x} cy={n.y} r={r + 4} style={{ fill: "var(--ok)", opacity: 0.1 }} />
            <circle cx={n.x} cy={n.y} r={r} filter={lift} style={{ fill: "var(--surface)", stroke: "var(--ok)", strokeWidth: 2 }} />
            <text x={n.x} y={n.y} textAnchor="middle" dominantBaseline="central" style={{ fill: "var(--text)", fontSize: small ? 11.5 : 12.5, fontWeight: 600, letterSpacing: "-0.01em" }}>{initials(n.label)}</text>
            <Check x={n.x + r * 0.72} y={n.y + r * 0.72} r={small ? 5 : 5.5} />
          </g>
        );
      }
      case "org": {
        const s = small ? 21 : 23;
        return (
          <g data-node="org">
            <g className="pg-node" style={delay}>
              <rect x={n.x - s / 2} y={n.y - s / 2} width={s} height={s} rx={5} transform={`rotate(45 ${n.x} ${n.y})`} filter={lift} style={{ fill: "var(--surface)", stroke: "var(--border-strong)", strokeWidth: 1 }} />
              <text x={n.x} y={n.y} textAnchor="middle" dominantBaseline="central" style={{ fill: "var(--text)", fontSize: small ? 9.5 : 9, fontWeight: 650, letterSpacing: "0.02em" }}>{initials(n.label)}</text>
            </g>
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
  return <text x={l.x} y={l.y} textAnchor={l.anchor} dominantBaseline={l.baseline} style={{ ...halo, fill: "var(--text-2)", fontSize: l.size, fontWeight: 550, letterSpacing: "-0.005em" }}>{l.text}</text>;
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
