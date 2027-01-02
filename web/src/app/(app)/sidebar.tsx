"use client";
import { openTorch } from "@/lib/ember-bar";
import { AnimatePresence, motion, useDragControls } from "motion/react";
import { BadgeCheck, ChevronRight, ChevronsUpDown, Compass, LogOut, Plus, Settings, Sparkles, SunMoon, UserRound, X } from "lucide-react";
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
import { PLACES, placeIdFor, tabAt, sideList, tabsOf, waiting, type Badges, type Parts, type SideItem } from "@/lib/places";
import { Ember } from "@/components/ember/ember";
import { BellIcon, CompanyIcon, FindIcon, PanelIcon, type Icon as BzIcon } from "@/components/app/icons";
import { NavTile, TILE } from "@/components/app/nav-tile";
import { PLACE_ICON, TAB_ICON } from "@/components/app/workspace";

/** The company a member runs for Brazework (organization_admins), if any: BRA-125. */
export type Company = { name: string; home: string } | null;

// The three places of the signed-in app, each answering one question: Home (what did I do, and what
// needs me?), Record (what have I built, and who signed it?) and Opportunities (who needs what I can prove?). The
// list itself, and which place a page belongs to, live in lib/places.ts; here they only get their
// icons. Every other page is a tab inside one of the three.

// The icons live with the place bars (components/app/workspace.tsx), so the sidebar and each page agree.
const NAV = PLACES.map((p) => ({ ...p, icon: PLACE_ICON[p.id] }));

// Five places have a row (2026-12-31): Home, Explore, Torch, Portfolio, Openings. The pages inside Portfolio open beneath
// it while you're in it, and what's off the path sits small at the end (lib/places.ts sideList).
const GROUP_NAME: Record<string, string> = { record: "Portfolio", opportunities: "Opportunities" };

// One row, one tile, one group card for every part of the sidebar, so the icons line up and match.
// Collapsed, a row is a square around the same icon in the same spot, so nothing jumps while the width slides.
const ROW = "side-row group relative flex items-center gap-2.5 rounded-xl py-[7px] text-[0.9375rem] transition";
// Sections are separated by a hairline and a small label, not boxed in cards.
const GROUP = "pt-1";
const GROUP_LABEL = "px-2 pb-1 text-[max(12px,0.7812rem)] font-medium text-faint";
const TOP_BTN = cn(TILE, "text-faint hover:bg-hover hover:text-text");

function Count({ n, className }: { n: number; className?: string }) {
  if (!n) return null;
  return (
    <span className={cn("grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent-grad px-1 text-[11px] leading-none font-semibold text-on-accent tabular-nums", className)}>
      {n > 99 ? "99+" : n}
    </span>
  );
}

/** One page in the sidebar. No icon means Torch, which is drawn as itself. */
function SideRow({ href, name, icon, active, collapsed, count = 0, tour, says = "new", under = false, quiet = false }: { under?: boolean; quiet?: boolean; href: string; name: string; icon?: BzIcon; active: boolean; collapsed: boolean; count?: number; tour?: string; says?: string }) {
  return (
    <Link href={href} data-tour={tour} aria-current={active ? "page" : undefined} aria-label={count ? `${name}, ${count} ${says}` : collapsed ? name : undefined} data-tip={name}
      className={cn(ROW, (under || quiet) && "py-[4px]", collapsed ? "px-2" : under ? "pr-2 pl-7 text-[max(13px,0.875rem)]" : "px-2", quiet && "text-[max(12px,0.8438rem)]", active ? "font-semibold text-text" : "text-text-2 hover:bg-hover/60 hover:text-text")}>
      {active && <motion.span layoutId="nav-active" className="nav-pill absolute inset-0 rounded-xl" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
      {icon ? <NavTile icon={icon} active={active} /> : <NavTile ember active={active} />}
      {!collapsed && <span className="side-say relative">{name}</span>}
      <Count n={count} className={collapsed ? "absolute top-0 -right-0.5" : "relative ml-auto"} />
    </Link>
  );
}

export function SidebarSkeleton() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-[272px] shrink-0 p-3 pr-0 md:block" aria-busy="true">
      <div className="sidebar-sheet flex flex-col p-3">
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

export function Sidebar({ first, last, userId, badges, avatar, initialCollapsed = false, clubs = [], company = null, parts }: { /** Which optional pages this member uses (lib/place-parts.ts). */ parts?: Parts; first: string; last: string; userId: string; badges: Badges; avatar?: string | null; clubs?: { id: string; name: string; image?: string | null }[]; initialCollapsed?: boolean; company?: Company }) {
  const path = usePathname();
  const router = useRouter();
  const at = tabAt(path, userId);
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  // Names slide in when you open it, not on every page load.
  const [slid, setSlid] = useState(false);
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next); setSlid(true);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  };
  // The rail says what each icon is, beside it, for a pointer and for the keyboard.
  const [tip, setTip] = useState<{ say: string; y: number; x: number } | null>(null);
  const name = (e: React.SyntheticEvent) => {
    const at = collapsed ? (e.target as HTMLElement).closest<HTMLElement>("[data-tip]") : null;
    if (!at || (e.type === "focus" && !at.matches(":focus-visible"))) return setTip(null);
    const b = at.getBoundingClientRect(); setTip({ say: at.dataset.tip!, y: b.top + b.height / 2, x: b.right + 14 });
  };
  const palette = () => window.dispatchEvent(new Event("forge:palette"));
  const { main, quiet } = sideList(parts, at);
  const row = (t: SideItem) => <SideRow key={t.key} href={t.href} name={t.label} icon={TAB_ICON[t.key]} active={at === t.key} collapsed={collapsed} count={t.badge ? badges[t.badge] : 0} tour={t.tour} under={!!t.under} quiet={!!t.quiet} says={t.badge === "signing" ? "to sign" : t.badge === "asks" ? "to answer" : "new"} />;
  const noticed = at === "home/notifications";
  const bell = <Link href="/notifications" data-tour="bell" data-tip="Notifications" aria-label={badges.notifications ? `Notifications, ${badges.notifications} new` : "Notifications"} title={collapsed ? undefined : "Notifications"} aria-current={noticed ? "page" : undefined} className={cn(collapsed ? cn(ROW, "px-2 text-text-2 hover:bg-hover/60 hover:text-text") : cn(TOP_BTN, "relative"), noticed && "bg-hover text-text")}>
    {collapsed ? <NavTile icon={BellIcon} active={noticed} /> : <BellIcon className="size-[19px]" />}<Count n={badges.notifications} className={cn("absolute", collapsed ? "top-0 -right-0.5" : "-top-1 -right-1")} />
  </Link>;
  return (
    <motion.aside layoutRoot aria-label="Sidebar" className={cn("sticky top-0 isolate z-30 hidden h-dvh p-3 pr-0 shrink-0 transition-[width] duration-300 ease-out motion-reduce:transition-none md:block", collapsed ? "w-[80px]" : "w-[272px]")} data-rail={collapsed || undefined} data-slid={slid || undefined} onPointerOver={name} onPointerLeave={() => setTip(null)} onFocus={name} onBlur={() => setTip(null)} onClick={() => setTip(null)}>
      {/* One floating sheet of glass over the app's light (2026-12-31, ground.css). */}
      {collapsed && <button type="button" data-tour="sidebar-toggle" onClick={toggle} aria-expanded="false" aria-label="Expand sidebar" data-tip="Open the sidebar" className="side-open"><ChevronRight aria-hidden="true" /></button>}
      {collapsed && tip && <span aria-hidden="true" className="side-tip" style={{ top: tip.y, left: tip.x }}>{tip.say}</span>}
      <div className="sidebar-sheet flex flex-col px-3 py-4">
      <div className={cn("flex h-9 shrink-0 items-center", collapsed ? "justify-center" : "justify-between pr-1 pl-2")}>
        <Link href="/feed" aria-label="Brazework, home" className="shrink-0"><Logo withWord={!collapsed} /></Link>
        {!collapsed && <div className="flex items-center">{bell}<button type="button" data-tour="sidebar-toggle" onClick={toggle} aria-expanded="true" aria-label="Collapse sidebar" title="Collapse sidebar" className={TOP_BTN}><PanelIcon className="size-[19px]" /></button></div>}
      </div>
      {/* The one thing to do, first: it opens the box on the page you're on (lib/log-box.ts). */}
      {collapsed ? <div className="mt-4 flex shrink-0 flex-col gap-0.5">
        <button type="button" onClick={() => openLogBox((href) => router.push(href))} aria-label="Log work" data-tip="Log work" className="side-plus btn-ink"><Plus strokeWidth={2.2} aria-hidden="true" /></button>
        <button type="button" onClick={palette} aria-label="Search" data-tip="Search  ⌘K" className={cn(ROW, "px-2 text-text-2 hover:bg-hover/60 hover:text-text")}><NavTile icon={FindIcon} /></button>
        {bell}
      </div> : <>
        <button type="button" onClick={palette} aria-label="Search" className="side-find mt-4"><FindIcon /><span>Search</span><kbd>⌘K</kbd></button>
        <button type="button" onClick={() => openLogBox((href) => router.push(href))} className="btn-ink mt-2.5 inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl text-[max(13px,0.9062rem)] font-semibold"><Plus className="size-[18px]" strokeWidth={2.3} aria-hidden="true" />Log work</button>
      </>}
      <nav data-tour="menu" aria-label="Main" className={cn("flex shrink-0 flex-col", collapsed ? "side-quiet mt-3 pt-3" : "mt-4")}>
        <div className="flex flex-col gap-0.5">
          {main.filter((t) => !t.under).map((t) => {
            const kids = main.filter((c) => c.under === t.id);
            return (
              <div key={t.key}>
                {row(t)}
                <AnimatePresence initial={false}>
                  {kids.length > 0 && <motion.div key="in" role="group" aria-label={`In ${t.label}`} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: [0.22, 0.8, 0.3, 1] }} className="side-in flex flex-col">{kids.map(row)}</motion.div>}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
        {quiet.length > 0 && <div role="group" aria-label="People" className="side-quiet mt-3 flex flex-col pt-3">{quiet.map(row)}</div>}
      </nav>
      {/* Your clubs scroll on short screens, so the three places are always whole. */}
      <div className="no-scrollbar -mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-2">
      {/* Your company (BRA-125) has its own menu (app/(company)/company-nav.tsx), so this is one door to it. */}
      {company && (
        <div aria-label="Your company" role="group" data-testid="sidebar-company" className={cn(collapsed ? "mt-3" : "mt-5", "flex flex-col gap-0.5", collapsed ? "side-quiet pt-3" : GROUP)}>
          {!collapsed && <div className={GROUP_LABEL}>Company</div>}
          <Link href={company.home} onClick={() => rememberSide("company")} data-tip={company.name} aria-label={collapsed ? company.name : undefined}
            className={cn(ROW, "px-2", "text-text-2 hover:bg-hover/70 hover:text-text")}>
            <NavTile icon={CompanyIcon} active={false} />
            {!collapsed && <span className="side-say relative truncate">{company.name}</span>}
          </Link>
        </div>
      )}
      {/* Your groups, once you're in that part of the app. */}
      {clubs.length > 0 && (at === "opportunities/groups" || at === "opportunities/feed") && (
        <div aria-label="Your groups" role="group" className={cn(collapsed ? "mt-3" : "mt-5", "flex flex-col gap-0.5", collapsed ? "side-quiet pt-3" : GROUP)}>
          {!collapsed && <div className={GROUP_LABEL}>Your groups</div>}
          {clubs.map((c) => {
            const active = path.startsWith(`/c/${c.id}`);
            return (
              <Link key={c.id} href={`/c/${c.id}`} data-tip={c.name} aria-label={collapsed ? c.name : undefined} aria-current={active ? "page" : undefined}
                className={cn(ROW, "px-2", active ? "font-semibold text-text" : "text-text-2 hover:bg-hover/70 hover:text-text")}>
                {active && <motion.span layoutId="club-active" className="nav-pill absolute inset-0 rounded-xl" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}
                <NavTile letter={c.name} image={c.image} active={active} />
                {!collapsed && <span className="side-say relative truncate">{c.name}</span>}
              </Link>
            );
          })}
        </div>
      )}
      </div>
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
      <button type="button" data-tour="updates" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="you-menu" aria-label={collapsed ? `${name}: profile, settings and log out` : `${name} ${org || "Your account"}: profile, settings and log out`} data-tip={name}
        className={cn("group flex w-full items-center gap-2.5 rounded-xl text-left transition", open ? "nav-pill" : "hover:bg-hover/60", collapsed ? "justify-center py-1.5" : "p-2")}>
        <span aria-hidden="true" className="inline-flex"><WithPresence id={userId} dot="size-2.5"><Avatar first={first} last={last} size={collapsed ? 32 : 34} src={avatar} /></WithPresence></span>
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
                <span className="block truncate text-[max(13px,0.9062rem)] font-medium text-text">{name}</span>
                <span className="block truncate text-xs text-muted">View your profile</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-faint transition group-hover:translate-x-0.5 group-hover:text-text" aria-hidden="true" />
            </Link>
            <div className="px-2.5 pt-1.5 pb-1"><MyStatus /></div>
            <div className="my-1 border-t border-line/70" />
            <Link href="/profile#proof" onClick={() => setOpen(false)} className={item}><UserRound className="size-4" /> Your portfolio</Link>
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
export function MobileBar({ first, last, badges, avatar, company = null, parts }: { parts?: Parts; first: string; last: string; badges: Badges; avatar?: string | null; company?: Company }) {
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
  const restCount = badges.invites;
  const here = placeIdFor(path), talking = path.startsWith("/copilot");
  const tab = (t: (typeof TABS)[number]) => {
    const active = here === t.id && !talking;
    const { count, label } = waiting(t, badges);
    return (
      <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} aria-label={label} className={cn("relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] tracking-[-0.01em] font-medium transition active:scale-90", active ? "text-text" : "text-faint")}>
        {active && <motion.span layoutId="tab-pill" className="absolute inset-0.5 rounded-xl bg-hover" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
        <span className="relative">
          <t.icon className={cn("size-[23px]", active && "bz-here")} />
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
          <button type="button" data-tour="search" onClick={() => openLogBox((href) => router.push(href))} aria-label="Log work" className="bg-accent-grad mr-1 inline-flex h-9 items-center gap-1 rounded-lg pr-3 pl-2.5 text-sm font-medium text-on-accent transition active:scale-95">
            <Plus className="size-4" strokeWidth={2.4} /> Log
          </button>
          <Link href="/notifications" aria-label={badges.notifications ? `Notifications, ${badges.notifications} new` : "Notifications"} className="relative grid size-10 place-items-center rounded-full text-text-2 transition hover:bg-hover">
            <BellIcon className="size-[22px]" />
            <Count n={badges.notifications} className="absolute top-0.5 right-0" />
          </Link>
          <button type="button" onClick={() => setSheet(true)} aria-expanded={sheet} aria-label={restCount ? `Menu and your profile, ${restCount} new` : "Menu and your profile"} className="relative ml-1 rounded-full active:scale-90">
            <span aria-hidden="true" className="block"><Avatar first={first} last={last} size={32} src={avatar} /></span>
            <Count n={restCount} className="absolute -top-1 -right-1" />
          </button>
        </div>
      </header>

      {/* Floating tab bar above the home indicator: the three places, and Torch. */}
      <motion.nav layoutRoot data-tour="menu" aria-label="Main" className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+0.5rem)] z-40 md:hidden">
        <div className="glass grid grid-cols-4 items-center rounded-2xl border border-line p-1 shadow-[var(--shadow-float)]">
          {TABS.map(tab)}
          <button type="button" onClick={() => openTorch()} aria-current={talking ? "page" : undefined} className={cn("relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] tracking-[-0.01em] font-medium transition active:scale-90", talking ? "text-text" : "text-muted")}>
            {talking && <motion.span layoutId="tab-pill" className="absolute inset-0.5 rounded-xl bg-hover" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <span className="relative grid size-[22px] place-items-center"><Ember size={24} /></span>
            <span className="relative">Torch</span>
          </button>
        </div>
      </motion.nav>

      <Sheet open={sheet} title="Menu" onClose={() => setSheet(false)}>
        <Link href="/profile" className="mb-3 flex items-center gap-3 rounded-2xl border border-line p-3 transition active:scale-[0.98]">
          <Avatar first={first} last={last} size={44} src={avatar} />
          <span className="min-w-0 flex-1"><span className="block truncate font-medium">{`${first} ${last}`.trim()}</span><span className="block text-xs text-muted">View your profile</span></span>
        </Link>
        {/* No sidebar here, so every page is in this sheet, in the sidebar's groups. */}
        {PLACES.map((p) => (
          <div key={p.id} role="group" aria-label={GROUP_NAME[p.id] ?? "Home"} className="mb-3">
            {GROUP_NAME[p.id] && <p className="px-1 pb-1.5 text-[max(12px,0.8125rem)] font-medium text-muted">{GROUP_NAME[p.id]}</p>}
            <div className="grid grid-cols-2 gap-2">
              {tabsOf(p, parts).map((t) => {
                const Icon = TAB_ICON[`${p.id}/${t.id}`] ?? PLACE_ICON[p.id];
                return (
                  <Link key={t.id} href={t.href} className="relative flex min-h-12 min-w-0 items-center gap-2.5 rounded-xl border border-line px-3 text-[max(13px,0.9062rem)] text-text transition active:scale-95">
                    {t.id === "torch" ? <span className="grid size-5 shrink-0 place-items-center"><Ember size={20} /></span> : <Icon className="size-5 shrink-0 text-muted" />}<span className="truncate">{t.label}</span>
                    <Count n={t.badge ? badges[t.badge] : 0} className="ml-auto" />
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
        {company && <Link href={company.home} onClick={() => rememberSide("company")} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-muted transition hover:bg-hover hover:text-text"><CompanyIcon className="size-5" /> <span className="truncate">{company.name}</span></Link>}
        <Link href="/settings" className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-muted transition hover:bg-hover hover:text-text"><Settings className="size-[18px]" /> Settings</Link>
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

// A bottom sheet that slides up over the page, clear of the home indicator. Only its top drags it away: dragging from
// anywhere turned off the list's own scrolling, and what was below the screen couldn't be reached.
function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const pull = useDragControls();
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
            dragListener={false}
            dragControls={pull}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, i) => { if (i.offset.y > 90 || i.velocity.y > 500) onClose(); }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            className="absolute inset-x-0 bottom-0 flex max-h-[85dvh] flex-col overflow-hidden rounded-t-2xl border-t border-line bg-surface"
          >
            <div onPointerDown={(e) => pull.start(e)} className="shrink-0 touch-none px-5 pt-3 pb-2">
              <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-line-strong" aria-hidden />
              <div className="flex items-center justify-between">
                <span className="text-base font-semibold">{title}</span>
                <button onClick={onClose} aria-label="Close" className="-mr-2 grid size-11 place-items-center rounded-full text-faint hover:bg-hover hover:text-text"><X className="size-5" /></button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
