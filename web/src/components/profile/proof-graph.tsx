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
      {/* Who signed: the same record as people and the places they're from. */}
      <div className="border-t border-line p-5 sm:p-6">
        <h3 className="text-[13px] font-medium text-muted">Who signed</h3>
        <div className="mt-3">
          <GraphSvg graph={wide} geometry={PROFILE_GEOMETRY} labels photo={member.photo} className="mx-auto hidden max-h-[22rem] sm:block" />
          <GraphSvg graph={phone} geometry={PHONE_GEOMETRY} labels={false} photo={member.photo} className="sm:hidden" />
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
        return <line key={`${e.from}>${e.to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} style={{ stroke: signed ? "var(--ok)" : "var(--border-strong)", strokeWidth: signed ? 1.5 : 1, opacity: signed ? 0.6 : 0.8 }} />;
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
