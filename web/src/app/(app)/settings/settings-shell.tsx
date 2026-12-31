"use client";
import { Bell, Building2, Check, CreditCard, Eye, Plug, Search, ShieldCheck, UserRound, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { SAVED, type Saved } from "@/lib/saved-note";
import "./settings.css";

// Settings (2026-12-31): five plain groups, one on screen at a time with no page load between them, and a search over all
// of them. Nothing has a save button except a new password: a change is kept as you make it, and the note that says so
// can take it back. Old addresses (/settings#email) still land on their part.
export type Part = { id: string; title: string; desc?: string; /** Words someone might look for it by. */ words?: string; node: React.ReactNode; apart?: boolean };
export type Group = { id: GroupId; parts: Part[] };
type GroupId = "you" | "plan" | "found" | "tools" | "notifications" | "security";
const LOOK: Record<GroupId, { label: string; icon: LucideIcon; line: string }> = {
  you: { label: "You", icon: UserRound, line: "What people see about you, and how Brazework looks." },
  plan: { label: "Your plan", icon: CreditCard, line: "What you have, what it costs and how to change it." },
  found: { label: "Who can find you", icon: Eye, line: "Who sees you, who can write to you, and who can't." },
  tools: { label: "Connected tools", icon: Plug, line: "Torch, and the tools you already work in." },
  notifications: { label: "Notifications", icon: Bell, line: "What comes to your email. Sign-in emails always come." },
  security: { label: "Security", icon: ShieldCheck, line: "Your sign-in, your data and your account." },
};
const MOVED = "settings:moved";
const onHash = (cb: () => void) => { const on = ["hashchange", "popstate", MOVED]; on.forEach((e) => window.addEventListener(e, cb)); return () => on.forEach((e) => window.removeEventListener(e, cb)); };
// Through the router's own history: after a plain #link, saving a change would put the old address back and swap the
// group out from under you.
const goTo = (id: string) => { window.history.pushState(null, "", `#${id}`); window.dispatchEvent(new Event(MOVED)); window.scrollTo({ top: 0 }); };

export function SettingsShell({ groups, company }: { groups: Group[]; company: string | null }) {
  const hash = useSyncExternalStore(onHash, () => window.location.hash.slice(1), () => ""), calm = useReducedMotion();
  const [q, setQ] = useState("");
  const active = groups.find((g) => g.id === hash || g.parts.some((p) => p.id === hash)) ?? groups[0];
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (p: Part) => words.every((w) => `${p.title} ${p.desc ?? ""} ${p.words ?? ""}`.toLowerCase().includes(w));
  const found = words.length ? groups.flatMap((g) => g.parts.filter(hit)) : [];
  // A plain #link or a typed address never passes the router, so its next refresh (after a save) would put the old one back.
  // Handing it over keeps you where you are.
  useEffect(() => { const own = () => { if (window.location.hash.length > 1) window.history.replaceState(null, "", window.location.href); }; own(); window.addEventListener("hashchange", own); return () => window.removeEventListener("hashchange", own); }, []);
  // An address that names one part, like /settings#email, brings it into view.
  useEffect(() => { if (hash && hash !== active.id) document.getElementById(hash)?.scrollIntoView({ block: "start" }); }, [hash, active.id]);
  const parts = words.length ? found : active.parts;
  return (
    <div className="st">
      <nav aria-label="Settings" className="st-nav">
        <label className="st-find"><Search aria-hidden="true" /><span className="sr-only">Search settings</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search settings" /></label>
        <ul>
          {groups.map((g) => { const L = LOOK[g.id]; return <li key={g.id}><a href={`#${g.id}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); setQ(""); goTo(g.id); }} aria-current={!words.length && active.id === g.id ? "page" : undefined}><L.icon aria-hidden="true" />{L.label}</a></li>; })}
          {company && <li><Link href="/org"><Building2 aria-hidden="true" />{company}</Link></li>}
        </ul>
      </nav>
      <div className="st-body">
        <header><h2>{words.length ? (found.length ? `${found.length} found` : "Nothing by that name") : LOOK[active.id].label}</h2><p>{words.length ? (found.length ? "From every part of settings." : "Try another word, like email, password or theme.") : LOOK[active.id].line}</p></header>
        <motion.div key={words.length ? "search" : active.id} className="st-parts" initial={calm ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}>
          {parts.map((p) => <section key={p.id} id={p.id} aria-labelledby={`${p.id}-heading`} className="st-part" data-apart={p.apart || undefined}><h3 id={`${p.id}-heading`}>{p.title}</h3>{p.desc && <p className="st-desc">{p.desc}</p>}<div>{p.node}</div></section>)}
        </motion.div>
      </div>
      <SavedNote />
    </div>
  );
}

/** "Saved", for a few seconds, with a way back. */
function SavedNote() {
  const [at, setAt] = useState<(Saved & { n: number }) | null>(null), calm = useReducedMotion();
  useEffect(() => { const on = (e: Event) => setAt((x) => ({ ...(e as CustomEvent<Saved>).detail, n: (x?.n ?? 0) + 1 })); window.addEventListener(SAVED, on); return () => window.removeEventListener(SAVED, on); }, []);
  useEffect(() => { if (!at) return; const t = setTimeout(() => setAt(null), at.undo ? 7000 : 3500); return () => clearTimeout(t); }, [at]);
  return <div className="st-note" role="status"><AnimatePresence>{at && <motion.p key={at.n} initial={calm ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}><Check aria-hidden="true" />{at.text}{at.undo && <button type="button" onClick={() => { at.undo!(); setAt(null); }}>Undo</button>}</motion.p>}</AnimatePresence></div>;
}
