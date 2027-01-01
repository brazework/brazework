import type { Metadata } from "next";
import Link from "next/link";
import { cache, Suspense } from "react";
import type { Look } from "@/app/(app)/feed/look";
import "@/components/app/ground.css";
import { EveryResult } from "@/components/folio/folio";
import { Behind } from "@/components/folio/about-cards";
import { AskWork } from "@/components/folio/ask-work";
import { Gallery, type Piece } from "@/components/folio/gallery";
import { skillsIn } from "@/lib/outside";
import type { BrainFact } from "@/lib/record-brain";
import { Avatar, Logo } from "@/components/ui";
import { mediaUrl } from "@/lib/media";
import { readArranged, skillsFrom, type Made, type Result } from "@/lib/portfolio";
import { cleanLinks, linkName, openToLabel } from "@/lib/profile-meta";
import { kindOfFile } from "@/lib/project-file-types";
import { signedOn, signerRole } from "@/lib/signed-result";
import { createClient } from "@/lib/supabase/server";

// A member's public portfolio (supabase/portfolio.sql): one address for a recruiter with no account. Public projects and
// signed results only, while its owner keeps it on. Not indexed: they hand out the link themselves.
type Raw = Record<string, unknown> & {
  person: { id: string; first: string; last: string; headline: string; bio: string; field: string; location: string; grad_year: number | null; type: string; avatar: string; open_to: string[] | null; links: unknown };
  projects: (Made & { files: { id: number; name: string }[]; photos?: string[] })[];
  results: { id: string; title: string; detail: string; project_id: string; reviewer_name: string; reviewer_role: string; vouched_by: string; community_name: string; in_class?: boolean; on: string }[];
};
const load = cache(async (handle: string): Promise<Raw | null> => {
  if (!/^[a-z0-9-]{3,40}$/i.test(handle)) return null;
  const { data } = await (await createClient()).rpc("public_portfolio", { p_handle: handle });
  return (data as Raw | null) ?? null;
});

export async function generateMetadata({ params }: PageProps<"/by/[handle]">): Promise<Metadata> {
  const d = await load((await params).handle), robots = { index: false, follow: false };
  if (!d) return { title: "Portfolio not found", robots };
  const n = d.results.length;
  return { title: `${d.person.first} ${d.person.last}`.trim(), description: `${d.person.headline ? `${d.person.headline}. ` : ""}${n ? `${n} ${n === 1 ? "result" : "results"} signed by the people who saw them.` : "Work on Brazework."}`, robots };
}

export default function PortfolioPage({ params }: PageProps<"/by/[handle]">) {
  return (
    <main className="app-type app-backdrop min-h-dvh text-text">
      <div className="mx-auto flex min-h-dvh max-w-[76rem] flex-col px-4 py-6 sm:px-8 sm:py-10">
        <div className="mb-6 flex items-center justify-between gap-4"><Link href="/" prefetch={false} aria-label="Brazework home"><Logo /></Link></div>
        <Suspense fallback={<div className="h-96 shimmer rounded-2xl" aria-busy="true" />}><Portfolio params={params} /></Suspense>
      </div>
    </main>
  );
}

async function Portfolio({ params }: { params: PageProps<"/by/[handle]">["params"] }) {
  const { handle } = await params, d = await load(handle);
  if (!d) return (
    <section className="mt-12 flex flex-1 flex-col items-start"><h1 className="text-3xl font-semibold tracking-tight">No portfolio at this link</h1><p className="mt-3 max-w-md text-muted">The link may be mistyped, or its owner turned it off.</p><Link href="/" prefetch={false} className="mt-8 inline-flex h-11 items-center rounded-full bg-accent px-5 text-[0.9375rem] font-medium text-on-accent hover:opacity-90">What is Brazework?</Link></section>
  );
  const a = readArranged(d), p = d.person, name = `${p.first} ${p.last}`.trim() || "A Brazework member";
  const titles = new Map(d.projects.map((x) => [x.id, x.title]));
  const results: Result[] = d.results.map((m) => ({ id: m.id, title: m.title, detail: m.detail, project: titles.get(m.project_id) ?? "", by: m.vouched_by || m.reviewer_name || "an officer", role: m.vouched_by ? "" : [signerRole(m.reviewer_role, m.in_class), m.community_name].filter(Boolean).join(", "), on: signedOn(m.on) }));
  const signed = (id: string) => results.filter((_, i) => d.results[i].project_id === id);
  const looksOn = (x: Raw["projects"][number]): Look[] => [...(x.photos ?? []).map((path) => ({ kind: "image" as const, name: "Photo", src: mediaUrl(path) })), ...x.files.flatMap((y) => { const k = kindOfFile(y.name); return k === "image" || k === "video" ? [{ kind: k, name: y.name, src: `/api/portfolio-files/${handle.toLowerCase()}/${y.id}` }] : []; })].slice(0, 5);
  const { skills } = skillsFrom(results, d.projects.map((x) => ({ ...x, tools: x.tools ?? [] })));
  // The order they chose, then signed work with something to look at.
  const rank = (x: Raw["projects"][number]) => (a.lead.includes(x.id) ? 100 - a.lead.indexOf(x.id) : (signed(x.id).length ? 3 : 0) + (looksOn(x).length ? 2 : 0));
  const pieces: Piece[] = (a.lead.length ? d.projects.filter((x) => a.lead.includes(x.id) || signed(x.id).length > 0) : d.projects).sort((x, y) => rank(y) - rank(x)).map((x) => ({ id: x.id, title: x.title, summary: x.summary, tools: x.tools ?? [], done: false, hidden: false, looks: looksOn(x), signed: signed(x.id), waiting: [], takes: [], moments: [],
    does: [...new Set([...skillsIn([x.title, x.summary, ...(x.tools ?? []), ...signed(x.id).flatMap((r) => [r.title, r.detail])].join(". ")), ...skills.filter((k) => (k.signed && signed(x.id).some((r) => r.id === k.signed!.id)) || k.used === x.title).map((k) => k.name)])] }));
  const facts: BrainFact[] = d.results.map((m, n) => ({ id: m.id, title: m.title, detail: m.detail, project: { id: m.project_id, title: titles.get(m.project_id) ?? "" }, on: m.on, signers: [{ name: (m.vouched_by || m.reviewer_name).split(",")[0], role: m.vouched_by ? m.vouched_by.split(",").slice(1).join(",").trim() : results[n].role, from: "" }] }));
  const people = new Set(results.map((r) => r.by)).size, links = cleanLinks(p.links) ?? [], openTo = p.open_to ?? [];
  return (
    <>
      <Gallery who={{ id: p.id, first: p.first }} pieces={pieces} facts={facts} own={false} open={false} read head={<>
        <Avatar first={p.first} last={p.last} size={104} src={p.avatar ? mediaUrl(p.avatar) : null} />
        <div className="ga-id"><h1>{name}</h1>{(p.bio || p.headline) && <p>{p.bio || p.headline}</p>}
          <p className="ga-facts">{[p.bio ? p.headline : "", p.grad_year ? `Class of ${p.grad_year}` : "", p.location].filter(Boolean).join(" · ")}{openTo.length > 0 && <b> · Open to {openTo.map(openToLabel).join(", ").toLowerCase()}</b>}</p>
          {links.length > 0 && <p className="ga-facts flex flex-wrap gap-x-4">{links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="font-medium underline underline-offset-4">{linkName(l)}</a>)}</p>}</div>
        <Link href={`/u/${p.id}`} prefetch={false} className="btn-ink inline-flex min-h-[2.75rem] shrink-0 items-center rounded-full px-5 text-[0.9375rem] font-medium">Message {p.first || "them"}</Link>
      </>} />
      <AskWork member={{ id: p.id, first: p.first }} facts={facts} own={false} read pictures={Object.fromEntries(pieces.flatMap((x) => { const l = x.looks.find((y) => y.kind === "image"); return l ? [[x.id, l.src]] : []; }))} />
      <Behind sections={a.sections} skills={skills} interests={[]} entries={a.entries} results={results} own={false} first={p.first} />
      {results.length > 0 && <div className="fo mt-12"><section aria-labelledby="fo-every"><h2 id="fo-every">{results.length === 1 ? "The signed result" : `All ${results.length} signed results`}</h2><EveryResult results={results} /><p className="mt-4 text-sm text-text-2">By {people} {people === 1 ? "person" : "people"} who saw the work.</p></section></div>}
      <p className="mt-6 max-w-2xl border-t border-line pt-6 text-sm leading-relaxed text-muted">Green means a person who saw that result signed it, with their name on it. It isn&apos;t a test of the skill or an identity check. Everything else is in {p.first || "the member"}&apos;s own words.</p>
      <p className="mt-auto pt-10 text-sm text-muted">Built something? <Link href="/signup" prefetch={false} className="font-medium text-text underline underline-offset-4">Put it on the record</Link></p>
    </>
  );
}
