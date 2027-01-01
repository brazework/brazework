"use client";
import { ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, Bookmark, Check, Hammer, Loader2, Search, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { WorkPhoto } from "@/components/work/work-photo";
import type { Pic } from "@/lib/pictures";
import { useSearchParams } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import type { GoalKind } from "@/lib/goals";
import { buildFor } from "@/lib/build-for-actions";
import { lineUp, markApplied, takeOff } from "@/lib/lineup-actions";
import { closesIn, fitsYou, picks, whyThis, type Have, type Kept, type Outside } from "@/lib/outside";
import type { Openings } from "@/lib/outside-load";
import type { WorkKind } from "@/lib/work-kinds";
import { nearOf } from "@/lib/near";
import { CHECKED, WAY_LABEL, type WayKind } from "@/lib/ways";

// Three picked for you, one of them open: what it is, who offers it, what you get, when it closes and why it fits. The ones
// you save line up by date. Everything else is behind the search.
type Change = { ref: string; to: "lined" | "applied" | "off"; item?: Outside };
const move = (s: Kept[], c: Change): Kept[] => (c.to === "off" ? s.filter((x) => x.ref !== c.ref) : s.some((x) => x.ref === c.ref) ? s.map((x) => (x.ref === c.ref ? { ...x, state: c.to as Kept["state"] } : x)) : c.item ? [...s, { ...c.item, state: "lined" }] : s);
const KIND: Partial<Record<GoalKind, string[]>> = { research: ["research"], grad: ["research"], competition: ["competition"], funding: ["funding"], internship: ["internship", "research"] };
const ONE: Record<WayKind, string> = { research: "Research place", internship: "Internship", competition: "Competition", funding: "Funding", "open source": "Open source project", mentor: "Mentoring" };
const checkedOn = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
const kindOf = (o: Outside) => (o.way ? ONE[o.way as WayKind] : /\b(intern|internship|co-?op)\b/i.test(o.title) ? "Internship" : "Job");
/** A posting can list five offices; two say enough. */
const placeOf = (p: string) => { const all = p.split(/;\s*/); return all.length > 2 ? `${all[0]} and ${all.length - 1} other places` : all.join(" or "); };
const EASE = [0.16, 1, 0.3, 1] as const;

export function Picks({ open, ways, lineup: saved, have, mine, saves, builds = false, torch, kind, today, pics, where = "", trending = [] }: Openings & { /** The place the member typed on their profile; nothing is ever read from the browser. */ where?: string; /** Photos behind your signed results. */ pics: Record<string, Pic[]>; saves: boolean; /** Build workspaces are on, so an opening can start one. */ builds?: boolean; torch: boolean; kind: GoalKind | null; today: string }) {
  const calm = useReducedMotion();
  const [lineup, set] = useOptimistic(saved, move), [pending, start] = useTransition();
  const [busy, setBusy] = useState(""), [msg, setMsg] = useState(""), [from, setFrom] = useState(0), [ref, setRef] = useState(useSearchParams().get("pick") ?? ""), [q, setQ] = useState(""), [every, setEvery] = useState(false), [lens, setLens] = useState(useSearchParams().get("kind") ?? "");
  const change = (c: Change) => start(async () => {
    set(c); setMsg(""); setBusy(c.ref);
    const r = await (c.to === "off" ? takeOff(c.ref) : c.item ? lineUp(c.ref) : markApplied(c.ref, c.to === "applied"));
    setMsg(r.ok ? "" : r.message); setBusy("");
  });
  const left = [...ways, ...open].filter((o) => !lineup.some((l) => l.ref === o.ref)), suits = (o: Outside) => fitsYou(o, mine, have, kind);
  // The list below keeps everything for anyone who wants to look, with what suits them first.
  const all = [...left.filter(suits), ...left.filter((o) => !suits(o))];
  // Near where they said they are, and remote, first; the rest keep their order. Nothing is guessed from the browser.
  const near = (o: Outside) => nearOf(o.place, where);
  const ranked = picks(all, lineup, have, kind && KIND[kind] ? (o) => !!o.way && KIND[kind]!.includes(o.way) : kind === "job" ? (o) => !o.way : undefined, 9, { mine, goal: kind });
  const best = where ? [...ranked.filter(near), ...ranked.filter((o) => !near(o))] : ranked;
  // Arriving for one opening (?pick=, from a project page): it's the one open, whichever three it's in.
  const asked = ref ? best.find((o) => o.ref === ref) ?? all.find((o) => o.ref === ref) : undefined, three = asked && !best.slice(from, from + 3).includes(asked) ? [asked, ...best.filter((o) => o !== asked).slice(0, 2)] : best.slice(from, from + 3), at = three.find((o) => o.ref === ref) ?? three[0];
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  // Ways in that you tap instead of read: the kinds that are open now, then the skills asked for most that something here asks for.
  const kinds = [...new Set(all.map(kindOf))], skills = trending.map((t) => t.skill).filter((k) => all.some((o) => o.asks.includes(k))).slice(0, 5);
  const under = lens ? all.filter((o) => kindOf(o) === lens || o.asks.includes(lens)) : all;
  const found = words.length ? under.filter((o) => words.every((w) => [o.title, o.company, o.place, o.note ?? "", kindOf(o), o.way ? WAY_LABEL[o.way as WayKind] : "job", ...o.asks].join(" ").toLowerCase().includes(w))) : under;
  const turn = (by: 1 | -1) => { const n = best.length, i = Math.max(0, best.findIndex((x) => x.ref === at?.ref)), to = (i + by + n) % n; setFrom(Math.floor(to / 3) * 3); setRef(best[to].ref); };
  const dated = [...lineup].sort((a, b) => Number(a.state === "applied") - Number(b.state === "applied") || (a.closes ?? "9999").localeCompare(b.closes ?? "9999"));
  const show = (o: Outside) => { const i = best.findIndex((x) => x.ref === o.ref); if (i >= 0) { setFrom(Math.floor(i / 3) * 3); setRef(o.ref); window.scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); } };

  return (
    <>
      {at ? (
        <section aria-labelledby="picked" className="pk">
          <h2 id="picked" className="sr-only">Picked for you</h2>
          <AnimatePresence mode="wait" initial={false}>
            <motion.article key={at.ref} className="pk-one" initial={calm ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={calm ? undefined : { opacity: 0, y: -8 }} transition={{ duration: 0.35, ease: EASE }}>
              <One o={at} pics={pics} have={have} mine={mine} today={today} torch={torch} building={busy === `build:${at.ref}`} onBuild={builds ? () => start(async () => { setMsg(""); setBusy(`build:${at.ref}`); const r = await buildFor(at.ref); setMsg(r?.ok === false ? r.message : ""); setBusy(""); }) : undefined} saving={busy === at.ref} pending={pending} onSave={saves ? () => change({ ref: at.ref, to: "lined", item: at }) : undefined} />
            </motion.article>
          </AnimatePresence>
          <div className="pk-side">
            {three.filter((o) => o !== at).map((o) => <button key={o.ref} type="button" className="pane" onClick={() => setRef(o.ref)}><span>{kindOf(o)}</span><b>{o.title}</b><em>{o.company}</em><i data-soon={/days|today|tomorrow/.test(closesIn(o.closes, today)) || undefined}>{closesIn(o.closes, today)}</i></button>)}
            {best.length > 3 && <button type="button" className="pk-next" onClick={() => { setFrom(from + 3 < best.length ? from + 3 : 0); setRef(""); }}>Show me three others</button>}
          </div>
          {best.length > 1 && <p className="pk-turn"><button type="button" aria-label="The one before" onClick={() => turn(-1)}><ArrowLeft aria-hidden="true" /></button><button type="button" aria-label="The next one" onClick={() => turn(1)}><ArrowRight aria-hidden="true" /></button><span>{where ? <>{best.some(near) ? <>Near <b>{where}</b> and remote first.</> : <>Nothing near <b>{where}</b> today, so these are further away or remote.</>} <Link href="/profile#open-to">Change</Link></> : <Link href="/profile#open-to">Say where you are to see what&apos;s near first</Link>}</span></p>}
        </section>
      ) : <div className="pane pk-none"><b>{lineup.length ? "You've saved everything picked for you" : "Nothing fits yet"}</b><p>Show one thing you made and Torch looks again.</p><Link href="/copilot#log" className="btn-ink">Show your work</Link></div>}
      {msg && <p role="alert" className="text-[max(13px,0.875rem)] text-danger">{msg}</p>}

      {dated.length > 0 && (
        <section aria-labelledby="lineup" className="sv">
          <h2 id="lineup">Saved, by date</h2>
          <ul><AnimatePresence initial={false}>{dated.map((o) => (
            <motion.li key={o.ref} layout={calm ? false : "position"} initial={calm ? false : { opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35, ease: EASE }} data-applied={o.state === "applied" || undefined}>
              <p className="sv-day">{o.closes ? <><b>{new Date(o.closes).getUTCDate()}</b>{new Date(o.closes).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}</> : <span>Any time</span>}</p>
              <p className="sv-what"><a href={o.url} target="_blank" rel="noopener noreferrer nofollow">{o.title}</a><span>{o.company}</span></p>
              <button type="button" aria-pressed={o.state === "applied"} disabled={pending} onClick={() => change({ ref: o.ref, to: o.state === "applied" ? "lined" : "applied" })}>{o.state === "applied" ? <><Check aria-hidden="true" /> Applied</> : "I applied"}</button>
              <button type="button" className="sv-x" aria-label={`Take ${o.title} at ${o.company} off your list`} disabled={pending} onClick={() => change({ ref: o.ref, to: "off" })}><X aria-hidden="true" /></button>
            </motion.li>
          ))}</AnimatePresence></ul>
        </section>
      )}

      <section aria-labelledby="around" className="oplook">
        <div className="oplook-top"><h2 id="around">Look around</h2><label className="oplook-find pane"><Search aria-hidden="true" /><span className="sr-only">Search openings</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Robotics, funding, NASA…" /></label></div>
        <div className="oplook-ways" role="group" aria-label="Show">
          {["", ...kinds, ...skills].map((k) => { const n = k ? all.filter((o) => kindOf(o) === k || o.asks.includes(k)).length : all.length; return <button key={k || "all"} type="button" aria-pressed={lens === k} onClick={() => { setLens(lens === k ? "" : k); setEvery(false); }}>{k || "Everything"} <small>{n}</small></button>; })}
        </div>
        <p className="sr-only" role="status">{words.length ? `${found.length} found` : ""}</p>
        {words.length > 0 && !found.length && <p className="oplook-no">Nothing open matches that right now.</p>}
        {found.length > 0 && <ul>{found.slice(0, every ? 60 : 6).map((o) => <motion.li key={o.ref} layout={calm ? false : "position"} initial={calm ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: EASE }}><div><b>{best.some((x) => x.ref === o.ref) ? <button type="button" onClick={() => show(o)}>{o.title}</button> : <a href={o.url} target="_blank" rel="noopener noreferrer nofollow">{o.title}</a>}</b><span>{o.company}{o.place && `, ${placeOf(o.place)}`}</span></div><em>{o.closes ? closesIn(o.closes, today) : kindOf(o)}</em>{saves && <button type="button" disabled={pending} aria-label={`Save ${o.title} at ${o.company}`} onClick={() => change({ ref: o.ref, to: "lined", item: o })}>{busy === o.ref ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Bookmark aria-hidden="true" />}</button>}</motion.li>)}</ul>}
        {found.length > 6 && <button type="button" className="oplook-all" aria-expanded={every} onClick={() => setEvery(!every)}>{every ? "Show fewer" : `See all ${found.length}`}</button>}
      </section>
    </>
  );
}

function One({ o, pics, have, mine, today, torch, building, onBuild, saving, pending, onSave }: { o: Outside; have: Have; mine: WorkKind[]; today: string; torch: boolean; building: boolean; onBuild?: () => void; saving: boolean; pending: boolean; onSave?: () => void; pics: Record<string, Pic[]> }) {
  const why = whyThis(o, have, mine), left = closesIn(o.closes, today), starts = o.id.startsWith("fsae");
  const proof = why.signed?.title ?? why.logged;
  const draft = `/copilot?q=${encodeURIComponent(`Help me apply for “${o.title}” at ${o.company}.${proof ? ` Start from “${proof}”.` : ""} Draft a short note I can send, using only what's on my record, and tell me what's missing.`)}`;
  const pic = why.signed ? pics[why.signed.id]?.[0] : undefined;
  return (
    <>
      {pic && why.signed && <Link href={`/v/${encodeURIComponent(why.signed.id)}`} prefetch={false} className="pk-pic"><WorkPhoto pic={pic}><b>{why.signed.title}</b><span className="pk-ok">Signed by {why.signed.by}</span></WorkPhoto></Link>}
      <div className="pk-in">
      <p className="pk-kind"><b>{kindOf(o)}</b><span data-soon={/days|today|tomorrow/.test(left) || undefined}>{starts ? left.replace("Closes", "Starts") : left}</span></p>
      <h3>{o.title}</h3>
      <p className="pk-by">{o.company}{o.place && `, ${placeOf(o.place)}`}</p>
      <p className="pk-src">{o.way ? `Checked by hand on ${checkedOn(o.updated || CHECKED)}` : `From ${o.company}'s own job board, read today`}. Gone from their site means gone from here.</p>
      <dl>
        {(o.note || o.pay) && <div><dt>{o.pay ? "What you get" : "Good to know"}</dt><dd>{o.pay && <b>{o.pay}</b>} {o.note}</dd></div>}
        {o.asks.length > 0 && <div><dt>What they look for</dt><dd>{o.asks.slice(0, 5).join(", ")}{o.usOnly && ". Mentions U.S. person or export rules"}</dd></div>}
        <div className="pk-why"><dt>Why it fits you</dt><dd>{why.text}{proof && !pic && <span data-ok={!!why.signed || undefined}>{why.signed ? <><BadgeCheck aria-hidden="true" /> <Link href={`/v/${encodeURIComponent(why.signed.id)}`} prefetch={false}>{why.signed.title}</Link> <em>signed by {why.signed.by}</em></> : <><i aria-hidden="true" /> {why.logged} <em>not signed yet</em></>}</span>}</dd></div>
      </dl>
      <div className="pk-go">
        {/* One main thing: with signed work that fits, write to them; without it, go and build it. */}
        {why.signed && torch && <Link href={draft} className="pk-main">Draft my note with Torch</Link>}
        {onBuild && <button type="button" className={why.signed && torch ? undefined : "pk-main"} disabled={pending} onClick={onBuild}>{building ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Hammer aria-hidden="true" />} Build something for this</button>}
        {onSave && <button type="button" disabled={pending} onClick={onSave}>{saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Bookmark aria-hidden="true" />} Save it</button>}
        {!why.signed && torch && <Link href={draft}>Draft my note with Torch</Link>}
        <a href={o.url} target="_blank" rel="noopener noreferrer nofollow">Read it on their site <ArrowUpRight aria-hidden="true" /></a>
      </div>
      </div>
    </>
  );
}
