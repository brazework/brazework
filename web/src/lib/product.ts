import { PLACES } from "@/lib/places";

// What Brazework is, once. Torch's instructions (lib/copilot.ts), what other AI tools are told
// (api/mcp/route.ts) and docs/product.md all say this, and tests/product.test.ts fails when one drifts,
// so an old description can't steer the next change. Changing what the product is starts here.
/** The line under the headline, in search results and in the README. The same words everywhere. */
export const LINE = "Your work, signed by the people who saw it. Torch, your agent, takes it to the opportunities looking for it.";
/** What the homepage opens on: the pain, then what we do about it. Never a promise of a reply; we have no numbers for one. */
export const PAIN = "Applying and hearing nothing?";
export const FIX = "Send proof they can check.";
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
/** The menu, in words: "Home, Record and Opportunities". */
export const PLACE_NAMES = PLACES.map((p) => p.label).join(", ").replace(/, ([^,]*)$/, " and $1");
/** For an assistant explaining where something is. */
export const WHERE = `The app has three places, ${PLACE_NAMES}, and you on every page. Home: put work in, see what needs them and their results. Record: their projects, signed results and the brain anyone can question. Opportunities: their goal, what teams there ask for next to their signed work, the one thing to do this week, messages to send to teams, company openings, and tabs for their groups (clubs, teams and labs), chats and events.`;
