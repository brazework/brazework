"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/forge";
import { PLACES, barTabs, placeTabsFor, tabsOf, type Badges, type Parts, type PlaceId } from "@/lib/places";
import { PlaceBar } from "./workspace";

// The pages inside a place, one click away: Record shows Profile, Projects, Cards and Progress; Clubs shows
// Clubs, What's new and, once a club uses them, Chats and Events (lib/places.ts, lib/place-parts.ts).
// Home's row is deliberately quieter: small text, no bar, so the box above it stays the first thing you see.
function PlaceTabsRow({ place, active, badges, parts }: { place: PlaceId; active: string; badges?: Partial<Badges>; parts?: Partial<Parts> }) {
  const p = PLACES.find((x) => x.id === place)!;
  if (place !== "home") return <PlaceBar place={place} label={p.label} active={active} tabs={barTabs(place, active, parts, badges)} />;
  return (
    <nav aria-label={`${p.label} pages`} className="no-scrollbar -mx-1 mb-4 flex items-center gap-1 overflow-x-auto px-1">
      {tabsOf(p, parts, active).map((t) => {
        const on = t.id === active;
        const count = t.badge ? badges?.[t.badge] ?? 0 : 0;
        return (
          <Link key={t.id} href={t.href} data-tour={t.tour} aria-current={on ? "page" : undefined}
            className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-[max(12px,0.8125rem)] whitespace-nowrap transition", on ? "bg-raised font-medium text-text" : "text-muted hover:bg-hover hover:text-text")}>
            {t.label}
            {count > 0 && <span className="rounded bg-accent px-1 font-mono text-[10px] leading-4 text-on-accent tabular-nums">{count > 99 ? "99+" : count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

// In the app layout, above every page: shows the row on a place's own top pages and nothing on detail
// pages. Your profile, Progress and Chats draw their own bar, with the same tabs in it.
export function PlaceTabs({ badges, parts }: { badges?: Partial<Badges>; parts?: Partial<Parts> }) {
  const at = placeTabsFor(usePathname());
  // Home and Torch are both in the bar at the foot of a phone, and Notifications is the bell: no second row for them.
  return at && at.place.id !== "home" ? <PlaceTabsRow place={at.place.id} active={at.active} badges={badges} parts={parts} /> : null;
}
