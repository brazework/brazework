"use client";
import { AnimatePresence, motion } from "motion/react";
import { BadgeCheck, Bell, Building2, ChevronRight, ChevronsUpDown, Compass, LogOut, PanelLeftClose, PanelLeftOpen, Plus, Settings, Sparkles, Sun, SunMoon, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { UpdatesButton, UpdatesDialog, startTour } from "@/components/tour/tour-mount";
import { Avatar, Logo, menuCls, menuItemCls } from "@/components/ui";
import { rememberSide } from "@/lib/signup-path";
import { MyStatus, WithPresence } from "@/components/presence/presence";
import { cn } from "@/lib/forge";
import { openLogBox } from "@/lib/log-box";
import { MENU_PAGES, PLACES, placeIdFor, waiting, type Badges } from "@/lib/places";
import { Ember } from "@/components/ember/ember";
import { ForgeBrain } from "@/components/app/forge-brain";
import { NavTile, TILE } from "@/components/app/nav-tile";
import { PLACE_ICON } from "@/components/app/workspace";

/** The company a member runs for Brazework (organization_admins), if any: BRA-125. */
export type Company = { name: string; home: string } | null;

// The three places of the signed-in app, each answering one question: Home (what did I do, and what
// needs me?), Record (what have I built, and who signed it?) and Opportunities (who needs what I can prove?). The
// list itself, and which place a page belongs to, live in lib/places.ts; here they only get their
// icons. Every other page is a tab inside one of the three, and Torch is the box on every page.

// The icons live with the place bars (components/app/workspace.tsx), so the sidebar and each page agree.
const NAV = PLACES.map((p) => ({ ...p, icon: PLACE_ICON[p.id] }));

// Phones keep one sheet for the few pages that aren't a tab of a place (lib/places.ts MENU_PAGES).
const MENU_ICON: Record<string, typeof Sun> = { "/notifications": Bell, "/settings": Settings };

// One row, one tile, one group card for every part of the sidebar, so the icons line up and match.
const ROW = "group relative flex items-center gap-2.5 rounded-[10px] py-[5px] text-[14.5px] transition";
// Sections are separated by a hairline and a small label, not boxed in cards.
const GROUP = "pt-1";
const GROUP_LABEL = "px-2 pb-1 text-[12.5px] font-medium text-faint";
const TOP_BTN = cn(TILE, "text-faint hover:bg-hover hover:text-text");

function Count({ n, className }: { n: number; className?: string }) {
  if (!n) return null;
  return (
    <span className={cn("grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent-grad px-1 text-[11px] leading-none font-semibold text-on-accent tabular-nums", className)}>
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function SidebarSkeleton() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-[260px] shrink-0 md:block" aria-busy="true">
      <div className="flex h-full flex-col border-r border-line p-3">
      <div className="px-2 pt-2"><Logo /></div>
      <div className="mt-10 flex flex-col gap-2">
        {NAV.map((n) => <div key={n.label} className="h-10 animate-pulse rounded-xl bg-surface/60" />)}
      </div>
      <div className="mt-auto h-16 animate-pulse rounded-2xl bg-surface/60" />
      </div>
    </aside>
  );
}

// Remembered in a cookie (not localStorage) so the server draws it at the right width: no jump on load.
export const SIDEBAR_COOKIE = "forge-sidebar";

export function Sidebar({ first, last, userId, badges, avatar, initialCollapsed = false, clubs = [], builds = [], company = null, signed = null }: { /** Your own projects, newest first. */ builds?: { id: string; name: string }[]; first: string; last: string; userId: string; badges: Badges; avatar?: string | null; /** Results signed on your record; null where that can't be read. */ signed?: number | null; clubs?: { id: string; name: string; image?: string | null }[]; initialCollapsed?: boolean; company?: Company }) {
  const path = usePathname();
  const router = useRouter();
  const nav = NAV;
  const here = placeIdFor(path);
  const torch = path.startsWith("/copilot");
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  };
  return (
    <motion.aside layoutRoot aria-label="Sidebar" className={cn("sticky top-0 isolate z-30 hidden h-dvh shrink-0 transition-[width] duration-300 ease-out motion-reduce:transition-none md:block", collapsed ? "w-[76px]" : "w-[260px]")}>
      {/* A floating glass panel (2026-11-26) over the app's soft lights (globals.css glass-panel). */}
      {/* Sleek pass (2026-11-30, Linear/Mercury-like): flush with the window edge, one 1px line, no floating glass. */}
      <div className="sidebar-sheet flex h-dvh flex-col border-r border-line px-3 py-4">
      <div className={cn("flex items-center gap-1", collapsed ? "flex-col" : "justify-between pr-1 pl-2")}>
        <Link href="/feed" aria-label="Brazework, home" className={cn(collapsed && "mb-2")}><Logo withWord={!collapsed} /></Link>
        <div className={cn("flex items-center gap-1", collapsed && "flex-col")}>
          <button
            type="button"
            data-tour="sidebar-toggle"
            onClick={toggle}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={TOP_BTN}
          >
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </button>
        </div>
      </div>
      {/* The one thing to do, first: it opens the box on the page you're on (lib/log-box.ts). */}
      <button type="button" onClick={() => openLogBox((href) => router.push(href))} aria-label={collapsed ? "Log work" : undefined} title={collapsed ? "Log work" : undefined}
        className={cn("btn-ink mt-5 inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[10px] text-[14.5px] font-semibold", collapsed && "mx-auto w-10")}>
        <Plus className="size-[18px]" strokeWidth={2.3} aria-hidden="true" />{!collapsed && "Log work"}
      </button>
      <nav data-tour="menu" aria-label="Main" className={cn("flex shrink-0 flex-col gap-0.5", "mt-4")}>
        {nav.map((n) => {
          const active = here === n.id;
          const { count, label } = waiting(n, badges);
          return (
            <Link
              key={n.label}
              href={n.href}
              aria-current={active ? "page" : undefined}
              aria-label={count ? label : collapsed ? n.label : undefined}
              title={collapsed ? n.label : undefined}
              className={cn(ROW, collapsed ? "justify-center px-0" : "px-2", active ? "font-semibold text-text" : "text-text-2 hover:bg-hover/60 hover:text-text")}
            >
              {active && <motion.span layoutId="nav-active" className="nav-pill absolute inset-0 rounded-[10px]" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
              <NavTile icon={n.icon} active={active} />
              {!collapsed && <span className="relative">{n.label}</span>}
              <Count n={count} className={collapsed ? "absolute top-0 right-2.5" : "relative ml-auto"} />
            </Link>
          );
        })}
        {/* Torch isn't one of the places: it's who you work with in all of them, so it sits just under them. */}
        <Link href="/copilot" aria-current={torch ? "page" : undefined} aria-label={collapsed ? "Torch" : undefined} title={collapsed ? "Torch" : undefined} className={cn(ROW, collapsed ? "justify-center px-0" : "px-2", torch ? "font-semibold text-text" : "text-text-2 hover:bg-hover/60 hover:text-text")}>
          {torch && <motion.span layoutId="nav-active" className="nav-pill absolute inset-0 rounded-[10px]" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
          <NavTile ember active={torch} />
          {!collapsed && <span className="relative">Torch</span>}
        </Link>
      </nav>
      {/* Your clubs scroll on short screens, so the three places are always whole. */}
      <div className="no-scrollbar -mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-2">
      {/* Your company (BRA-125) has its own menu (app/(company)/company-nav.tsx), so this is one door to it. */}
      {company && (
        <div aria-label="Your company" role="group" data-testid="sidebar-company" className={cn("mt-5 flex flex-col gap-0.5", collapsed ? "items-center border-t border-line pt-4" : GROUP)}>
          {!collapsed && <div className={GROUP_LABEL}>Company</div>}
          <Link href={company.home} onClick={() => rememberSide("company")} title={collapsed ? company.name : undefined}
            className={cn(ROW, collapsed ? "justify-center px-0" : "px-1.5", "text-text-2 hover:bg-hover/70 hover:text-text")}>
            <NavTile icon={Building2} active={false} />
            {!collapsed && <span className="relative truncate">{company.name}</span>}
          </Link>
        </div>
      )}
      {/* What you're working on, one click away: the ones you touched last. */}
      {builds.length > 0 && (
        <div aria-label="Your projects" role="group" className={cn("mt-5 flex flex-col gap-0.5", collapsed ? "items-center border-t border-line pt-4" : GROUP)}>
          {!collapsed && <div className={GROUP_LABEL}>Projects</div>}
          {builds.map((b) => {
            const active = path === `/projects/${b.id}` || path.startsWith(`/projects/${b.id}/`);
            return (
              <Link key={b.id} href={`/projects/${b.id}`} title={collapsed ? b.name : undefined} aria-current={active ? "page" : undefined}
                className={cn(ROW, collapsed ? "justify-center px-0" : "px-1.5", active ? "font-semibold text-text" : "text-text-2 hover:bg-hover/70 hover:text-text")}>
                {active && <motion.span layoutId="build-active" className="nav-pill absolute inset-0 rounded-[10px]" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
                <NavTile letter={b.name} active={active} />
                {!collapsed && <span className="relative truncate">{b.name}</span>}
              </Link>
            );
          })}
        </div>
      )}
      {/* Your clubs, one click away. */}
      {clubs.length > 0 && (
        <div aria-label="Your groups" role="group" className={cn("mt-5 flex flex-col gap-0.5", collapsed ? "items-center border-t border-line pt-4" : GROUP)}>
          {!collapsed && <div className={GROUP_LABEL}>Groups</div>}
          {clubs.map((c) => {
            const active = path.startsWith(`/c/${c.id}`);
            return (
              <Link key={c.id} href={`/c/${c.id}`} title={collapsed ? c.name : undefined} aria-current={active ? "page" : undefined}
                className={cn(ROW, collapsed ? "justify-center px-0" : "px-1.5", active ? "font-semibold text-text" : "text-text-2 hover:bg-hover/70 hover:text-text")}>
                {active && <motion.span layoutId="club-active" className="nav-pill absolute inset-0 rounded-[10px]" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
                <NavTile letter={c.name} image={c.image} active={active} />
                {!collapsed && <span className="relative truncate">{c.name}</span>}
              </Link>
            );
          })}
        </div>
      )}
      </div>
      {!collapsed && signed !== null && (
        <Link href="/profile#proof" className="side-record group mb-2 flex shrink-0 items-center gap-2 rounded-[14px] py-1.5 pr-2.5 pl-1.5 max-[639px]:hidden [@media(max-height:700px)]:hidden">
          <ForgeBrain lit={signed} className="h-14 w-[4.6rem] shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block text-[14.5px] font-semibold text-text tabular-nums">{signed} signed</span>
            <span className="block truncate text-[12.5px] text-muted">{signed ? "See your record" : "Start your record"}</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-text" aria-hidden="true" />
        </Link>
      )}
      <YouMenu first={first} last={last} userId={userId} avatar={avatar} collapsed={collapsed} path={path} org={company?.name} />
      </div>
    </motion.aside>
  );
}

// You, at the foot of the sidebar (BRA-81, as Mercury's): your photo, name and where you are, with an
// up-down chevron that says it opens. The menu rises from it: a header card with you and your online
// status, then your profile, what you've signed and settings, appearance, what's new and the tour,
// and log out at the foot.
function YouMenu({ first, last, userId, avatar, collapsed, path, org }: { first: string; last: string; userId: string; avatar?: string | null; collapsed: boolean; path: string; org?: string | null }) {
  const [open, setOpen] = useState(false);
  const [updates, setUpdates] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // Closes when the page changes, on Escape, and on a click anywhere else.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) { setLastPath(path); setOpen(false); }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("pointerdown", onDown); };
  }, [open]);
  const name = `${first} ${last}`.trim();
  const item = cn(menuItemCls, "rounded-lg py-2");
  return (
    <div ref={box} className="relative shrink-0 border-t border-line/70 pt-2">
      {/* The updates dialog lives outside the menu, so it stays open after the menu closes. */}
      <UpdatesDialog open={updates} onClose={() => setUpdates(false)} />
      <button type="button" data-tour="updates" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="you-menu" aria-label={`${name}: profile, settings and log out`} title={collapsed ? name : undefined}
        className={cn("group flex w-full items-center gap-2.5 rounded-xl text-left transition", open ? "nav-pill" : "hover:bg-hover/60", collapsed ? "justify-center p-1.5" : "p-2")}>
        <WithPresence id={userId} dot="size-2.5"><Avatar first={first} last={last} size={collapsed ? 28 : 34} src={avatar} /></WithPresence>
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-text">{name}</span>
              <span className="block truncate text-xs text-faint">{org || "Your account"}</span>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-faint transition group-hover:text-text" aria-hidden="true" />
          </>
        )}
      </button>
      {/* After the button in the page, so Tab moves from it straight into the list. */}
      <AnimatePresence>
        {open && (
          <motion.div id="you-menu" aria-label="You" initial={{ opacity: 0, y: 8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.97 }} transition={{ type: "spring", stiffness: 520, damping: 36 }}
            className={cn(menuCls, "you-menu absolute bottom-[calc(100%+8px)] left-0 z-50 origin-bottom-left rounded-2xl p-1.5", collapsed ? "w-64" : "right-0")}>
            {/* You: a small card at the head, as on the landing page's signed cards. */}
            <Link href="/profile" onClick={() => setOpen(false)} className="you-card group flex items-center gap-3 rounded-xl p-2.5 transition">
              <Avatar first={first} last={last} size={40} src={avatar} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14.5px] font-medium text-text">{name}</span>
                <span className="block truncate text-xs text-muted">View your profile</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-text" aria-hidden="true" />
            </Link>
            <div className="px-2.5 pt-1.5 pb-1"><MyStatus /></div>
            <div className="my-1 border-t border-line/70" />
            <Link href="/profile#proof" onClick={() => setOpen(false)} className={item}><UserRound className="size-4" /> Your record</Link>
            <Link href="/signed" onClick={() => setOpen(false)} className={item}><BadgeCheck className="size-4" /> What you&apos;ve signed</Link>
            <Link href="/settings" onClick={() => setOpen(false)} className={item}><Settings className="size-4" /> Settings</Link>
            <div className="flex items-center justify-between rounded-lg py-1 pr-1 pl-2.5 text-sm text-text-2">
              <span className="flex items-center gap-2.5"><SunMoon className="size-4" aria-hidden="true" /> Appearance</span>
              <ThemeToggle className={cn(TOP_BTN, "size-8")} />
            </div>
            <div className="my-1 border-t border-line/70" />
            <button type="button" onClick={() => { setOpen(false); setUpdates(true); }} className={item}><Sparkles className="size-4" /> What&apos;s new</button>
            <button type="button" onClick={() => { setOpen(false); startTour(); }} className={item}><Compass className="size-4" /> Take the tour</button>
            <form action="/auth/signout" method="post" className="mt-1 border-t border-line/70 pt-1">
              <button className={item}><LogOut className="size-4" /> Log out</button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Phones: a slim top bar (logo, log, notifications, menu) plus a bottom tab bar with the same three
// places as the sidebar.
export function MobileBar({ first, last, badges, avatar, company = null }: { first: string; last: string; badges: Badges; avatar?: string | null; company?: Company }) {
  const path = usePathname();
  const router = useRouter();
  const TABS = NAV;
  const [sheet, setSheet] = useState(false);
  // Close the sheet when the page changes or Escape is pressed.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setSheet(false);
  }
  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet]);
  const rest = [...(company ? [{ href: company.home, label: company.name, icon: Building2, badge: undefined }] : []), ...MENU_PAGES.map((m) => ({ ...m, icon: MENU_ICON[m.href] ?? Settings }))];
  const restCount = badges.invites;
  const here = placeIdFor(path);
  const tab = (t: (typeof TABS)[number]) => {
    const active = here === t.id;
    const { count, label } = waiting(t, badges);
    return (
      <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} aria-label={label} className={cn("relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium transition active:scale-90", active ? "text-text" : "text-faint")}>
        {active && <motion.span layoutId="tab-pill" className="absolute inset-0.5 rounded-xl bg-hover" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
        <span className="relative">
          <t.icon className="icon-duo size-[22px]" strokeWidth={active ? 2.2 : 1.8} />
          <Count n={count} className="absolute -top-1.5 -right-2.5" />
        </span>
        <span className="relative">{t.label}</span>
      </Link>
    );
  };

  return (
    <>
      {/* Top bar: under the notch / Dynamic Island, padded by the safe area. */}
      <header className="glass fixed inset-x-0 top-0 z-40 flex items-center gap-3 border-x-0 border-t-0 px-5 pt-[calc(env(safe-area-inset-top)+0.625rem)] pb-2.5 md:hidden">
        <Link href="/feed" aria-label="Brazework, home"><Logo /></Link>
        <div className="ml-auto flex items-center gap-2">
          {/* The main thing to do on a phone, said in words: log what you built. It opens the one box there
              is to do that in (lib/log-box.ts), not a sheet of choices. */}
          <button type="button" onClick={() => openLogBox((href) => router.push(href))} aria-label="Log work" className="bg-accent-grad mr-1 inline-flex h-9 items-center gap-1 rounded-lg pr-3 pl-2.5 text-sm font-medium text-on-accent transition active:scale-95">
            <Plus className="size-4" strokeWidth={2.4} /> Log
          </button>
          <Link href="/notifications" aria-label={badges.notifications ? `Notifications, ${badges.notifications} new` : "Notifications"} className="relative grid size-10 place-items-center rounded-full text-text-2 transition hover:bg-hover">
            <Bell className="size-5" />
            <Count n={badges.notifications} className="absolute top-0.5 right-0" />
          </Link>
          <button type="button" onClick={() => setSheet(true)} aria-expanded={sheet} aria-label={restCount ? `Menu and your profile, ${restCount} new` : "Menu and your profile"} className="relative ml-1 rounded-full active:scale-90">
            <Avatar first={first} last={last} size={32} src={avatar} />
            <Count n={restCount} className="absolute -top-1 -right-1" />
          </button>
        </div>
      </header>

      {/* Floating tab bar above the home indicator: the three places, and Torch. */}
      <motion.nav layoutRoot data-tour="menu" aria-label="Main" className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+0.5rem)] z-40 md:hidden">
        <div className="glass grid grid-cols-4 items-center rounded-2xl border border-line p-1 shadow-[var(--shadow-float)]">
          {TABS.map(tab)}
          <Link href="/copilot" aria-current={path.startsWith("/copilot") ? "page" : undefined} className={cn("relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium transition active:scale-90", path.startsWith("/copilot") ? "text-text" : "text-muted")}>
            {path.startsWith("/copilot") && <motion.span layoutId="tab-pill" className="absolute inset-0.5 rounded-xl bg-hover" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <span className="relative grid size-[22px] place-items-center"><Ember size={24} /></span>
            <span className="relative">Torch</span>
          </Link>
        </div>
      </motion.nav>

      <Sheet open={sheet} title="Menu" onClose={() => setSheet(false)}>
        <Link href="/profile" className="mb-3 flex items-center gap-3 rounded-2xl border border-line p-3 transition active:scale-[0.98]">
          <Avatar first={first} last={last} size={44} src={avatar} />
          <span className="min-w-0 flex-1"><span className="block truncate font-medium">{`${first} ${last}`.trim()}</span><span className="block text-xs text-muted">View your profile</span></span>
        </Link>
        <div className="grid grid-cols-3 gap-2">
          {rest.map((n) => {
            const count = n.badge ? badges[n.badge] : 0;
            return (
              <Link key={n.href} href={n.href} onClick={company && n.href === company.home ? () => rememberSide("company") : undefined} className="relative flex min-w-0 flex-col items-center gap-2 rounded-2xl border border-line px-2 py-4 text-xs text-text-2 transition active:scale-95">
                <n.icon className="size-5" />
                <span className="max-w-full truncate">{n.label}</span>
                <Count n={count} className="absolute top-2 right-2" />
              </Link>
            );
          })}
        </div>
        <div className="mt-2 flex items-center justify-between rounded-xl px-3 py-1 text-sm text-muted">Appearance <ThemeToggle /></div>
        <div className="mt-1"><UpdatesButton /></div>
        <button type="button" onClick={() => { setSheet(false); startTour(); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-muted transition hover:bg-hover hover:text-text"><Compass className="size-[18px]" /> Take the tour</button>
        <form action="/auth/signout" method="post" className="mt-1">
          <button className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-muted transition hover:bg-hover hover:text-text"><LogOut className="size-[18px]" /> Log out</button>
        </form>
      </Sheet>
    </>
  );
}

// A bottom sheet that slides up over the page, clear of the home indicator.
function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 bg-bg/60 backdrop-blur-sm md:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            onClick={(e) => e.stopPropagation()}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, i) => { if (i.offset.y > 90 || i.velocity.y > 500) onClose(); }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-line bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line-strong" aria-hidden />
            <div className="mb-3 flex items-center justify-between px-1">
              <span className="text-base font-semibold">{title}</span>
              <button onClick={onClose} aria-label="Close" className="grid size-10 place-items-center rounded-full text-faint hover:bg-hover hover:text-text"><X className="size-4" /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
