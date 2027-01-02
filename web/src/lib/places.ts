import { onPage } from "@/lib/nav-match";

// The three places of the signed-in app. Each answers one question:
//   Home  what did I do, and what needs me?   Portfolio  what have I built, and who signed it?
//   Opportunities  who needs what I can prove, and who do I build with?
// There were five (Projects and Chats had their own rows, and Torch and Your cards sat under them). Now
// projects and cards are tabs of Record, groups, chats and events are tabs of Opportunities, and Torch has
// its own page under Home and a box on every page. Clubs was the third place until 2026-12-29: a club is people who can sign your
// work, which is a step toward something, not the thing. The routes kept their old names (/feed,
// /communities, /profile) so no link breaks.
// Every page lives inside one of them. This is the single list the sidebar, the phone tab bar and the
// place tabs read, so "you are here" can't disagree between them. Pure, and tested (tests/places.test.ts).

export type PlaceId = "home" | "record" | "opportunities";
// `signing`: results members have asked your clubs to sign, when you're one of their officers.
export type BadgeKey = "notifications" | "messages" | "invites" | "signing" | "asks";
// `asks`: companies that read your signed work and want to talk.
// A part of the app that stays out of sight until there's something in it (lib/place-parts.ts).
export type PlacePart = "chats" | "events";
// `tour`: a tour anchor (data-tour) that moved onto this tab when the More drawer went away.
// `part`: the tab shows only once this part is in use.
// `match`: the pages under it, for the sidebar's "you are here" (tabAt).
// `under`: the tab it belongs to in the sidebar, where it shows only while you're there (sideRows). `top`: it's a button at
// the head of the sidebar instead of a row.
export type PlaceTab = { id: string; label: string; href: string; match: string[]; badge?: BadgeKey; tour?: string; part?: PlacePart; under?: string; top?: boolean; /** Useful, but off the path: drawn smaller at the end. */ quiet?: boolean };
// `match`: the pages that light the place up, as whole path segments (lib/nav-match.ts).
export type Place = { id: PlaceId; label: string; href: string; match: string[]; badges: BadgeKey[]; tabs: PlaceTab[] };

export const PLACES: Place[] = [
  {
    id: "home", label: "Home", href: "/feed", badges: ["notifications"],
    match: ["/feed", "/explore", "/copilot", "/post", "/notifications", "/saved", "/drafts"],
    tabs: [
      { id: "home", label: "Home", href: "/feed", match: ["/feed", "/post", "/saved", "/drafts"] },
      { id: "explore", label: "Explore", href: "/explore", match: ["/explore"] },
      { id: "torch", label: "Torch", href: "/copilot", match: ["/copilot"] },
      { id: "notifications", label: "Notifications", href: "/notifications", match: ["/notifications"], badge: "notifications", tour: "bell", top: true },
    ],
  },
  {
    id: "record", label: "Portfolio", href: "/profile", badges: [],
    match: ["/profile", "/u", "/projects", "/work", "/ask", "/signed", "/dashboard", "/analytics", "/network", "/settings", "/pro"],
    tabs: [
      { id: "profile", label: "Portfolio", href: "/profile", match: ["/profile", "/ask", "/signed", "/network"] },
      { id: "projects", label: "Projects", href: "/projects", match: ["/projects"], under: "profile" },
      { id: "cards", label: "Cards", href: "/work/receipts", match: ["/work"], under: "profile" },
      { id: "analytics", label: "Progress", href: "/dashboard", match: ["/dashboard", "/analytics"], under: "profile" },
    ],
  },
  {
    id: "opportunities", label: "Opportunities", href: "/opportunities", badges: ["asks", "signing", "messages"],
    match: ["/opportunities", "/communities", "/c", "/messages", "/events", "/challenges", "/chapters"],
    tabs: [
      { id: "openings", label: "Opportunities", href: "/opportunities", match: ["/opportunities", "/challenges"], badge: "asks" },
      { id: "groups", label: "Groups", href: "/communities", match: ["/communities", "/c", "/chapters"], badge: "signing", quiet: true },
      { id: "chats", label: "Chats", href: "/messages", match: ["/messages"], badge: "messages", part: "chats", quiet: true },
      { id: "events", label: "Events", href: "/events", match: ["/events"], part: "events", quiet: true },
    ],
  },
];

export type Badges = Record<BadgeKey, number>;
export type Parts = Record<PlacePart, boolean>;

/** The tabs of a place that show: one with a `part` only once that part is in use, or while you're on it. */
export function tabsOf(place: Place, parts?: Partial<Parts>, active?: string): PlaceTab[] {
  return place.tabs.filter((t) => !t.part || parts?.[t.part] || t.id === active);
}

/** The rows of a place in the sidebar: a page that belongs under another shows only while you're on either of them. */
export function sideRows(place: Place, parts?: Partial<Parts>, active?: string): PlaceTab[] {
  const on = place.tabs.find((t) => t.id === active);
  const rows = tabsOf(place, parts, active).filter((t) => !t.top && (!t.under || t.under === active || on?.under === t.under));
  return rows.filter((t) => !t.under).flatMap((t) => [t, ...rows.filter((c) => c.under === t.id)]);
}

/** The sidebar in one list: the five places you go, then what's useful but off the path. */
export function sideList(parts?: Partial<Parts>, at?: string | null): { main: SideItem[]; quiet: SideItem[] } {
  const all = PLACES.flatMap((p) => sideRows(p, parts, at?.startsWith(`${p.id}/`) ? at.split("/")[1] : undefined).map((t) => ({ ...t, key: `${p.id}/${t.id}` })));
  return { main: all.filter((t) => !t.quiet), quiet: all.filter((t) => t.quiet) };
}
export type SideItem = PlaceTab & { key: string };

/** The tabs of a place as a place bar draws them (components/app/workspace.tsx PlaceBar). */
export function barTabs(id: PlaceId, active: string, parts?: Partial<Parts>, badges?: Partial<Badges>) {
  const place = PLACES.find((p) => p.id === id)!;
  return tabsOf(place, parts, active).map((t) => ({ id: t.id, label: t.label, href: t.href, count: t.badge ? badges?.[t.badge] ?? 0 : 0 }));
}

/** What's waiting in a place: the number on its row, and the same thing in words for a screen reader. */
export function waiting(place: Place, badges: Partial<Badges>): { count: number; label: string } {
  const say: Record<BadgeKey, string> = { notifications: "new", messages: "new", invites: "new", signing: "to sign", asks: "to answer" };
  const on = place.badges.map((k) => ({ k, n: badges[k] ?? 0 })).filter((b) => b.n > 0);
  return { count: on.reduce((n, b) => n + b.n, 0), label: [place.label, ...on.map((b) => `${b.n} ${say[b.k]}`)].join(", ") };
}

// Which place lights up for this path (null for pages outside them).
export function placeFor(path: string, places: Place[] = PLACES): Place | null {
  return places.find((p) => p.match.some((m) => onPage(path, m))) ?? null;
}

/** The place a path lights up. */
export function placeIdFor(path: string): PlaceId | undefined {
  return placeFor(path)?.id;
}

/** The sidebar's row for a page, by the closest match (/network is Profile's, not a place of its own). Your own profile
 *  is Profile; someone else's isn't a page of yours, so nothing lights up. */
export function tabAt(path: string, me?: string): string | null {
  if (me && onPage(path, `/u/${me}`)) return "record/profile";
  let best = "", id: string | null = null;
  for (const p of PLACES) for (const t of p.tabs) for (const m of t.match) if (m.length > best.length && onPage(path, m)) { best = m; id = `${p.id}/${t.id}`; }
  return id;
}

// On phones, which have no sidebar, the pages of a place are a row above them.
// The tab row for this page, if it has one: only a place's own top pages, never a detail page under
// them (/events shows it, /events/<id> doesn't). Your profile (/u/<you>), Progress and Chats draw their
// own bar with these tabs in it, beside their own buttons.
const OWN_BAR = new Set(["/profile", "/dashboard", "/messages", "/copilot"]);
export function placeTabsFor(path: string): { place: Place; active: string } | null {
  const at = path.replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";
  for (const place of PLACES) {
    const tab = place.tabs.find((t) => t.href === at && !OWN_BAR.has(t.href));
    if (tab) return { place, active: tab.id };
  }
  return null;
}

// The pages the phone's Menu sheet lists besides your profile: the ones that aren't already a tab of the
// place you'd look in. Challenges, Saved, Connections and Pro reviews are off the navigation: their pages
// still answer old links and emails, and live under their place, but nothing in the app points at them.
export const MENU_PAGES: { href: string; label: string; badge?: BadgeKey }[] = [
  { href: "/notifications", label: "Notifications", badge: "notifications" },
  { href: "/settings", label: "Settings" },
];
