import type { GoalKind } from "@/lib/goals";
import { whatShows, type Area, type Have, type Outside } from "@/lib/outside";

// Ways forward that company job boards don't list: research, competitions, money, open source and mentors. Each was read on
// the organizer's own page or an official announcement on the day in CHECKED, and links there. A date is given only when it
// was found; otherwise the line says so. One whose date has passed stops showing by itself. Pure (tests/ways.test.ts).
export const CHECKED = "2026-12-31";
export type WayKind = "research" | "internship" | "competition" | "funding" | "open source" | "mentor";
export const WAY_LABEL: Record<WayKind, string> = { research: "Research", internship: "Internships", competition: "Competitions", funding: "Funding", "open source": "Open source", mentor: "Mentors" };
type Way = { id: string; kind: WayKind; title: string; by: string; place: string; url: string; /** Last day, or null when none was found. */ closes: string | null; note: string; sides: Area[]; students: boolean; usOnly?: boolean; pay?: string };

export const WAYS: Way[] = [
  { id: "doe-suli-summer-2027", kind: "research", title: "Summer internship at a national lab (SULI)", by: "U.S. Department of Energy", place: "National labs, U.S.", url: "https://science.osti.gov/wdts/suli/How-to-Apply", closes: "2027-01-06", note: "Due 5 PM Eastern, with two recommendation letters. U.S. citizens and permanent residents.", sides: ["science", "test", "software"], students: true, usOnly: true },
  { id: "doe-cci-summer-2027", kind: "research", title: "Community College Internships", by: "U.S. Department of Energy", place: "National labs, U.S.", url: "https://science.osti.gov/wdts/cci", closes: "2027-01-06", note: "For community college students. Technical work beside lab staff.", sides: ["make", "test", "electronics"], students: true, usOnly: true },
  { id: "reu-psu-power-2027", kind: "research", title: "Summer research in power and propulsion (REU)", by: "Penn State", place: "University Park, PA", url: "https://www.psu.edu/news/engineering/story/undergrads-can-conduct-research-prepare-careers-power-and-propulsion", closes: "2027-02-05", note: "Undergraduates join a mechanical, aerospace or materials research group.", sides: ["test", "design", "science"], students: true },
  { id: "reu-utep-imas-2027", kind: "research", title: "Summer research in manufacturing (REU)", by: "UTEP", place: "El Paso, TX", url: "https://www.utep.edu/couri/imas-reu/", closes: "2027-02-15", note: "Ten weeks, May 24 to July 31, 2027.", sides: ["make", "design"], students: true },
  { id: "reu-rit-bio-2027", kind: "research", title: "Summer research in biomedical manufacturing (REU)", by: "RIT", place: "Rochester, NY", url: "https://www.rit.edu/engineeringtechnology/nsf-reu-advanced-manufacturing-biomedical-applications", closes: null, note: "Paid, May 30 to August 7, 2027. We didn't find the due date: check the page.", sides: ["science", "make", "electronics"], students: true },
  { id: "nasa-intern-summer-2027", kind: "internship", title: "NASA internships, summer 2027", by: "NASA", place: "NASA centers, U.S.", url: "https://www.nasa.gov/learning-resources/internship-programs/", closes: "2027-03-01", note: "Applications go through NASA STEM Gateway. U.S. citizens.", sides: ["design", "test", "software", "electronics"], students: true, usOnly: true },
  { id: "rascal-2027", kind: "competition", title: "RASC-AL: design a space mission concept", by: "NASA", place: "Final in Cocoa Beach, FL", url: "https://rascal.nianet.org", closes: "2027-02-24", note: "University teams. Proposal and video due. Teams were asked to say they'd enter back in October, so write to them first if you haven't.", sides: ["design", "software"], students: true, pay: "$7,500 to each finalist team" },
  { id: "gsoc-2027", kind: "open source", title: "Google Summer of Code", by: "Google", place: "Remote", url: "https://developers.google.com/open-source/gsoc/timeline", closes: "2027-03-30", note: "Proposals open March 15. Paid work on an open project, with a mentor who can sign for it. 18 and over.", sides: ["software"], students: false },
  { id: "fsae-2027", kind: "competition", title: "Formula SAE, Michigan", by: "SAE International", place: "Brooklyn, MI", url: "https://www.fsaeonline.com/cdsweb/reg/UpcomingCompList.aspx", closes: "2027-05-12", note: "May 12 to 15, 2027, marked tentative. Join your school's team now to be on the car.", sides: ["design", "make", "test"], students: true },
  { id: "igem-2027", kind: "competition", title: "iGEM: build something with biology", by: "iGEM Foundation", place: "Paris in October", url: "https://competition.igem.org", closes: null, note: "Teams form in the first months of the year. Check their site for this year's dates.", sides: ["science"], students: true },
  { id: "dyson-2027", kind: "competition", title: "James Dyson Award", by: "James Dyson Foundation", place: "Worldwide", url: "https://www.jamesdysonaward.org/", closes: null, note: "For students and recent graduates with a working design. The 2027 dates weren't up yet. Last year's closed July 15.", sides: ["design", "make"], students: true },
  { id: "emergent-ventures", kind: "funding", title: "Emergent Ventures grant", by: "Mercatus Center", place: "Worldwide", url: "https://www.mercatus.org/emergent-ventures", closes: null, note: "Money for one ambitious idea, for people 13 and over. We found no fixed due date.", sides: [], students: false },
  { id: "medici-1517", kind: "funding", title: "Medici Project", by: "1517 Fund", place: "North America", url: "https://1517fund.com/medici", closes: null, note: "For students and people who left school, to push a project further. You send a five minute video.", sides: [], students: true, pay: "$1,000 or more" },
  { id: "openrocket", kind: "open source", title: "Help build OpenRocket", by: "OpenRocket", place: "Remote", url: "https://openrocket.info/contribute.html", closes: null, note: "The flight simulator rocketry teams use. They want testers and writers too, not only code.", sides: ["software"], students: false },
  { id: "freecad", kind: "open source", title: "Take a first issue in FreeCAD", by: "FreeCAD", place: "Remote", url: "https://github.com/FreeCAD/FreeCAD/contribute", closes: null, note: "Problems its maintainers marked as good for a first change.", sides: ["software", "design"], students: false },
  { id: "mentorshpe", kind: "mentor", title: "MentorSHPE", by: "SHPE", place: "Online", url: "https://shpe.org/engage/programs/mentorshpe/", closes: null, note: "Three months with a mentor on two to five goals. Check their page for who can join.", sides: [], students: false },
];

const FOR: Partial<Record<GoalKind, WayKind[]>> = { research: ["research"], grad: ["research"], competition: ["competition"], funding: ["funding"], internship: ["internship", "research"] };
/** The ones still open that fit: your goal's kind first, then ones that add a side nobody has signed for you, then the soonest due. */
export function waysFor(goal: { kind: GoalKind } | null, type: "student" | "professional" | null | undefined, h: Have, today: string): Outside[] {
  const want = goal ? FOR[goal.kind] ?? [] : [], signed = whatShows(h);
  const adds = (w: Way) => w.sides.some((s) => !signed.has(s)), near = (w: Way) => w.sides.some((s) => signed.has(s));
  const worth = (w: Way) => (want.includes(w.kind) ? 4 : 0) + (near(w) ? 2 : 0) + (adds(w) ? 1 : 0);
  return WAYS.filter((w) => (!w.closes || w.closes >= today) && (type !== "professional" || !w.students))
    .sort((a, b) => worth(b) - worth(a) || (a.closes ?? "9999").localeCompare(b.closes ?? "9999")).map(asOpening);
}
export const asOpening = (w: Way): Outside => ({ id: w.id, board: "way", ref: `way:${w.id}`, title: w.title, company: w.by, place: w.place, url: w.url, updated: CHECKED, asks: [], usOnly: !!w.usOnly, closes: w.closes, pay: w.pay ?? "", way: w.kind, note: w.note, sides: w.sides });
export const wayBy = (ref: string) => { const w = WAYS.find((x) => `way:${x.id}` === ref); return w ? asOpening(w) : null; };
