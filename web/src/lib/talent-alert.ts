import { buildBuilders, rankBuilders, type Builder, type Person, type TalentFilters, type VerifiedRow } from "@/lib/talent";

// Saved searches and the Friday alert (supabase/talent-alerts.sql): a recruiter saves a /talent search,
// and each Friday gets the people who match it and had work signed that week. Matching is /talent's own
// (lib/talent.ts), so the email and the page never disagree. Pure, so it's tested (tests/talent-alert.test.ts).

/** What a saved search stores: /talent's query string, checked (the database checks it again). */
export type SavedFilters = { q?: string; club?: string; open?: string; min?: number; year?: number; level?: "backed" };

export type SavedSearch = { id: string; name: string; filters: SavedFilters; alert: boolean };

const DAY = 86_400_000;

/** The filters to save from /talent's search params; null when nothing is set. */
export function savedFrom(sp: Record<string, string | string[] | undefined>): SavedFilters | null {
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const f: SavedFilters = {};
  const q = s("q").replace(/\s+/g, " ").slice(0, 120);
  if (q) f.q = q;
  if (/^[0-9a-f-]{36}$/.test(s("club"))) f.club = s("club");
  if (/^[a-z_]{1,20}$/.test(s("open"))) f.open = s("open");
  if (s("min") === "3" || s("min") === "5") f.min = Number(s("min"));
  if (/^(19|20|21)\d\d$/.test(s("year"))) f.year = Number(s("year"));
  if (s("level") === "backed") f.level = "backed";
  return Object.keys(f).length ? f : null;
}

export function toTalentFilters(f: SavedFilters): TalentFilters {
  return { q: f.q ?? "", club: f.club ?? "", openTo: f.open ?? "", min: f.min ?? 1, year: f.year ?? 0, backed: f.level === "backed" };
}

/** /talent with these filters, so the email and the list open the same search. */
export function searchHref(f: SavedFilters): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.club) p.set("club", f.club);
  if (f.open) p.set("open", f.open);
  if (f.min) p.set("min", String(f.min));
  if (f.year) p.set("year", String(f.year));
  if (f.level) p.set("level", f.level);
  return `/talent${p.size ? `?${p}` : ""}`;
}

/** A short name for a search with no name given: its words, else its filters. */
export function searchName(f: SavedFilters, clubName?: string): string {
  const parts = [f.q ? `"${f.q}"` : "", clubName ?? "", f.open ? `open to ${f.open.replace(/_/g, " ")}` : "", f.year ? `class of ${f.year}` : "", f.min ? `${f.min}+ signed` : ""].filter(Boolean);
  return (parts.join(", ") || "Saved search").slice(0, 80);
}

export type Fresh = { builder: Builder; fresh: VerifiedRow[] };

/** People who match the search and had work signed since `since` (backed work never counts as new). */
export function freshMatches(builders: Builder[], f: SavedFilters, since: number): Fresh[] {
  return rankBuilders(builders, toTalentFilters(f))
    .map((builder) => ({ builder, fresh: builder.latest.filter((r) => !r.backed && r.reviewed_at && Date.parse(r.reviewed_at) >= since) }))
    .filter((m) => m.fresh.length > 0);
}

/** The same, from the rows talent_rows_for() returns. */
export function freshFromRows(rows: VerifiedRow[], people: Person[], f: SavedFilters, now: number, days = 7): Fresh[] {
  return freshMatches(buildBuilders(rows, people), f, now - days * DAY);
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fullName = (p: Person) => `${p.first_name} ${p.last_name}`.trim() || "A Brazework member";

/** The Friday email for one saved search; null when no one new matched (no email then). */
export function buildTalentAlert(first: string, org: string, search: { name: string; filters: SavedFilters }, matches: Fresh[], site: string): { subject: string; text: string; html: string } | null {
  if (!matches.length) return null;
  const n = matches.length;
  const subject = `${n} ${n === 1 ? "builder" : "builders"} with new signed work for ${search.name}`;
  const hi = first ? `Hi ${first},` : "Hi,";
  const open = `${site}${searchHref(search.filters)}`;
  const manage = `${site}/talent#saved`;
  const shown = matches.slice(0, 8);
  const line = (m: Fresh) => {
    const r = m.fresh[0];
    const by = r.vouched_by || r.reviewer_name || r.community_name || "a club officer";
    return { who: fullName(m.builder.person), what: `${r.title}${r.projects?.title ? ` (${r.projects.title})` : ""}`, by: `signed by ${by}${r.reviewer_role ? `, ${r.reviewer_role}` : ""}`, more: m.fresh.length - 1, url: `${site}/u/${m.builder.person.id}` };
  };
  const lines = shown.map(line);
  const rest = n - shown.length;
  const text = [
    hi, "", `This week on Brazework, ${n === 1 ? "one person" : `${n} people`} matching your saved search ${search.name} had work signed by someone who saw it:`, "",
    ...lines.map((l) => `- ${l.who}: ${l.what}, ${l.by}${l.more ? ` (+${l.more} more)` : ""}. ${l.url}`),
    ...(rest > 0 ? [`- and ${rest} more`] : []),
    "", `See them all: ${open}`, "",
    `You get this on Fridays for ${org}'s saved searches. Turn it off or remove the search: ${manage}`,
  ].join("\n");
  const rows = lines.map((l) => `<li style="margin:0 0 10px"><a href="${esc(l.url)}" style="color:#111;font-weight:600">${esc(l.who)}</a>: ${esc(l.what)}<br><span style="color:#555;font-size:13px">${esc(l.by)}${l.more ? ` · +${l.more} more` : ""}</span></li>`).join("");
  const html = `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:520px">
<p>${esc(hi)}</p><p>This week on Brazework, ${n === 1 ? "one person" : `${n} people`} matching your saved search <strong>${esc(search.name)}</strong> had work signed by someone who saw it:</p>
<ul style="padding-left:18px">${rows}${rest > 0 ? `<li>and ${rest} more</li>` : ""}</ul>
<p><a href="${esc(open)}" style="display:inline-block;background:#111;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none">See them all</a></p>
<p style="font-size:12px;color:#666">You get this on Fridays for ${esc(org)}'s saved searches. <a href="${esc(manage)}" style="color:#666">Turn it off or remove the search</a>.</p></div>`;
  return { subject, text, html };
}
