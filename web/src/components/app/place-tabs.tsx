"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/forge";
import { PLACES, placeTabsFor, type BadgeKey, type PlaceId } from "@/lib/places";
import { PlaceBar } from "./workspace";

// The pages inside a place, one click away (redesign stage 1): Clubs shows Clubs · Events · Challenges,
// Record shows Profile · Connections · Analytics · Pro reviews, and so on (lib/places.ts). It replaces
// the sidebar's More drawer. Deliberately quieter than a page's own tabs: small text, no underline bar,
// so a page that has both reads as "where am I" above "what am I looking at".
export function PlaceTabsRow({ place, active, badges }: { place: PlaceId; active: string; badges?: Partial<Record<BadgeKey, number>> }) {
  const p = PLACES.find((x) => x.id === place);
  if (!p || !p.tabs.length) return null;
  // Record's two pages draw their own full-width bar (u/[id]/page.tsx, dashboard/page.tsx).
  if (place === "record") return null;
  // Clubs (2026-11-30): its pages open with the workspace bar, the same one Projects, Torch and Chats
  // use, so the tabs sit in it beside the place's name.
  if (place === "clubs") {
    return <PlaceBar place={place} label={p.label} active={active} tabs={p.tabs.map((t) => ({ id: t.id, label: t.label, href: t.href, count: t.badge ? badges?.[t.badge] ?? 0 : 0 }))} />;
  }
  return (
    <nav aria-label={`${p.label} pages`} className="no-scrollbar -mx-1 mb-4 flex items-center gap-1 overflow-x-auto px-1">
      {p.tabs.map((t) => {
        const on = t.id === active;
        const count = t.badge ? badges?.[t.badge] ?? 0 : 0;
        return (
          <Link key={t.id} href={t.href} data-tour={t.tour} aria-current={on ? "page" : undefined}
            className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-[13px] whitespace-nowrap transition", on ? "bg-raised font-medium text-text" : "text-muted hover:bg-hover hover:text-text")}>
            {t.label}
            {count > 0 && <span className="rounded bg-accent px-1 font-mono text-[10px] leading-4 text-on-accent tabular-nums">{count > 99 ? "99+" : count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

// In the app layout, above every page: shows the row on a place's own top pages and nothing on
// detail pages. Your own profile renders PlaceTabsRow itself (only you get tabs on /u/<you>).
export function PlaceTabs({ badges }: { badges?: Partial<Record<BadgeKey, number>> }) {
  const at = placeTabsFor(usePathname());
  return at ? <PlaceTabsRow place={at.place.id} active={at.active} badges={badges} /> : null;
}
