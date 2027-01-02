import { PLACES } from "@/lib/places";

// What Brazework is, once. Torch's instructions (lib/copilot.ts), what other AI tools are told
// (api/mcp/route.ts) and docs/product.md all say this, and tests/product.test.ts fails when one drifts,
// so an old description can't steer the next change. Changing what the product is starts here.
/** The line under the headline, in search results and in the README. The same words everywhere. */
export const LINE = "Brazework is where people in STEM build real work, get it verified, and get the opportunities it earns.";
/** The same line, cut down for a headline. */
export const HEADLINE = "Build real work. Get it verified. Get the opportunities it earns.";
export const FIX = "Tell us what you need. Meet three people who’ve built something like it.";
export const WHO = "Everyone who builds in STEM: students, professionals and founders.";
export const COST = "Your record is free, always, and so is signing. Plus is optional, for anyone who wants more. Companies pay.";
export const WHAT = "Brazework is where people in STEM build real work, get it verified, and get the opportunities it earns. The record shows what's backed up and what isn't, someone who saw the work signs it, anyone can ask a record a question, and Torch puts the signed work next to what an internship, a job, a lab, a grad program, a competition or a funder asks for.";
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
export const WHERE = `The app has three places, ${PLACE_NAMES}, and you: your own page beside Home, where they talk their work through with you, and a box at the foot of every page. Home: what people are building and where they post their own, with Explore for signed work and real open projects, and Notifications. Portfolio: their work as a wall anyone can open, with one public link, and tabs for Projects, Cards (one piece of work sent to one person) and Progress (their work month by month and the next step). Opportunities: companies with work theirs fits (they choose to be found, and answer yes or no), research, competitions, funding, open source and jobs elsewhere with due dates, any of which can start a build, and beside it their Groups (clubs, teams and labs), Chats and Events. Log work, in the menu, takes anything: a photo, a file, code or a link. Settings has their plan, who can find them and connected tools.`;
