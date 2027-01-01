import { loadBadges } from "@/lib/badges";
import { loadParts } from "@/lib/place-parts";
import { barTabs, type PlaceId } from "@/lib/places";
import { PlaceTabs } from "./place-tabs";
import { PlaceBar } from "./workspace";

// The place tabs with their counts (unread notifications on Home's Notifications tab, unread chats on
// Clubs' Chats tab), so a number on the sidebar leads to the tab that explains it, and with the parts
// your clubs use. Both come from once-per-render loaders the sidebar and the pages share.
export async function PlaceTabsCounted() {
  const [badges, parts] = await Promise.all([loadBadges(), loadParts()]);
  return <PlaceTabs badges={badges ?? undefined} parts={parts} />;
}

// The bar of a page that adds its own buttons to it (Chats, Progress): the same tabs, counts and parts.
export async function PlaceBarCounted({ place, label, active, actions, className }: { place: PlaceId | "chats"; label: string; active: string; actions?: React.ReactNode; className?: string }) {
  const [badges, parts] = await Promise.all([loadBadges(), loadParts()]);
  return <PlaceBar place={place} label={label} active={active} tabs={barTabs(place === "chats" ? "opportunities" : place, active, parts, badges ?? undefined)} actions={actions} className={className} />;
}
