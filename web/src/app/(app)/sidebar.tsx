"use client";
import { AnimatePresence, motion } from "motion/react";
import { BadgeCheck, Bell, Building2, CreditCard, ClipboardCheck, CalendarDays, ChevronRight, ChevronsUpDown, Compass, FolderGit2, GraduationCap, MessageCircle, LayoutDashboard, LogOut, PanelLeftClose, PanelLeftOpen, PenLine, Plus, Search, Settings, Sparkles, Sun, SunMoon, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import { UpdatesButton, UpdatesDialog, startTour } from "@/components/tour/tour-mount";
import { Avatar, Logo, menuCls, menuItemCls } from "@/components/ui";
import { MyStatus, WithPresence } from "@/components/presence/presence";
import { cn } from "@/lib/forge";
import { MENU_PAGES, PLACES, phoneTabsFor, placeIdFor, placesFor, type BadgeKey } from "@/lib/places";
import { NavTile, TILE } from "@/components/app/nav-tile";
import { PLACE_ICON } from "@/components/app/workspace";

export type Badges = Record<BadgeKey, number>;
/** The company a member runs for Brazework (organization_admins), if any: BRA-125. */
export type Company = { name: string; verified: boolean; checks?: boolean } | null;

// The five places of the signed-in app, each answering one question: Home (what needs me?), Projects
// (what am I making?), Clubs (what's my team doing?), Record (what have I done, and who signed it?),
// Chats (who's reaching out?). The list itself, and which place a page belongs to, live in
// lib/places.ts; here they only get their icons. There is no More drawer: every other page sits inside
// one of the five, a tab away (components/app/place-tabs.tsx), and settings are on your avatar.
// The icons live with the place bars (components/app/workspace.tsx), so the sidebar and each page agree.
const NAV = PLACES.map((p) => ({ ...p, icon: PLACE_ICON[p.id] }));
// At a school, School is a place after Home (lib/places.ts placesFor).
const navFor = (atSchool: boolean) => placesFor(atSchool).map((p) => ({ ...p, icon: PLACE_ICON[p.id] }));

// Phones keep one sheet with every page inside the places (lib/places.ts MENU_PAGES).
const MENU_ICON: Record<string, typeof Sun> = { "/notifications": Bell, "/school": GraduationCap, "/events": CalendarDays, "/dashboard": LayoutDashboard, "/settings": Settings };

// One row, one tile, one group card for every part of the sidebar, so the icons line up and match.
const ROW = "group relative flex items-center gap-2.5 rounded-md py-1 text-sm transition";
// Sections are separated by a hairline and a small label, not boxed in cards.
const GROUP = "border-t border-line/70 pt-3";
const GROUP_LABEL = "px-2 py-1.5 text-xs font-medium text-faint";
const TOP_BTN = cn(TILE, "text-faint hover:bg-hover hover:text-text");

function Count({ n, className }: { n: number; className?: string }) {
  if (!n) return null;
  return (
    <span className={cn("grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent-grad px-1 font-mono text-[10px] leading-none text-on-accent tabular-nums", className)}>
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

export function Sidebar({ first, last, userId, badges, avatar, initialCollapsed = false, clubs = [], builds = [], school = null, classes = [], classIds = [], company = null, plus = false }: { first: string; last: string; userId: string; badges: Badges; avatar?: string | null; plus?: boolean; clubs?: { id: string; name: string; image?: string | null }[]; builds?: { id: string; name: string }[]; initialCollapsed?: boolean; school?: string | null; classes?: { id: string; course: string; name: string }[]; classIds?: string[]; company?: Company }) {
  const path = usePathname();
  const nav = navFor(!!school);
  const here = placeIdFor(path, nav, classIds);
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
      <div className="sidebar-sheet flex h-dvh flex-col border-r border-line px-2 py-3">
      <div className={cn("flex items-center gap-1", collapsed ? "flex-col" : "justify-between pr-1 pl-2")}>
        <Link href="/feed" aria-label="Brazework feed" className={cn(collapsed && "mb-2")}><Logo withWord={!collapsed} /></Link>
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
      {/* No buttons above the places: logging work and asking Torch happen in the Ask Torch bar on every
          page (components/ember/ask-bar.tsx). Torch's own page (history, your tools' drafts) is the row
          under the places. */}
      <nav data-tour="menu" aria-label="Main" className={cn("flex shrink-0 flex-col gap-0.5", collapsed ? "mt-6" : "mt-7")}>
        {nav.map((n) => {
          const active = here === n.id;
          const count = n.badge ? badges[n.badge] : 0;
          return (
            <Link
              key={n.label}
              href={n.href}
              aria-current={active ? "page" : undefined}
              aria-label={count ? `${n.label}, ${count} ${n.badge === "signing" ? "to sign" : "new"}` : collapsed ? n.label : undefined}
              title={collapsed ? n.label : undefined}
              className={cn(ROW, collapsed ? "justify-center px-0" : "px-2", active ? "font-medium text-text" : "text-text-2 hover:bg-hover/60 hover:text-text")}
            >
              {active && <motion.span layoutId="nav-active" className="nav-pill absolute inset-0 rounded-md" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
              <NavTile icon={n.icon} active={active} />
              {!collapsed && <span className="relative">{n.label}</span>}
              <Count n={count} className={collapsed ? "absolute top-0 right-2.5" : "relative ml-auto"} />
            </Link>
          );
        })}
        <Link href="/copilot" aria-current={path.startsWith("/copilot") ? "page" : undefined} aria-label="Ask Torch" title={collapsed ? "Torch" : undefined}
          className={cn(ROW, "mt-1", collapsed ? "justify-center px-0" : "px-2", path.startsWith("/copilot") ? "font-medium text-text" : "text-text-2 hover:bg-hover/60 hover:text-text")}>
          {path.startsWith("/copilot") && <motion.span layoutId="nav-active" className="nav-pill absolute inset-0 rounded-md" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
          <NavTile ember active={path.startsWith("/copilot")} />
          {!collapsed && <span className="relative">Torch</span>}
        </Link>
      </nav>
      {/* Your clubs scroll on short screens, so the five places are always whole. */}
      <div className="no-scrollbar -mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-2">
      {/* Your company (BRA-125): a recruiter's tools first, the same row and tile as the groups below.
          Find builders shows once the company is verified, as the page itself requires. */}
      {company && (
        <div aria-label="Your company" role="group" data-testid="sidebar-company" className={cn("mt-5 flex flex-col gap-0.5", collapsed ? "items-center border-t border-line pt-4" : GROUP)}>
          {!collapsed && <div className={GROUP_LABEL}>Company</div>}
          {[
            { href: "/org", label: company.name, icon: Building2, show: true },
            { href: "/talent", label: "Find builders", icon: Search, show: company.verified },
            // Work checks (BRA-133), once work-checks.sql has run and the company is verified.
            { href: "/org/checks", label: "Work checks", icon: ClipboardCheck, show: company.verified && !!company.checks },
          ].filter((l) => l.show).map((l) => {
            // /org/checks lights Work checks, not the company row above it.
            const active = (path === l.href || path.startsWith(`${l.href}/`)) && !(l.href === "/org" && path.startsWith("/org/checks"));
            return (
              <Link key={l.href} href={l.href} title={collapsed ? l.label : undefined} aria-current={active ? "page" : undefined}
                className={cn(ROW, collapsed ? "justify-center px-0" : "px-1.5", active ? "font-medium text-text" : "text-text-2 hover:bg-hover/70 hover:text-text")}>
                {active && <motion.span layoutId="club-active" className="nav-pill absolute inset-0 rounded-md" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
                <NavTile icon={l.icon} active={active} />
                {!collapsed && <span className="relative truncate">{l.label}</span>}
              </Link>
            );
          })}
        </div>
      )}
      {/* Your projects, one click away: the ones you touched last. */}
      {builds.length > 0 && (
        <div aria-label="Your projects" role="group" className={cn("mt-5 flex flex-col gap-0.5", collapsed ? "items-center border-t border-line pt-4" : GROUP)}>
          {!collapsed && <div className={GROUP_LABEL}>Projects</div>}
          {builds.map((b) => {
            const active = path === `/projects/${b.id}` || path.startsWith(`/projects/${b.id}/`);
            return (
              <Link key={b.id} href={`/projects/${b.id}`} title={collapsed ? b.name : undefined} aria-current={active ? "page" : undefined}
                className={cn(ROW, collapsed ? "justify-center px-0" : "px-1.5", active ? "font-medium text-text" : "text-text-2 hover:bg-hover/70 hover:text-text")}>
                {active && <motion.span layoutId="build-active" className="nav-pill absolute inset-0 rounded-md" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
                <NavTile letter={b.name} active={active} />
                {!collapsed && <span className="relative truncate">{b.name}</span>}
              </Link>
            );
          })}
        </div>
      )}
      {/* Your clubs, one click away. */}
      {clubs.length > 0 && (
        <div aria-label="Your clubs" role="group" className={cn("mt-5 flex flex-col gap-0.5", collapsed ? "items-center border-t border-line pt-4" : GROUP)}>
          {!collapsed && <div className={GROUP_LABEL}>Clubs</div>}
          {clubs.map((c) => {
            const active = path.startsWith(`/c/${c.id}`);
            return (
              <Link key={c.id} href={`/c/${c.id}`} title={collapsed ? c.name : undefined} aria-current={active ? "page" : undefined}
                className={cn(ROW, collapsed ? "justify-center px-0" : "px-1.5", active ? "font-medium text-text" : "text-text-2 hover:bg-hover/70 hover:text-text")}>
                {active && <motion.span layoutId="club-active" className="nav-pill absolute inset-0 rounded-md" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
                <NavTile letter={c.name} image={c.image} active={active} />
                {!collapsed && <span className="relative truncate">{c.name}</span>}
              </Link>
            );
          })}
        </div>
      )}
      {/* Your school (BRA-84): a group of its own, the same row and tile as everything else in the
          sidebar, and this term's classes nested under it on a hairline, the course code quiet at the
          right (supabase/school-portal.sql my_classes). */}
      {school && (() => {
        const active = path === "/school";
        return (
          <div aria-label="Your school" role="group" className={cn("mt-5 flex flex-col gap-0.5", collapsed ? "items-center border-t border-line pt-4" : GROUP)}>
            {!collapsed && <div className={GROUP_LABEL}>School</div>}
            <Link href="/school" data-testid="sidebar-school" title={collapsed ? school : undefined} aria-current={active ? "page" : undefined}
              className={cn(ROW, collapsed ? "justify-center px-0" : "px-1.5", active ? "font-medium text-text" : "text-text-2 hover:bg-hover/70 hover:text-text")}>
              {active && <motion.span layoutId="club-active" className="nav-pill absolute inset-0 rounded-md" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
              <NavTile icon={GraduationCap} active={active} />
              {!collapsed && <span className="relative truncate">{school}</span>}
            </Link>
            {classes.length > 0 && (
              <div className={cn("flex flex-col gap-0.5", !collapsed && "ml-[21px] border-l border-line/80 pl-2")}>
                {classes.map((c) => {
                  const on = path.startsWith(`/c/${c.id}`);
                  return (
                    <Link key={c.id} href={`/c/${c.id}`} title={collapsed ? c.name : undefined} aria-current={on ? "page" : undefined}
                      className={cn(ROW, collapsed ? "justify-center px-0" : "px-2", on ? "font-medium text-text" : "text-text-2 hover:bg-hover/70 hover:text-text")}>
                      {on && <motion.span layoutId="club-active" className="nav-pill absolute inset-0 rounded-md" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
                      {collapsed && <NavTile letter={c.course} active={on} />}
                      {!collapsed && <span className="relative min-w-0 flex-1 truncate">{c.name.replace(/^[^·]+·\s*/, "")}</span>}
                      {!collapsed && <span className="relative shrink-0 text-[11px] text-faint tabular-nums">{c.course}</span>}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}
      </div>
      <YouMenu first={first} last={last} userId={userId} avatar={avatar} collapsed={collapsed} path={path} school={school || company?.name} plus={plus} />
      </div>
    </motion.aside>
  );
}

// You, at the foot of the sidebar (BRA-81, as Mercury's): your photo, name and where you are, with an
// up-down chevron that says it opens. The menu rises from it: a header card with you and your online
// status, then your profile, what you've signed and settings, appearance, what's new and the tour,
// and log out at the foot.
function YouMenu({ first, last, userId, avatar, collapsed, path, school, plus = false }: { first: string; last: string; userId: string; avatar?: string | null; collapsed: boolean; path: string; school?: string | null; plus?: boolean }) {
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
    <div ref={box} className="relative mt-2 shrink-0 border-t border-line/70 pt-2">
      {/* The updates dialog lives outside the menu, so it stays open after the menu closes. */}
      <UpdatesDialog open={updates} onClose={() => setUpdates(false)} />
      <button type="button" data-tour="updates" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="you-menu" aria-label={`${name}: profile, settings and log out`} title={collapsed ? name : undefined}
        className={cn("group flex w-full items-center gap-2.5 rounded-xl text-left transition", open ? "nav-pill" : "hover:bg-hover/60", collapsed ? "justify-center p-1.5" : "p-2")}>
        <WithPresence id={userId} dot="size-2.5"><Avatar first={first} last={last} size={collapsed ? 28 : 34} src={avatar} /></WithPresence>
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-text">{name}</span>
              {/* Plus says so here (BRA-145), so a member always knows what they're on. */}
              <span className="flex min-w-0 items-center gap-1.5 text-xs text-faint">{plus && <span className="shrink-0 rounded-full bg-accent/15 px-1.5 py-px text-[10.5px] font-semibold text-accent">Plus</span>}<span className="truncate">{school || "Your account"}</span></span>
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
            {plus && <Link href="/settings#plan" onClick={() => setOpen(false)} className={item}><CreditCard className="size-4" /> Your plan: Plus</Link>}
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

// Phones: a slim top bar (logo, create, notifications, menu) plus a bottom tab bar with the same
// five places as the sidebar.
export function MobileBar({ first, last, badges, avatar, atSchool = false, classIds = [], company = null }: { first: string; last: string; badges: Badges; avatar?: string | null; atSchool?: boolean; classIds?: string[]; company?: Company }) {
  const path = usePathname();
  // Five slots: at a school, School takes Chats' slot and Chats moves up beside the bell.
  const TABS = phoneTabsFor(atSchool).map((p) => ({ ...p, icon: PLACE_ICON[p.id] }));
  const [sheet, setSheet] = useState<"more" | "create" | null>(null);
  // Close the sheet when the page changes or Escape is pressed.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setSheet(null);
  }
  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheet(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet]);
  // A company's admin gets its page and Find builders first in the menu, and Your school shows only
  // to someone at a school, as in the sidebar (BRA-125).
  const companyPages = company ? [{ href: "/org", label: "Company", icon: Building2, badge: undefined }, ...(company.verified ? [{ href: "/talent", label: "Find builders", icon: Search, badge: undefined }] : []), ...(company.verified && company.checks ? [{ href: "/org/checks", label: "Work checks", icon: ClipboardCheck, badge: undefined }] : [])] : [];
  const rest = [...companyPages, ...MENU_PAGES.filter((m) => atSchool || m.href !== "/school").map((m) => ({ ...m, icon: MENU_ICON[m.href] ?? Settings }))];
  const restCount = badges.invites;
  const here = placeIdFor(path, navFor(atSchool), classIds);
  const tab = (t: (typeof TABS)[number]) => {
    const active = here === t.id;
    const count = t.badge ? badges[t.badge] : 0;
    return (
      <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} aria-label={count ? `${t.label}, ${count} ${t.badge === "signing" ? "to sign" : "new"}` : t.label} className={cn("relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium transition active:scale-90", active ? "text-text" : "text-faint")}>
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
        <Link href="/feed" aria-label="Brazework feed"><Logo /></Link>
        <div className="ml-auto flex items-center gap-2">
          {/* The main thing to do on a phone, said in words (redesign 2026-11): log what you built. */}
          <button type="button" onClick={() => setSheet("create")} aria-expanded={sheet === "create"} aria-label="Log work or create" className="bg-accent-grad mr-1 inline-flex h-9 items-center gap-1 rounded-lg pr-3 pl-2.5 text-sm font-medium text-on-accent transition active:scale-95">
            <Plus className="size-4" strokeWidth={2.4} /> Log
          </button>
          {atSchool && (
            <Link href="/messages" aria-label={badges.messages ? `Chats, ${badges.messages} new` : "Chats"} className="relative grid size-10 place-items-center rounded-full text-text-2 transition hover:bg-hover">
              <MessageCircle className="size-5" />
              <Count n={badges.messages} className="absolute top-0.5 right-0" />
            </Link>
          )}
          <Link href="/notifications" aria-label={badges.notifications ? `Notifications, ${badges.notifications} new` : "Notifications"} className="relative grid size-10 place-items-center rounded-full text-text-2 transition hover:bg-hover">
            <Bell className="size-5" />
            <Count n={badges.notifications} className="absolute top-0.5 right-0" />
          </Link>
          <button type="button" onClick={() => setSheet("more")} aria-expanded={sheet === "more"} aria-label={restCount ? `Menu and your profile, ${restCount} new` : "Menu and your profile"} className="relative ml-1 rounded-full active:scale-90">
            <Avatar first={first} last={last} size={32} src={avatar} />
            <Count n={restCount} className="absolute -top-1 -right-1" />
          </button>
        </div>
      </header>

      {/* Floating tab bar above the home indicator: the five places. */}
      <motion.nav layoutRoot data-tour="menu" aria-label="Main" className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+0.5rem)] z-40 md:hidden">
        <div className="glass grid grid-cols-5 items-center rounded-2xl border border-line p-1 shadow-[var(--shadow-float)]">
          {TABS.map(tab)}
        </div>
      </motion.nav>

      <Sheet open={sheet === "create"} title="Log or create" onClose={() => setSheet(null)}>
        <div className="grid grid-cols-2 gap-2">
          {CREATE.map((c) => (
            <Link key={c.label} href={c.href} onClick={(e) => { if (c.href === "/feed#composer" && path === "/feed") { e.preventDefault(); setSheet(null); window.dispatchEvent(new Event("forge:compose")); } }} className="flex flex-col gap-2 rounded-2xl border border-line p-4 text-left transition active:scale-[0.97]">
              <span className="nav-tile grid size-10 place-items-center rounded-xl text-text"><c.icon className="size-5" /></span>
              <span className="text-sm font-medium">{c.label}</span>
              <span className="text-xs leading-snug text-muted">{c.body}</span>
            </Link>
          ))}
        </div>
      </Sheet>

      <Sheet open={sheet === "more"} title="Menu" onClose={() => setSheet(null)}>
        <Link href="/profile" className="mb-3 flex items-center gap-3 rounded-2xl border border-line p-3 transition active:scale-[0.98]">
          <Avatar first={first} last={last} size={44} src={avatar} />
          <span className="min-w-0 flex-1"><span className="block truncate font-medium">{`${first} ${last}`.trim()}</span><span className="block text-xs text-muted">View your profile</span></span>
        </Link>
        <div className="grid grid-cols-3 gap-2">
          {rest.map((n) => {
            const count = n.badge ? badges[n.badge] : 0;
            return (
              <Link key={n.href} href={n.href} className="relative flex flex-col items-center gap-2 rounded-2xl border border-line py-4 text-xs text-text-2 transition active:scale-95">
                <n.icon className="size-5" />
                {n.label}
                <Count n={count} className="absolute top-2 right-2" />
              </Link>
            );
          })}
        </div>
        <div className="mt-2 flex items-center justify-between rounded-xl px-3 py-1 text-sm text-muted">Appearance <ThemeToggle /></div>
        <div className="mt-1"><UpdatesButton /></div>
        <button type="button" onClick={() => { setSheet(null); startTour(); }} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-muted transition hover:bg-hover hover:text-text"><Compass className="size-[18px]" /> Take the tour</button>
        <form action="/auth/signout" method="post" className="mt-1">
          <button className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-muted transition hover:bg-hover hover:text-text"><LogOut className="size-[18px]" /> Log out</button>
        </form>
      </Sheet>
    </>
  );
}

const CREATE = [
  { href: "/feed#composer", label: "Log work", body: "An update, result or question", icon: PenLine },
  { href: "/copilot", label: "Ask Torch", body: "Your AI teammate does the busywork", icon: Sparkles },
  { href: "/profile#projects", label: "Add a project", body: "Show what you built", icon: FolderGit2 },
  { href: "/events", label: "Events", body: "Find one, or host for your club", icon: CalendarDays },
];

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
