// The three places of the signed-in app: which place a path belongs to, and which
// tab row (if any) a page shows. The sidebar, the phone bar and the place tabs all read this list, so
// they can't disagree. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { MENU_PAGES, PLACES, barTabs, placeFor, placeIdFor, placeTabsFor, sideList, sideRows, waiting } from "@/lib/places";

test("three places, in order, on the same routes as before", () => {
  assert.deepEqual(PLACES.map((p) => p.label), ["Home", "Portfolio", "Opportunities"]);
  assert.deepEqual(PLACES.map((p) => p.id), ["home", "record", "opportunities"]);
  // Renamed, not moved: every link, bookmark and email keeps working. Clubs is a tab of Opportunities now.
  assert.deepEqual(PLACES.map((p) => p.href), ["/feed", "/profile", "/opportunities"]);
  assert.equal(placeFor("/opportunities")?.id, "opportunities");
});

test("a path lights up exactly one place, by whole path segments", () => {
  assert.equal(placeFor("/projects/p1")?.id, "record");
  assert.equal(placeFor("/profiles"), null, "whole segments only: /profiles isn't /profile");
  assert.equal(placeFor("/work/receipts")?.id, "record");
  // The company's pages have their own menu (app/(company)): no place of a member's lights up for them.
  for (const company of ["/org", "/org/checks", "/talent", "/employers/roles"]) assert.equal(placeFor(company), null, company);
  assert.equal(placeFor("/feed")?.id, "home", "one feed, on Home (/communities/feed redirects there)");
  assert.equal(placeFor("/pro")?.id, "record");
  assert.equal(placeFor("/pro/queue")?.id, "record");
  assert.equal(placeFor("/c/abc/manage")?.id, "opportunities");
  assert.equal(placeFor("/events/e1")?.id, "opportunities");
  assert.equal(placeFor("/challenges")?.id, "opportunities");
  assert.equal(placeFor("/chapters/new")?.id, "opportunities");
  assert.equal(placeFor("/post/1")?.id, "home");
  assert.equal(placeFor("/notifications")?.id, "home");
  assert.equal(placeFor("/messages/g/1")?.id, "opportunities");
  assert.equal(placeFor("/u/someone")?.id, "record");
  assert.equal(placeFor("/settings/tools")?.id, "record");
  assert.equal(placeFor("/copilot")?.id, "home", "Torch's page sits beside Home");
});

test("the tab row shows on a place's own pages, never on detail pages", () => {
  assert.deepEqual(tabs("/events"), { place: "opportunities", active: "events" });
  assert.deepEqual(tabs("/communities"), { place: "opportunities", active: "groups" });
  assert.equal(placeTabsFor("/network"), null, "Connections is off the navigation (2026-11-26)");
  // School draws its own place bar (school/page.tsx): no Clubs tab row above it.
  assert.equal(tabs("/school"), null);
  assert.equal(tabs("/dashboard"), null, "Progress draws its own bar, beside its buttons");
  assert.deepEqual(tabs("/feed"), { place: "home", active: "home" });
  assert.equal(placeFor("/saved")?.id, "home", "Saved still answers old links, inside Home");
  assert.equal(placeTabsFor("/events/e1"), null);
  assert.equal(placeTabsFor("/c/abc"), null);
  assert.deepEqual(tabs("/projects"), { place: "record", active: "projects" });
  assert.equal(placeTabsFor("/projects/p1"), null);
  assert.deepEqual(tabs("/work/receipts"), { place: "record", active: "cards" });
  assert.equal(placeTabsFor("/messages"), null, "Chats draws its own bar (messages/layout.tsx)");
  assert.equal(placeTabsFor("/u/someone"), null, "the profile page decides for itself (own profile only)");
});

test("the phone menu lists only what the realigned app needs, each inside a place", () => {
  assert.deepEqual(MENU_PAGES.map((m) => m.href), ["/notifications", "/settings"]);
  // Off the navigation since 2026-11-26: no tab or menu points at them.
  const linked = [...PLACES.flatMap((p) => p.tabs.map((t) => t.href)), ...MENU_PAGES.map((m) => m.href)];
  for (const gone of ["/challenges", "/saved", "/network", "/pro"]) assert.ok(!linked.includes(gone), gone);
  for (const m of MENU_PAGES) assert.ok(placeFor(m.href), `${m.href} belongs to a place`);
});

function tabs(path: string) {
  const t = placeTabsFor(path);
  return t && { place: t.place.id, active: t.active };
}

test("schools aren't part of the app: no place, tab or menu page points at one", () => {
  assert.deepEqual(PLACES.map((p) => p.label), ["Home", "Portfolio", "Opportunities"]);
  assert.ok(![...PLACES.flatMap((p) => [p.href, ...p.tabs.map((x) => x.href)]), ...MENU_PAGES.map((m) => m.href)].some((h) => /school/.test(h)));
  assert.equal(placeIdFor("/c/club1"), "opportunities");
});

test("chats and events stay out of sight until they're used, or you're on one", () => {
  const ids = (active: string, parts?: Parameters<typeof barTabs>[2]) => barTabs("opportunities", active, parts).map((t) => t.id);
  assert.deepEqual(ids("openings"), ["openings", "groups"]);
  assert.deepEqual(ids("openings", { chats: true }), ["openings", "groups", "chats"]);
  assert.deepEqual(ids("events", { chats: false, events: false }), ["openings", "groups", "events"]);
  assert.deepEqual(barTabs("record", "profile").map((t) => t.id), ["profile", "projects", "cards", "analytics"]);
});

test("what's waiting is counted once on the row, and said in words", () => {
  const opps = PLACES.find((p) => p.id === "opportunities")!;
  assert.deepEqual(waiting(opps, { signing: 1, messages: 2, notifications: 9 }), { count: 3, label: "Opportunities, 1 to sign, 2 new" });
  assert.deepEqual(waiting(opps, {}), { count: 0, label: "Opportunities" });
});

test("the sidebar keeps a row for the places you go often, and shows the rest beneath them while you're there", () => {
  const rows = (id: string, active?: string) => sideRows(PLACES.find((p) => p.id === id)!, {}, active).map((t) => t.id);
  assert.deepEqual(rows("home", "home"), ["home", "explore", "torch"], "Notifications is a button at the top");
  assert.deepEqual(rows("record"), ["profile"], "one row until you're in it");
  assert.deepEqual(rows("record", "projects"), ["profile", "projects", "cards", "analytics"], "right beneath the page they belong to");
  assert.deepEqual(rows("record", "profile"), ["profile", "projects", "cards", "analytics"]);
  assert.deepEqual(rows("opportunities", "groups"), ["openings", "groups"]);
  assert.deepEqual(rows("opportunities"), ["openings", "groups"]);
});

test("the sidebar is five places and a quiet end", () => {
  const { main, quiet } = sideList({ chats: true }, "home/home");
  assert.deepEqual(main.map((t) => t.label), ["Home", "Explore", "Torch", "Portfolio", "Opportunities"]);
  assert.deepEqual(quiet.map((t) => t.label), ["Groups", "Chats"]);
});
