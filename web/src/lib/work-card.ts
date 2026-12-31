import { withoutTitle } from "@/lib/in-short";
import { mediaUrl } from "@/lib/media";

// A card (supabase/work-cards.sql): one piece of work, who signed it, and a line for whoever it's sent to. Pure.
export type CardFacts = {
  title: string; /** The result somebody signed, or "". */ result: string; detail: string; by: string; role: string; milestone: string;
  photo: string | null; who: string; first: string; headline: string; avatar: string | null; waiting: boolean; /** The first thing they said about it, for a card with no photo. */ words?: string;
};
export type SentCard = {
  id: string; for: string; note: string; look: "light" | "dark"; photo: string; mine: boolean;
  project: { id: string; title: string; summary: string; tools: string[] | null };
  person: { id: string; first: string; last: string; headline: string; avatar: string; handle: string | null };
  signed: { id: string; title: string; detail: string; by: string; club: string; on: string | null }[];
  explained: { claim: string }[] | null;
};
/** "Dr. Lee, Professor · utexas.edu" as a name and the rest. */
export const nameAndRole = (by: string, club = "") => { const [name, ...rest] = by.split(","); return { by: name.trim(), role: rest.join(",").trim() || club }; };
export function factsOf(c: SentCard): CardFacts {
  const s = c.signed[0], w = s ? nameAndRole(s.by, s.club) : { by: "", role: "" };
  return { title: c.project.title, result: s?.title ?? "", detail: s?.detail ?? "", ...w, milestone: s?.id ?? "", photo: c.photo.startsWith("file:") ? `/api/card-files/${c.id}` : c.photo ? mediaUrl(c.photo) : null, who: `${c.person.first} ${c.person.last}`.trim(), first: c.person.first, headline: c.person.headline, avatar: c.person.avatar ? mediaUrl(c.person.avatar) : null, waiting: false, words: withoutTitle(c.project.title, c.project.summary) };
}
/** A photo to pick for your own card: one you posted, or a file on the project. */
export const pickUrl = (photo: string) => (photo.startsWith("file:") ? `/api/project-files/${photo.slice(5)}` : mediaUrl(photo));
/** Ways to open somewhere with the link already written. Nothing is sent from here: the person presses send there. */
export function sendWays(url: string, about: string): { name: string; href: string }[] {
  const q = encodeURIComponent, text = `${about}\n${url}`;
  return [{ name: "Email", href: `mailto:?subject=${q(about)}&body=${q(text)}` }, { name: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${q(url)}` }, { name: "Text", href: `sms:?&body=${q(text)}` }];
}
/** What opens a link only to draw its preview, so it isn't counted as somebody looking. */
export const isPreview = (agent: string | null) => !agent || /bot|crawl|spider|preview|facebookexternalhit|slack|discord|whatsapp|telegram|linkedin|twitter|skype|embed|curl|wget|headless/i.test(agent);
