import { ArrowRight, BadgeCheck } from "lucide-react";
import Link from "next/link";
import type { Look } from "@/app/(app)/feed/look";
import { WorkLook } from "@/components/app/work-look";
import { SECTIONS, span, type Entry, type Result, type Section, type Skill, type Tone } from "@/lib/portfolio";
import { evidenceHref } from "@/lib/signed-result";
import "./folio.css";

export type Lead = { id: string; title: string; summary: string; look: Look | null; signed: Result[]; hidden?: boolean };

/** The parts of a portfolio, in the order its owner chose. The same on the page members see and on the public address,
 *  where a project's name isn't a link. Every claim carries its proof, or says it has none. */
export function Folio({ tone, sections, lead, skills, also, entries, results, own, open, first, work, add }: {
  /** The owner's and members' page shows every project with its results in place of the picked few. */ work?: React.ReactNode; /** Beside the first heading: add a project. */ add?: React.ReactNode;
  tone: Tone; sections: Section[]; lead: Lead[]; skills: Skill[]; also: string[]; entries: Entry[]; results: Result[]; own: boolean; /** Signed in: projects open. */ open: boolean; first: string;
}) {
  const signedSkills = skills.filter((s) => s.signed), used = new Map<string, string[]>();
  for (const s of skills) if (!s.signed) used.set(s.used, [...(used.get(s.used) ?? []), s.name]);
  const by = new Map(results.map((r) => [r.id, r]));
  const parts: Record<Section, React.ReactNode> = {
    work: work ?? (lead.length > 0 && (
      <ul className="wks">
        {lead.map((p) => (
          <li key={p.id} className="wk" data-look={p.look?.kind ?? "none"}>
            {p.look && <div className="fo-look"><WorkLook look={p.look} alt={p.title} /></div>}
            <div className="wk-about fo-about">
              <h3>{open ? <Link href={`/projects/${p.id}`}>{p.title}</Link> : p.title}</h3>
              {p.summary && p.summary.trim() !== p.title.trim() && <p>{p.summary}</p>}
              {p.signed.length ? p.signed.slice(0, 2).map((r) => <Proof key={r.id} r={r} />) : <p className="fo-none">Not signed yet</p>}
              {p.signed.length > 2 && <p className="fo-none" data-more>and {p.signed.length - 2} more signed</p>}
            </div>
          </li>
        ))}
      </ul>
    )),
    skills: skills.length + also.length > 0 && (
      <>
        {signedSkills.length > 0 && <ul className="fo-skills">{signedSkills.map((s) => <li key={s.name}><b><BadgeCheck aria-hidden="true" />{s.name}</b><p><Link href={evidenceHref(s.signed!.id)} prefetch={false}>{s.signed!.title}</Link><span>Signed by {s.signed!.by}</span></p></li>)}</ul>}
        {used.size > 0 && <ul className="fo-used"><li>Used in {own ? "your" : `${first || "their"}${first ? "'s" : ""}`} projects, not signed yet</li>{[...used].map(([project, names]) => <li key={project}><b>{names.join(", ")}</b> in {project}</li>)}</ul>}
        {also.length > 0 && <p className="fo-also">Also works with {also.join(", ")}.</p>}
      </>
    ),
    experience: <Entries list={entries.filter((e) => e.kind === "work")} by={by} />,
    education: <Entries list={entries.filter((e) => e.kind === "study")} by={by} />,
  };
  const has: Record<Section, boolean> = { work: !!parts.work, skills: !!parts.skills, experience: entries.some((e) => e.kind === "work"), education: entries.some((e) => e.kind === "study") };
  return (
    <div className="fo" data-tone={tone}>
      {sections.filter((s) => has[s] || (own && s === "work")).map((s) => (
        <section key={s} id={s === "work" ? "projects" : `folio-${s}`} data-tour={s === "work" ? "projects-tab" : undefined} aria-labelledby={`fo-${s}`}>
          <div className="fo-h"><h2 id={`fo-${s}`}>{SECTIONS.find((x) => x.id === s)!.label}</h2>{s === "work" && add}</div>
          {has[s] ? parts[s] : <p className="fo-empty">Add a project with a photo or a 3D part, and it leads your page.</p>}
          {s === "experience" && has[s] && <p className="fo-word">Written by {own ? "you" : first || "them"}. Only the results with a green mark were signed by someone else.</p>}
        </section>
      ))}
      {own && (["skills", "experience", "education"] as const).some((s) => !has[s]) && <p className="fo-more">Not on your page yet: {(["skills", "experience", "education"] as const).filter((s) => !has[s]).join(", ").replace(/, ([^,]*)$/, " and $1")}. {has.skills ? "" : "Skills fill in from your projects. "}Use Arrange to add the rest.</p>}
    </div>
  );
}

function Proof({ r }: { r: Result }) {
  return <p className="fo-proof"><BadgeCheck aria-hidden="true" /><span><Link href={evidenceHref(r.id)} prefetch={false}>{r.title}</Link><i>Signed by {r.by}{r.role && `, ${r.role}`}</i></span></p>;
}
function Entries({ list, by }: { list: Entry[]; by: Map<string, Result> }) {
  return (
    <ul className="fo-entries">
      {list.map((e) => (
        <li key={e.id}>
          <span className="tabular-nums">{span(e)}</span>
          <div><h3>{e.title}</h3>{e.place && <p className="fo-place">{e.place}</p>}{e.text && <p>{e.text}</p>}{e.proof.flatMap((id) => by.get(id) ?? []).map((r) => <Proof key={r.id} r={r} />)}</div>
        </li>
      ))}
    </ul>
  );
}
/** Everything signed, one line each: the end of a public portfolio. */
export function EveryResult({ results }: { results: Result[] }) {
  return <ul className="fo-every">{results.map((r) => <li key={r.id}><Proof r={r} /><span>{r.project}{r.on && ` · ${r.on}`}</span><Link href={evidenceHref(r.id)} prefetch={false} aria-label={`Check the signature on ${r.title}`}>Check it <ArrowRight aria-hidden="true" /></Link></li>)}</ul>;
}
