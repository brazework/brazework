import { BadgeCheck, ChevronRight, FolderGit2, GraduationCap, House, MessageCircle, Users } from "lucide-react";
import Link from "next/link";
import { Ember } from "@/components/ember/ember";
import { cn } from "@/lib/forge";
import type { PlaceId } from "@/lib/places";

// The workspace kit (Record, Projects, Torch and Chats redesign, 2026-11-30): the pieces those four
// places share, so they read as one tool, in the spirit of Linear and Mercury. A slim bar names where
// you are; a ledger strip gives the numbers that matter; sections open with a quiet hairline head;
// lists are dense rows, not stacks of cards. Colour still only ever means proof (docs/design/app.md).

// Each place's icon, the same in the sidebar and in every place bar.
export const PLACE_ICON: Record<PlaceId, typeof House> = { home: House, school: GraduationCap, projects: FolderGit2, clubs: Users, record: BadgeCheck, inbox: MessageCircle };

// Small buttons for a bar or a section head: quiet by default, ink for the one primary action.
export const btnCls = "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 text-[13px] font-medium text-text-2 transition hover:border-line-strong hover:bg-hover hover:text-text active:scale-[0.98] [&_svg]:size-3.5";
export const btnPrimaryCls = "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-text px-3 text-[13px] font-medium text-surface transition hover:opacity-90 active:scale-[0.98] [&_svg]:size-3.5";

type Crumb = { label: string; href?: string };
type BarTab = { id: string; label: string; href: string; count?: number };

// The top of a place: its icon and name, then where you are inside it (a breadcrumb or a few tabs),
// actions on the right. One line, 48px, a hairline under it. It replaces tall page headers and
// banners: the work starts right below it.
// `heading`: the place name is the page's h1 (a page with no title of its own below, like Projects).
export function PlaceBar({ place, label, crumbs = [], tabs, active, actions, className, heading = false }: { place: PlaceId | "torch"; label: string; crumbs?: Crumb[]; tabs?: BarTab[]; active?: string; actions?: React.ReactNode; className?: string; heading?: boolean }) {
  const Label = heading ? "h1" : "span";
  const Icon = place === "torch" ? null : PLACE_ICON[place];
  return (
    <div className={cn("mb-6 flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line pb-3", className)}>
      <nav aria-label="You are here" className="flex min-w-0 items-center gap-1.5 text-[13px]">
        <span className="grid size-6 shrink-0 place-items-center rounded-md border border-line bg-surface text-text-2">
          {Icon ? <Icon className="size-3.5" strokeWidth={2} /> : <Ember size={18} />}
        </span>
        <Label className="text-[13px] font-medium text-text">{label}</Label>
        {crumbs.map((c, i) => (
          <span key={i} className="flex min-w-0 items-center gap-1.5">
            <ChevronRight className="size-3.5 shrink-0 text-faint" aria-hidden="true" />
            {c.href ? <Link href={c.href} className="truncate text-muted transition hover:text-text">{c.label}</Link> : <span className="truncate text-text-2" aria-current="page">{c.label}</span>}
          </span>
        ))}
      </nav>
      {tabs && tabs.length > 0 && (
        <nav aria-label={`${label} pages`} className="flex items-center gap-0.5 rounded-lg border border-line bg-surface-2/60 p-0.5">
          {tabs.map((t) => {
            const on = t.id === active;
            return (
              <Link key={t.id} href={t.href} aria-current={on ? "page" : undefined}
                className={cn("inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[13px] transition", on ? "bg-surface font-medium text-text shadow-[var(--shadow)]" : "text-muted hover:text-text")}>
                {t.label}
                {t.count ? <span className="rounded bg-text px-1 font-mono text-[10px] leading-4 text-surface tabular-nums">{t.count > 99 ? "99+" : t.count}</span> : null}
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

// `flush`: the strip sits at the foot of a card (the profile's hero card), ruled off by one hairline
// instead of drawing its own box.
export function Ledger({ label, cells, className, flush = false }: { label: string; cells: LedgerCell[]; className?: string; flush?: boolean }) {
  return (
    <dl aria-label={label} className={cn("grid grid-cols-2 overflow-hidden sm:flex [&>*:last-child:nth-child(odd)]:col-span-2", flush ? "border-t border-line" : "card", className)}>
      {cells.map((c) => {
        const body = (
          <>
            <dt className="flex items-center gap-1.5 text-[12px] text-muted">
              {c.tone && <span aria-hidden="true" className={cn("block", c.tone === "ok" && "size-1.5 rounded-full bg-ok", c.tone === "info" && "size-1.5 rotate-45 rounded-[1px] bg-info", c.tone === "wait" && "size-2 rounded-full border-[1.5px] border-dashed border-wait")} />}
              {c.label}
            </dt>
            <dd className={cn("mt-1 text-[22px] leading-none font-semibold tracking-[-0.02em] tabular-nums", c.tone === "ok" ? "text-ok" : c.tone === "info" ? "text-info" : c.tone === "wait" ? "text-wait" : "text-text")}>{c.value}</dd>
            {c.hint && <dd className="mt-1.5 truncate text-[12px] text-faint">{c.hint}</dd>}
          </>
        );
        const cell = cn("-mt-px -ml-px block min-w-0 border-t border-l border-line py-3.5 sm:flex-1", flush ? "px-5 sm:px-7 sm:py-4" : "px-4");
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
      <h2 id={id} className="flex items-center gap-2 text-[14px] font-semibold tracking-[-0.01em] text-text">{icon}{title}</h2>
      {count !== undefined && <span className="rounded-md bg-raised px-1.5 text-[11px] leading-5 text-text-2 tabular-nums">{count}</span>}
      {note && <span className="text-[13px] text-muted">{note}</span>}
      {action && <div className="ml-auto flex items-center gap-1.5">{action}</div>}
    </div>
  );
}

// A box of dense rows, separated by hairlines (Linear's issue list). Use with <Row>.
export function Rows({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return <ul aria-label={label} className={cn("divide-y divide-line overflow-hidden card", className)}>{children}</ul>;
}

// One row: leading mark, a title with a one-line meta under it, and right-hand columns. The whole
// row is the link; `trailing` sits outside it so a button there never follows the link.
export function Row({ href, leading, title, meta, columns, trailing, className }: { href?: string; leading?: React.ReactNode; title: React.ReactNode; meta?: React.ReactNode; columns?: React.ReactNode; trailing?: React.ReactNode; className?: string }) {
  const body = (
    <>
      {leading && <span className="flex shrink-0 items-center">{leading}</span>}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium text-text">{title}</span>
        {meta && <span className="mt-0.5 block truncate text-[12.5px] text-muted">{meta}</span>}
      </span>
      {columns && <span className="hidden shrink-0 items-center gap-4 text-[12.5px] text-muted sm:flex">{columns}</span>}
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
  return <aside aria-label={label} className={cn("divide-y divide-line card", className)}>{children}</aside>;
}

export function PropertyGroup({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="px-4 py-3.5">
      <div className="mb-2 flex items-center gap-2">
        <h2 className="text-[12px] font-medium text-muted">{title}</h2>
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
        {note && <p className="mt-1 max-w-2xl text-[13.5px] text-muted">{note}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-1.5">{actions}</div>}
    </header>
  );
}
