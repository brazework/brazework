import { BadgeCheck, ChevronRight, GitBranch, Hourglass } from "lucide-react";
import { BellIcon, CardsIcon, ChatsIcon, EventsIcon, ExploreIcon, GroupsIcon, HomeIcon, OpeningsIcon, PortfolioIcon, ProgressIcon, ProjectsIcon, type Icon as BzIcon } from "@/components/app/icons";
import { Gem } from "@/components/app/gem";
import Link from "next/link";
import { Ember } from "@/components/ember/ember";
import { cn } from "@/lib/forge";
import type { PlaceId } from "@/lib/places";

// The workspace kit (Record, Projects, Torch and Chats redesign, 2026-11-30): the pieces those four
// places share, so they read as one tool, in the spirit of Linear and Mercury. A slim bar names where
// you are; a ledger strip gives the numbers that matter; sections open with a quiet hairline head;
// lists are dense rows, not stacks of cards. Colour still only ever means proof (docs/design/app.md).

// Each place's icon, the same in the sidebar and in every place bar.
export const PLACE_ICON: Record<PlaceId, BzIcon> = { home: HomeIcon, record: PortfolioIcon, opportunities: OpeningsIcon };

// Each page's, by its place and tab (lib/places.ts tabAt).
export const TAB_ICON: Record<string, BzIcon> = {
  "home/home": HomeIcon, "home/explore": ExploreIcon, "home/notifications": BellIcon, "opportunities/feed": GroupsIcon,
  "record/profile": PortfolioIcon, "record/projects": ProjectsIcon, "record/cards": CardsIcon, "record/analytics": ProgressIcon,
  "opportunities/openings": OpeningsIcon, "opportunities/groups": GroupsIcon, "opportunities/chats": ChatsIcon, "opportunities/events": EventsIcon,
};

// Small buttons for a bar or a section head: quiet by default, ink for the one primary action.
export const btnCls = "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[max(12px,0.8125rem)] font-medium text-text-2 transition hover:border-line-strong hover:bg-hover hover:text-text active:scale-[0.98] [&_svg]:size-3.5";
export const btnPrimaryCls = "btn-ink inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[max(12px,0.8125rem)] font-medium [&_svg]:size-3.5";

type Crumb = { label: string; href?: string };
type BarTab = { id: string; label: string; href: string; count?: number };

// The top of a place: its icon and name, then where you are inside it (a breadcrumb or a few tabs),
// actions on the right. One line, 48px, a hairline under it. It replaces tall page headers and
// banners: the work starts right below it.
// `heading`: the place name is the page's h1 (a page with no title of its own below, like Projects).
export function PlaceBar({ place, label, crumbs = [], tabs, active, actions, className, heading = false }: { place: PlaceId | "torch" | "groups" | "chats"; label: string; crumbs?: Crumb[]; tabs?: BarTab[]; active?: string; actions?: React.ReactNode; className?: string; heading?: boolean }) {
  const Label = heading ? "h1" : "span";
  const Icon = place === "torch" ? null : place === "groups" ? GroupsIcon : place === "chats" ? ChatsIcon : PLACE_ICON[place];
  return (
    <div className={cn("mb-6 flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line pb-3", className)}>
      <nav aria-label="You are here" className="flex min-w-0 items-center gap-1.5 text-[max(12px,0.8125rem)]">
        {Icon ? <Icon className="bz-here size-5 shrink-0" /> : <span className="grid size-6 shrink-0 place-items-center"><Ember size={18} /></span>}
        <Label className="text-[max(12px,0.8125rem)] font-medium text-text">{label}</Label>
        {crumbs.map((c, i) => (
          <span key={i} className="flex min-w-0 items-center gap-1.5">
            <ChevronRight className="size-3.5 shrink-0 text-faint" aria-hidden="true" />
            {c.href ? <Link href={c.href} className="truncate text-muted transition hover:text-text">{c.label}</Link> : <span className="truncate text-text-2" aria-current="page">{c.label}</span>}
          </span>
        ))}
        {/* On a wide screen the pages of a place are rows in the sidebar, so the bar only says which one this is. */}
        {tabs?.filter((t) => t.id === active && t.label !== label).map((t) => <span key={t.id} className="hidden items-center gap-1.5 md:flex"><ChevronRight className="size-3.5 shrink-0 text-faint" aria-hidden="true" /><span className="text-text-2">{t.label}</span></span>)}
      </nav>
      {tabs && tabs.length > 0 && (
        <nav aria-label={`${label} pages`} className="flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full md:hidden border border-line bg-surface-2/60 p-0.5">
          {tabs.map((t) => {
            const on = t.id === active;
            return (
              <Link key={t.id} href={t.href} aria-current={on ? "page" : undefined}
                className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-3 max-md:h-9 text-[max(12px,0.8125rem)] font-medium transition", on ? "bg-surface text-text shadow-[inset_0_1px_0_var(--raised-top),0_0_0_1px_var(--border),0_1px_3px_rgb(15_16_18/0.1)]" : "text-muted hover:text-text")}>
                {t.label}
                {t.count ? <span className="rounded-full bg-text px-1.5 font-mono text-[10px] leading-4 text-surface tabular-nums">{t.count > 99 ? "99+" : t.count}</span> : null}
              </Link>
            );
          })}
        </nav>
      )}
      {actions && <div className="ml-auto flex flex-wrap items-center gap-1.5">{actions}</div>}
    </div>
  );
}

// The numbers that matter, as a ledger (Mercury's balance row): each cell a small label over a
// figure, ruled apart by hairlines in one box. `tone` is proof's colour: ok for signed, info for
// GitHub-backed, wait (with a dashed rule under the figure) for waiting. Every cell can be a link to
// the place that explains it, so the strip is also how you move between Record, Projects and Chats.
export type LedgerCell = { label: string; value: React.ReactNode; href?: string; tone?: "ok" | "info" | "wait"; hint?: React.ReactNode };

export function Ledger({ label, cells, className }: { label: string; cells: LedgerCell[]; className?: string }) {
  return (
    <dl aria-label={label} className={cn("panel-raised grid grid-cols-2 overflow-hidden rounded-xl sm:flex [&>*:last-child:nth-child(odd)]:col-span-2", className)}>
      {cells.map((c) => {
        const body = (
          <>
            <dt className="flex items-center gap-1.5 text-[max(12px,0.75rem)] text-muted">
              {/* Premium pass (BRA-44): proof's colour on a lit tile, not a flat dot. */}
              {c.tone && <Gem tone={c.tone} size="xs">{c.tone === "ok" ? <BadgeCheck /> : c.tone === "info" ? <GitBranch /> : <Hourglass />}</Gem>}
              {c.label}
            </dt>
            <dd className={cn("mt-1.5 text-[1.625rem] leading-none font-[420] tracking-[-0.035em] tabular-nums", c.tone === "ok" ? "text-ok" : c.tone === "info" ? "text-info" : c.tone === "wait" ? "text-wait" : "text-text")}>{c.value}</dd>
            {c.hint && <dd className="mt-1.5 truncate text-[max(12px,0.75rem)] text-faint">{c.hint}</dd>}
          </>
        );
        const cell = "-mt-px -ml-px block min-w-0 border-t border-l border-line px-4 py-3.5 sm:flex-1";
        return c.href
          ? <Link key={c.label} href={c.href} className={cn(cell, "group transition hover:bg-hover/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-text")}>{body}</Link>
          : <div key={c.label} className={cell}>{body}</div>;
      })}
    </dl>
  );
}

// A section's head: a 14px title, an optional count and note, an action on the right. No card around
// the section unless its content needs one.
export function SectionHead({ id, title, count, note, action, icon }: { id?: string; title: React.ReactNode; count?: number; note?: React.ReactNode; action?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="mb-2.5 flex min-h-8 flex-wrap items-center gap-x-2 gap-y-1">
      <h2 id={id} className="flex items-center gap-2 text-[max(13px,0.875rem)] font-semibold tracking-[-0.01em] text-text">{icon}{title}</h2>
      {count !== undefined && <span className="rounded-md bg-raised px-1.5 text-[11px] leading-5 text-text-2 tabular-nums">{count}</span>}
      {note && <span className="text-[max(12px,0.8125rem)] text-muted">{note}</span>}
      {action && <div className="ml-auto flex items-center gap-1.5">{action}</div>}
    </div>
  );
}

// A box of dense rows, separated by hairlines (Linear's issue list). Use with <Row>.
export function Rows({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return <ul aria-label={label} className={cn("panel-raised divide-y divide-line overflow-hidden rounded-xl", className)}>{children}</ul>;
}

// One row: leading mark, a title with a one-line meta under it, and right-hand columns. The whole
// row is the link; `trailing` sits outside it so a button there never follows the link.
export function Row({ href, leading, title, meta, columns, trailing, className }: { href?: string; leading?: React.ReactNode; title: React.ReactNode; meta?: React.ReactNode; columns?: React.ReactNode; trailing?: React.ReactNode; className?: string }) {
  const body = (
    <>
      {leading && <span className="flex shrink-0 items-center">{leading}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[max(13px,0.875rem)] font-medium text-text">{title}</span>
        {meta && <span className="mt-0.5 block truncate text-[max(12px,0.7812rem)] text-muted">{meta}</span>}
      </span>
      {columns && <span className="hidden shrink-0 items-center gap-4 text-[max(12px,0.7812rem)] text-muted sm:flex">{columns}</span>}
    </>
  );
  return (
    <li className={cn("group flex items-center gap-3 px-3.5 py-2.5 transition hover:bg-hover/50", className)}>
      {href
        ? <Link href={href} className="-my-1 flex min-w-0 flex-1 items-center gap-3 rounded-md py-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-text">{body}</Link>
        : <span className="flex min-w-0 flex-1 items-center gap-3">{body}</span>}
      {trailing && <span className="flex shrink-0 items-center gap-1.5">{trailing}</span>}
    </li>
  );
}

// A quiet property list for a page's side column (Linear's issue properties): label on the left,
// value on the right, hairlines between groups. Replaces the stack of side cards.
export function Properties({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return <aside aria-label={label} className={cn("panel-raised divide-y divide-line rounded-xl", className)}>{children}</aside>;
}

export function PropertyGroup({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="px-4 py-3.5">
      <div className="mb-2 flex items-center gap-2">
        <h2 className="text-[max(12px,0.75rem)] font-medium text-muted">{title}</h2>
        {action && <div className="ml-auto">{action}</div>}
      </div>
      {children}
    </section>
  );
}

// A page's own title under its place bar, when the page needs one (Clubs, Events): 22px, a one-line
// note, actions on the right. Much smaller than the old page headers; the bar already says where you are.
export function PageTitle({ title, note, actions, tour }: { title: string; note?: React.ReactNode; actions?: React.ReactNode; tour?: string }) {
  return (
    <header data-tour={tour} className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h1 className="text-[1.375rem] leading-tight font-semibold tracking-[-0.025em] text-text">{title}</h1>
        {note && <p className="mt-1 max-w-2xl text-[max(12px,0.8438rem)] text-muted">{note}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-1.5">{actions}</div>}
    </header>
  );
}
