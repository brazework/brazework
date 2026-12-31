import { ArrowRight, BadgeCheck, Building2 } from "lucide-react";
import Link from "next/link";
import { CommunityBadge } from "@/app/(app)/communities/_components/badge";
import { span, type Arranged, type Entry, type Result, type Skill } from "@/lib/portfolio";
import { evidenceHref } from "@/lib/signed-result";
import { AddEntry, ImportEntries } from "./add-entry";
import type { Moment } from "./builds";
import "./folio.css";
import "./about-cards.css";

// What stands behind the work (2026-12-31): plain type on the page, no boxes. Skills name the result that shows them, jobs and
// schools read as one short history, and the rest is a line each. A part with nothing in it is not drawn; what would help
// most next is said once, in one place (NextStep).

/** The work itself, small, beside the words about it. The words say what it is, so it is decoration to a screen reader. */
function Shot({ src }: { src?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- signed storage links, already sized
  return src ? <img className="bh-shot" src={src} alt="" loading="lazy" decoding="async" /> : null;
}

/** Skills, experience and education, in the order the person chose. */
export function Behind({ sections, skills, interests, entries, results, shots = {}, own, first, runs = "", studies = "" }: { /** The picture of the work behind a signed result, by the result's id. */ shots?: Record<string, string>; sections: Arranged["sections"]; skills: Skill[]; interests: string[]; entries: Entry[]; results: Result[]; own: boolean; first: string; /** What their profile already says. */ runs?: string; studies?: string }) {
  const signed = skills.filter((s) => s.signed).slice(0, 5), used = skills.filter((s) => !s.signed).slice(0, 12), by = new Map(results.map((r) => [r.id, r]));
  const history = (kind: Entry["kind"], known: string) => {
    const list = entries.filter((e) => e.kind === kind), work = kind === "work", title = work ? "Experience" : "Education";
    if (!list.length && !known && !own) return null;
    return (
      <section key={kind} aria-label={title} id={work ? "folio-experience" : "folio-education"}>
        <header><h2>{title}</h2>{own && <span className="flex items-center gap-1">{work && <ImportEntries small />}<AddEntry kind={kind} small /></span>}</header>
        {list.length ? <ol className="bh-en">{list.map((e) => (
          <li key={e.id}><h3>{e.title}</h3><p>{[e.place, span(e)].filter(Boolean).join(" · ")}</p>{e.text && <p className="bh-text">{e.text}</p>}
            {e.proof.flatMap((id) => by.get(id) ?? []).map((r) => <p key={r.id} className="bh-ok"><BadgeCheck aria-hidden="true" /><span><Link prefetch={false} href={evidenceHref(r.id)}>{r.title}</Link>, signed by {r.by.split(",")[0]}</span></p>)}</li>
        ))}</ol> : known ? <p className="bh-known">{known}</p> : <p className="bh-quiet">{work ? "A job, a club team or a shop you help in." : "Your school, or a course you took."}</p>}
        {work && list.length > 0 && <p className="bh-quiet">In {own ? "your" : first ? `${first}'s` : "their"} own words. Green means someone else signed it.</p>}
      </section>
    );
  };
  const parts = {
    work: null, experience: history("work", runs), education: history("study", studies),
    skills: !skills.length && !interests.length ? null : (
      <section key="skills" aria-label="Skills" id="folio-skills" data-main={signed.length > 0 || undefined}>
        <header><h2>{skills.length ? "Skills the work shows" : "Interested in"}</h2></header>
        {signed.length > 0 && <ul className="bh-sk">{signed.map((s) => <li key={s.name} data-shot={!!shots[s.signed!.id] || undefined}><Shot src={shots[s.signed!.id]} /><div><b>{s.name}</b><span><BadgeCheck aria-hidden="true" /><Link prefetch={false} href={evidenceHref(s.signed!.id)}>{s.signed!.title}</Link>, signed by {s.signed!.by.split(",")[0]}</span></div></li>)}</ul>}
        {used.length > 0 && <p className="bh-used">{signed.length > 0 && "Also used: "}{used.map((s) => s.name).join(", ")}</p>}
        {interests.length > 0 && <p className="bh-used">{skills.length > 0 && "Interested in "}{interests.slice(0, 8).map((t, i) => <span key={t}>{i > 0 && ", "}<Link href={`/explore?q=${encodeURIComponent(t)}`}>{t}</Link></span>)}</p>}
      </section>
    ),
  };
  const shown = sections.map((x) => parts[x]).filter(Boolean);
  return shown.length ? <div className="bh" role="group" aria-label={`Behind ${own ? "your" : first ? `${first}'s` : "the"} work`}>{shown}</div> : null;
}

const WHAT = { signed: "Signed", waiting: "Waiting for a signature", update: "Update", start: "Started" } as const;
export type Step = Omit<Moment, "kind"> & { kind: Moment["kind"] | "start" };
/** What happened on the work, newest first: a line each. */
export function Lately({ steps, own }: { steps: Step[]; own: boolean }) {
  // Starting something and saying nothing about it isn't news.
  const show = [...steps].reverse().filter((m) => m.kind !== "start" && m.text).slice(0, 4);
  if (!show.length) return null;
  return (
    <section aria-label="Lately"><header><h2>Lately</h2>{own && <Link className="bh-more" href="/dashboard">Your progress <ArrowRight aria-hidden="true" /></Link>}</header>
      <ol className="bh-la">{show.map((m) => <li key={`${m.kind}${m.id}`} data-kind={m.kind} data-shot={m.look?.kind === "image" || undefined}><Shot src={m.look?.kind === "image" ? m.look.src : undefined} /><span><time>{new Date(m.at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</time><Link href={m.href}>{m.text.split(/\n|(?<=[.!?])\s/)[0]}</Link><em>{m.kind === "signed" && m.by ? `Signed by ${m.by.split(",")[0]}` : WHAT[m.kind]}</em></span></li>)}</ol>
    </section>
  );
}

/** What this person signed for others (Josh, 2026-12-31): the graph runs both ways. Each line says only that they saw that result. */
export function SignedForOthers({ items, first }: { items: { id: string; title: string; on: string; owner: { id: string; name: string } }[]; first: string }) {
  if (!items.length) return null;
  return (
    <section aria-label="Signed for others"><header><h2>Signed for others</h2></header>
      <ol className="bh-la">{items.map((m) => <li key={m.id} data-kind="signed"><span><Link prefetch={false} href={evidenceHref(m.id)}>{m.title}</Link><em>{m.owner.name ? <>For <Link href={`/u/${m.owner.id}`}>{m.owner.name}</Link>{m.on && ` · ${m.on}`}</> : m.on}</em></span></li>)}</ol>
      <p className="bh-quiet">{first || "They"} saw each of these work. A signature says that, and nothing more.</p>
    </section>
  );
}

export function Groups({ clubs, company }: { clubs: { id: string; name: string; role: string; logo_path?: string; accent?: string }[]; company: string | null }) {
  if (!clubs.length && !company) return null;
  return (
    <section aria-label="Groups"><header><h2>Groups</h2></header>
      <ul className="bh-gr">{company && <li><span><i><Building2 aria-hidden="true" /></i><b>{company}</b></span></li>}
        {clubs.slice(0, 5).map((c) => <li key={c.id}><Link href={`/c/${c.id}`}><CommunityBadge id={c.id} name={c.name} size={26} logo={c.logo_path || null} accent={c.accent || null} /><b>{c.name}</b>{c.role !== "member" && <em className="capitalize">{c.role}</em>}</Link></li>)}</ul>
    </section>
  );
}

export function People({ counts, own }: { counts: { followers: number | null; following: number | null; connections: number | null }; own: boolean }) {
  const rows = ([["connections", counts.connections, counts.connections === 1 ? "connection" : "connections"], ["followers", counts.followers, counts.followers === 1 ? "follower" : "followers"], ["following", counts.following, "following"]] as const).filter(([, n]) => !!n);
  if (!rows.length) return null;
  return <section aria-label="People"><header><h2>People</h2></header><ul className="bh-pp">{rows.map(([tab, n, label]) => <li key={tab}>{own ? <Link href={`/network?tab=${tab}`}>{n} {label}</Link> : <>{n} {label}</>}</li>)}</ul></section>;
}

/** The one thing that would help this page most, for its owner: said once, instead of an empty box for every part. */
export function NextStep({ label, why, href, hide }: { label: string; why: string; href: string; hide: React.ReactNode }) {
  return <aside className="nx" aria-label="Next for your page"><i aria-hidden="true" /><p><b>{label}</b><span>{why}</span></p><a href={href}>Do it now <ArrowRight aria-hidden="true" /></a>{hide}</aside>;
}
