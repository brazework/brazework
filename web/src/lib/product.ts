import { PLACES } from "@/lib/places";

// What Brazework is, once. Torch's instructions (lib/copilot.ts), what other AI tools are told
// (api/mcp/route.ts) and docs/product.md all say this, and tests/product.test.ts fails when one drifts,
// so an old description can't steer the next change. Changing what the product is starts here.
/** The line under the headline, in search results and in the README. The same words everywhere. */
export const LINE = "Your work, signed by the people who saw it. Torch, your career engine, takes it to the opportunities looking for it.";
/** The homepage's own line while the app it opens onto can't take anyone to an opportunity yet (2026-12-31): the landing page ships
    first. When the new app is live, the homepage goes back to LINE and this goes. */
export const HOME_LINE = "Your work, signed by the people who saw it. Torch, your career engine, writes it up and asks them to sign.";
/** What the homepage opens on: the pain, then what we do about it. Never a promise of a reply; we have no numbers for one. */
export const PAIN = "Interviews should be about the work.";
export const FIX = "Brazework tells your engineers what to ask a job candidate, based on work the candidate has already done.";
// The homepage opening speaks to both sides at once.
export const BOTH = "Brazework starts the conversation with something a person really built.";
export const WHO = "Anyone who builds, in any field: students, professionals and founders.";
export const COST = "Your record is free, always, and so is signing. Plus is optional, for anyone who wants more. Companies pay.";
export const WHAT = "Brazework is the record of what people build, signed by the people who saw it, and it takes them to opportunities: anyone can ask a record a question, and Torch puts the signed work next to what an internship, a job, a lab, a grad program, a competition or a funder asks for.";
export const LOOP = [
  "Put work in: a link, a photo or one sentence. Torch writes it up.",
  "Someone who saw it signs it, by name.",
  "Anyone can ask the record a question. Every answer points at the signed work behind it.",
  "Torch reads that work against what opportunities ask for, writes the note, and it goes when you say so.",
  "What a record couldn't answer, or an opportunity still needs, is the next thing to get signed.",
];
/** The menu, in words: "Home, Portfolio and Opportunities". */
export const PLACE_NAMES = PLACES.map((p) => p.label).join(", ").replace(/, ([^,]*)$/, " and $1");
/** For an assistant explaining where something is. */
export const WHERE = `The app has three places, ${PLACE_NAMES}, and you: your own page beside Home, where they talk their work through with you, and a box at the foot of every page. Home: what people are building and where they post their own, with Explore for signed work and real open projects, and Notifications. Portfolio: their work as a wall anyone can open, with one public link, and tabs for Projects, Cards (one piece of work sent to one person) and Progress (their work month by month and the next step). Openings: companies with work theirs fits (they choose to be found, and answer yes or no), research, competitions, funding, open source and jobs elsewhere with due dates, and beside it their Groups (clubs, teams and labs), Chats and Events. Log work, in the menu, takes anything: a photo, a file, code or a link. Settings has their plan, who can find them and connected tools.`;
