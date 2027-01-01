"use client";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, CalendarDays, Check, FolderGit2, Hash, Loader2, MessageSquare, Search, Sparkles, UserPlus, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { joinCommunity } from "@/app/(app)/communities/actions";
import { CommunityBadge } from "@/app/(app)/communities/_components/badge";
import { ConnectDialog } from "@/components/network/connect-dialog";
import { Avatar } from "@/components/ui";
import { Ember } from "@/components/ember/ember";
import { membersLabel, PRIVACY_LABEL } from "@/lib/communities";
import { ASK_PLACEHOLDER, HOME_PLACEHOLDER, askShortcut } from "@/lib/ember-bar";
import { hostOf, linkIn, onlyLink } from "@/lib/link-read";
import { cn } from "@/lib/forge";
import { respondToRequest, sendConnectionRequest } from "@/lib/network";
import { searchForge, type CommunityHit, type PersonHit, type SearchResults } from "@/lib/search";

// The search bar at the top of every signed-in page: people, communities, projects, events and posts
// as you type, with Connect and Join right in the results, and a hand-off to Copilot for questions. Enter (or "See all results") opens /search.
// Press "/" anywhere to jump to it. Inside the Ask Torch bar (components/ember/ask-bar.tsx) it gets
// `onAsk`: then Enter, and the "Ask Torch" row, ask Torch right here instead of opening a page.
// `joined`: Torch's answer hangs from the bar (ask-bar.tsx), so the bar's lower corners square off.
export function GlobalSearch({ onAsk, onType, asking = false, joined = false, attach, uploading = false, big = false, carried = "", answering = false, hint = "", spare = "", go = "Send", dock = false }: { /** Torch's box at the foot of a page: what it finds opens upward. */ dock?: boolean; onType?: (text: string) => void; /** A promise says whether it was taken: the words stay in the box when it wasn't. */ onAsk?: (text: string) => void | Promise<boolean>; /** Home's placeholder. */ hint?: string; /** What to send when there are files and no words. */ spare?: string; go?: string; asking?: boolean; joined?: boolean; attach?: React.ReactNode; uploading?: boolean; answering?: boolean; big?: boolean; carried?: string } = {}) {
  const router = useRouter();
  const path = usePathname();
  const listId = useId();
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // `carried`: words already waiting for them (typed before they signed up), until they type their own.
  const [typed, setQ] = useState<string | null>(null);
  const q = typed ?? carried;
  const [open, setOpen] = useState(false);
  const [res, setRes] = useState<SearchResults | null>(null);
  const [loading, start] = useTransition();

  // Search shortly after typing stops; ignore answers to older queries.
  const latest = useRef("");
  useEffect(() => {
    const query = q.trim();
    latest.current = query;
    // A link is something to read, not a name to look up.
    if (query.length < 2 || onlyLink(query)) return;
    const t = setTimeout(() => start(async () => {
      const r = await searchForge(query, 5).catch(() => null);
      if (latest.current === query) setRes(r);
    }), 220);
    return () => clearTimeout(t);
  }, [q]);

  // Close when the page changes, or on a click outside.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) { setLastPath(path); setOpen(false); }
  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (askShortcut({ key: e.key, metaKey: e.metaKey, ctrlKey: e.ctrlKey, altKey: e.altKey, target: e.target as HTMLElement | null })) { e.preventDefault(); input.current?.focus(); setOpen(true); }
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); window.removeEventListener("keydown", onKey); };
  }, []);

  // Arrow keys move through the results; Escape closes.
  const move = (dir: 1 | -1) => {
    const items = [...(box.current?.querySelectorAll<HTMLElement>("[data-result]") ?? [])];
    if (!items.length) return;
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = at === -1 ? (dir === 1 ? 0 : items.length - 1) : at + dir;
    if (next < 0) { input.current?.focus(); return; }
    items[Math.min(next, items.length - 1)]?.focus();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { setOpen(false); input.current?.focus(); }
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); move(1); }
    if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
  };

  const query = q.trim();
  // On Home the box is for writing: names show up only while it still looks like a name.
  const showPanel = open && !answering && query.length >= 2 && (!big || (query.split(/\s+/).length <= 2 && !!res && res.query === query && res.people.length + res.communities.length + res.projects.length + res.events.length > 0));
  // Only show answers for what is typed now; anything older reads as still searching.
  const link = onAsk && onlyLink(query) ? hostOf(linkIn(query)) : "";
  const cur = res && res.query === query ? res : null;
  const nothing = cur && !cur.people.length && !cur.communities.length && !cur.projects.length && !cur.events.length && !cur.posts.length;
  const askInside = (
    <>
      <span className="bg-accent-grad grid size-9 shrink-0 place-items-center rounded-xl text-on-accent"><Sparkles className="size-4" /></span>
      <span className="min-w-0"><span className="block truncate font-medium">{link ? `Read ${link} and fill in a card` : <>Ask Torch: &ldquo;{query}&rdquo;</>}</span><span className="block text-xs text-faint">{link ? "Torch opens the page and writes it up. You check it first" : onAsk ? "Answers or drafts for you to approve" : "Answers with clubs, events and people from Brazework"}</span></span>
      {onAsk && <kbd className="ml-auto hidden font-mono text-[10px] text-faint sm:block" aria-hidden="true">↵</kbd>}
    </>
  );
  const rowCls = "flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left text-sm transition hover:bg-hover focus:bg-hover focus:outline-none";
  const askHere = () => {
    if (!onAsk || !(query || spare) || uploading || asking) return;
    const taken = onAsk(query || spare);
    setOpen(false);
    if (taken instanceof Promise) void taken.then((ok) => { if (ok) setQ(""); }); else setQ("");
  };
  const askRow = onAsk
    ? <button type="button" data-result onClick={askHere} className={rowCls}>{askInside}</button>
    : cur && <Link data-result href={`/copilot?q=${encodeURIComponent(query)}`} className={rowCls}>{askInside}</Link>;

  return (
    <div ref={box} className="relative" onKeyDown={onKeyDown}>
      <form
        role="search"
        aria-label={onAsk ? "Ask Torch or search Brazework" : "Search Brazework"}
        onSubmit={(e) => { e.preventDefault(); if (onAsk) return askHere(); if (!query) return; { setOpen(false); router.push(`/search?q=${encodeURIComponent(query)}`); } }}
        className={cn("flex items-center gap-2.5 border border-line bg-surface", big ? "home-field rounded-2xl" : dock ? "dock-field" : "h-10 rounded-lg px-3", "transition hover:border-line-strong focus-within:border-line-strong focus-within:ring-[3px] focus-within:ring-text/8", joined && !dock && "rounded-b-none")}
      >
        {/* The Torch bar (redesign stage 1): one bar to search, jump anywhere or ask Torch. Typing searches
            right here; the button at the end (or ⌘K) opens the palette, the way into Torch. */}
        {loading || asking ? <Loader2 className="size-[18px] shrink-0 animate-spin text-faint" /> : <span className="grid size-[18px] shrink-0 place-items-center" aria-hidden="true"><Ember size={18} /></span>}
        <label htmlFor="forge-search" className="sr-only">{onAsk ? "Ask Torch or search Brazework" : "Search Brazework"}</label>
        <input
          ref={input}
          id="forge-search"
          data-tour="search"
          type="search"
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); onType?.(e.target.value); }}
          onFocus={() => setOpen(true)}
          placeholder={answering ? hint && !hint.startsWith("Ask") ? hint : "Answer Torch here…" : dock ? hint || ASK_PLACEHOLDER : big ? hint || HOME_PLACEHOLDER : onAsk ? ASK_PLACEHOLDER : "Ask Torch, search, or jump anywhere"}
          autoComplete="off"
          aria-controls={showPanel ? listId : undefined}
          className={cn("min-w-0 flex-1 bg-transparent outline-none", big ? "h-10 text-[1rem]" : "text-[0.9375rem]", " placeholder:text-faint [&::-webkit-search-cancel-button]:hidden")}
        />
        {/* Hand Torch a photo or video of the work with what you did. */}
        {attach}
        {big ? (
          <button type="submit" disabled={uploading || asking || !(query || spare)} className="home-send">{asking ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ArrowUp className="size-4" aria-hidden="true" />} {go}</button>
        ) : dock ? (
          <button type="submit" aria-label="Ask Torch" disabled={uploading || asking || !query} className="dock-send"><ArrowUp className="size-4" aria-hidden="true" /></button>
        ) : q ? (
          <button type="button" onClick={() => { setQ(""); input.current?.focus(); }} aria-label="Clear search" className="grid size-7 place-items-center rounded-full text-faint hover:bg-hover hover:text-text"><X className="size-4" /></button>
        ) : (
          <button type="button" onClick={() => window.dispatchEvent(new Event("forge:palette"))} aria-label={onAsk ? "Jump anywhere (Command K)" : "Ask Torch, or jump anywhere (Command K)"}
            className="hidden shrink-0 items-center gap-1.5 rounded-md px-1.5 py-1 text-xs text-muted transition hover:bg-hover hover:text-text sm:inline-flex">
            {onAsk ? "Jump" : "Ask Torch"} <kbd className="rounded border border-line px-1 py-px font-mono text-[10px] text-faint" aria-hidden="true">⌘K</kbd>
          </button>
        )}
      </form>

      <AnimatePresence>
        {showPanel && (
          <motion.div
            id={listId}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className={cn("absolute inset-x-0 z-50", dock ? "bottom-[calc(100%+8px)]" : "top-[calc(100%+6px)]", " max-h-[70dvh] overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-[var(--shadow-float)]")}
          >
            <p className="sr-only" aria-live="polite">
              {cur ? `${cur.people.length} people, ${cur.communities.length} communities, ${cur.projects.length} projects, ${cur.events.length} events, ${cur.posts.length} posts` : "Searching"}
            </p>
            {!cur && !link && <div className="flex items-center gap-2 px-3 py-4 text-sm text-muted"><Loader2 className="size-4 animate-spin" /> Searching…</div>}
            {(onAsk || cur?.question) && askRow}
            {cur && cur.topics.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 px-3 pt-2 pb-1">
                {cur.topics.map((t) => <Link key={t} data-result href={`/explore?q=${encodeURIComponent(t)}`} className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-xs text-text-2 transition hover:bg-hover"><Hash className="size-3" /> {t}</Link>)}
              </div>
            )}
            {nothing && <p className="px-3 py-4 text-sm text-muted">Nothing on Brazework matches &ldquo;{query}&rdquo; yet. Try a name, a field, a club or a topic.</p>}
            {cur && cur.people.length > 0 && (
              <section aria-label="People">
                <h3 className="px-3 pt-2 pb-1 font-mono text-[10px] tracking-wide text-faint uppercase">People</h3>
                <ul>{cur.people.map((p) => <PersonResult key={p.id} p={p} />)}</ul>
              </section>
            )}
            {cur && cur.communities.length > 0 && (
              <section aria-label="Communities">
                <h3 className="px-3 pt-3 pb-1 font-mono text-[10px] tracking-wide text-faint uppercase">Communities</h3>
                <ul>{cur.communities.map((c) => <CommunityResult key={c.community.id} hit={c} />)}</ul>
              </section>
            )}
            {cur && cur.projects.length > 0 && (
              <section aria-label="Projects">
                <h3 className="px-3 pt-3 pb-1 font-mono text-[10px] tracking-wide text-faint uppercase">Projects</h3>
                <ul>{cur.projects.map((x) => (
                  <li key={x.id}><Link data-result href={`/u/${x.ownerId}#projects`} className="flex items-center gap-3 rounded-lg px-2.5 py-2 transition hover:bg-hover focus:bg-hover focus:outline-none">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted"><FolderGit2 className="size-4" /></span>
                    <span className="min-w-0"><span className="block truncate text-sm font-medium">{x.title}</span><span className="block truncate text-xs text-faint">{x.owner}{x.status === "completed" ? " · Completed" : " · In progress"}</span></span>
                  </Link></li>
                ))}</ul>
              </section>
            )}
            {cur && cur.events.length > 0 && (
              <section aria-label="Events">
                <h3 className="px-3 pt-3 pb-1 font-mono text-[10px] tracking-wide text-faint uppercase">Events</h3>
                <ul>{cur.events.map((x) => (
                  <li key={x.id}><Link data-result href={`/events/${x.id}`} className="flex items-center gap-3 rounded-lg px-2.5 py-2 transition hover:bg-hover focus:bg-hover focus:outline-none">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted"><CalendarDays className="size-4" /></span>
                    <span className="min-w-0"><span className="block truncate text-sm font-medium">{x.title}</span><span className="block truncate text-xs text-faint">{new Date(x.starts_at).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} · {x.type} · {x.format}</span></span>
                  </Link></li>
                ))}</ul>
              </section>
            )}
            {cur && cur.posts.length > 0 && (
              <section aria-label="Posts">
                <h3 className="px-3 pt-3 pb-1 font-mono text-[10px] tracking-wide text-faint uppercase">Posts</h3>
                <ul>{cur.posts.map((x) => (
                  <li key={x.id}><Link data-result href={`/post/${x.id}`} className="flex items-center gap-3 rounded-lg px-2.5 py-2 transition hover:bg-hover focus:bg-hover focus:outline-none">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted"><MessageSquare className="size-4" /></span>
                    <span className="min-w-0"><span className="block truncate text-sm">{x.body}</span><span className="block truncate text-xs text-faint">{x.author}</span></span>
                  </Link></li>
                ))}</ul>
              </section>
            )}
            {!onAsk && cur && !cur.question && askRow}
            {cur && !nothing && (
              <Link data-result href={`/search?q=${encodeURIComponent(query)}`} className="mt-1 flex items-center justify-center gap-2 rounded-lg px-2.5 py-2.5 text-sm text-muted transition hover:bg-hover hover:text-text focus:bg-hover focus:outline-none">
                <Search className="size-4" /> See all results for &ldquo;{query}&rdquo;
              </Link>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const pill = "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition disabled:opacity-60";
const primaryPill = cn(pill, "bg-accent-grad text-on-accent active:scale-95");
const donePill = cn(pill, "border border-line text-muted");

function PersonResult({ p }: { p: PersonHit }) {
  const name = `${p.firstName} ${p.lastName}`.trim() || "Brazework member";
  const [status, setStatus] = useState(p.relationship.status);
  const [asking, setAsking] = useState(false);
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const run = (next: typeof status, fn: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const before = status;
      setErr("");
      setStatus(next);
      const r = await fn().catch(() => ({ ok: false, message: "Couldn't do that. Check your connection." }));
      if (!r.ok) { setStatus(before); setErr(r.message); }
    });
  const sub = p.shared.length ? `Shares ${p.shared.slice(0, 2).join(", ")}` : p.headline || p.field;

  return (
    <li className="flex items-center gap-3 rounded-lg px-2.5 py-2 transition hover:bg-hover">
      <Link data-result href={`/u/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-text">
        <Avatar first={p.firstName} last={p.lastName} size={36} src={p.avatar} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{name}</span>
          {sub && <span className={cn("block truncate text-xs", p.shared.length ? "text-accent" : "text-faint")}>{sub}</span>}
          {err && <span role="alert" className="block text-xs text-danger">{err}</span>}
        </span>
      </Link>
      {status === "none" && <button type="button" data-result disabled={pending} onClick={() => setAsking(true)} className={primaryPill}><UserPlus className="size-3.5" /> Connect</button>}
      {status === "sent" && <span className={donePill}>Pending</span>}
      {status === "received" && p.relationship.connId && (
        <button type="button" data-result disabled={pending} onClick={() => run("connected", () => respondToRequest(p.relationship.connId!, true))} className={primaryPill}><Check className="size-3.5" /> Accept</button>
      )}
      {status === "connected" && <span className={donePill}><Check className="size-3.5" /> Connected</span>}
      <ConnectDialog
        firstName={p.firstName}
        open={asking}
        onClose={() => setAsking(false)}
        onSend={(note) => { setAsking(false); run("sent", () => sendConnectionRequest(p.id, note)); }}
      />
    </li>
  );
}

function CommunityResult({ hit }: { hit: CommunityHit }) {
  const c = hit.community;
  const [state, setState] = useState<"member" | "requested" | "none">(hit.role ? "member" : hit.requested ? "requested" : "none");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const sub = hit.shared.length ? `Matches ${hit.shared.slice(0, 2).join(", ")}` : `${membersLabel(c.member_count)} · ${PRIVACY_LABEL[c.privacy]}`;

  return (
    <li className="flex items-center gap-3 rounded-lg px-2.5 py-2 transition hover:bg-hover">
      <Link data-result href={`/c/${c.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-text">
        <CommunityBadge id={c.id} name={c.name} size={36} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{c.name}</span>
          <span className={cn("block truncate text-xs", hit.shared.length ? "text-accent" : "text-faint")}>{sub}</span>
          {err && <span role="alert" className="block text-xs text-danger">{err}</span>}
        </span>
      </Link>
      {state === "none" && (
        <button
          type="button"
          data-result
          disabled={pending}
          onClick={() => start(async () => {
            setErr("");
            const r = await joinCommunity(c.id).catch(() => ({ ok: false, message: "Couldn't join. Check your connection.", state: undefined }));
            if (r.ok) setState(c.privacy === "public" ? "member" : "requested");
            else setErr(r.message);
          })}
          className={primaryPill}
        >
          {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Users className="size-3.5" />} {c.privacy === "public" ? "Join" : "Ask to join"}
        </button>
      )}
      {state === "requested" && <span className={donePill}>Requested</span>}
      {state === "member" && <span className={donePill}><Check className="size-3.5" /> Joined</span>}
    </li>
  );
}
