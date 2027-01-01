import type { BrainFact } from "@/lib/record-brain";
import type { Goal, GoalKind } from "@/lib/goals";
import { closeness, KINDS, kindsIn, kindsOfTitle, type WorkKind } from "@/lib/work-kinds";

// Openings from companies' own public job boards, next to what a member can show, and the few they line up to go for
// together. Everything here is read, never judged: what a posting names, what a signed result or a logged project
// names, and where the two meet. Nobody gets a score, and a posting's words are only what it says itself.
// Pure (tests/outside.test.ts); lib/outside-load.ts reads the boards.

/** Companies that make physical things and publish their openings on Greenhouse's public board. `fields`: what they do. */
export const BOARDS: { id: string; name: string; fields: string }[] = [
  { id: "rocketlab", name: "Rocket Lab", fields: "aerospace space rocketry propulsion satellites" },
  { id: "spacex", name: "SpaceX", fields: "aerospace space rocketry propulsion satellites" },
  { id: "relativity", name: "Relativity Space", fields: "aerospace space rocketry propulsion additive manufacturing" },
  { id: "stokespacetechnologies", name: "Stoke Space", fields: "aerospace space rocketry propulsion" },
  { id: "astranis", name: "Astranis", fields: "aerospace space satellites electronics" },
  { id: "planetlabs", name: "Planet", fields: "aerospace space satellites data" },
  { id: "blacksky", name: "BlackSky", fields: "aerospace space satellites data" },
  { id: "andurilindustries", name: "Anduril", fields: "aerospace robotics defense embedded" },
  { id: "apptronik", name: "Apptronik", fields: "robotics mechanical controls" },
  { id: "agilityrobotics", name: "Agility Robotics", fields: "robotics mechanical controls" },
  { id: "nuro", name: "Nuro", fields: "robotics autonomous vehicles software" },
  { id: "waymo", name: "Waymo", fields: "robotics autonomous vehicles software machine learning" },
  { id: "figureai", name: "Figure", fields: "robotics mechanical controls electronics" },
  { id: "flyzipline", name: "Zipline", fields: "aerospace robotics drones embedded mechanical" },
  { id: "formlabs", name: "Formlabs", fields: "additive manufacturing mechanical materials" },
  { id: "markforged", name: "Markforged", fields: "additive manufacturing mechanical materials" },
  { id: "neuralink", name: "Neuralink", fields: "biomedical medical devices neuroscience electronics" },
  { id: "ginkgobioworks", name: "Ginkgo Bioworks", fields: "biology biotech bioengineering lab" },
  { id: "recursionpharmaceuticals", name: "Recursion", fields: "biology biotech medicine chemistry machine learning" },
  { id: "lilasciences", name: "Lila Sciences", fields: "biology chemistry materials science machine learning lab" },
  { id: "redwoodmaterials", name: "Redwood Materials", fields: "energy battery materials chemical climate" },
  { id: "verkada", name: "Verkada", fields: "electronics embedded software hardware" },
  // Software, AI and data (Josh, 2026-12-31: every kind of engineer), each a public Greenhouse board checked that day.
  { id: "stripe", name: "Stripe", fields: "software payments infrastructure backend systems" },
  { id: "figma", name: "Figma", fields: "software design tools frontend product engineering" },
  { id: "anthropic", name: "Anthropic", fields: "ai machine learning research software safety" },
  { id: "databricks", name: "Databricks", fields: "data machine learning distributed systems software" },
  { id: "cloudflare", name: "Cloudflare", fields: "software networking security systems infrastructure" },
  { id: "mongodb", name: "MongoDB", fields: "software databases distributed systems" },
  { id: "vercel", name: "Vercel", fields: "software web frontend infrastructure developer tools" },
  { id: "scaleai", name: "Scale AI", fields: "ai machine learning data software" },
  { id: "robinhood", name: "Robinhood", fields: "software finance mobile backend" },
  { id: "duolingo", name: "Duolingo", fields: "software mobile learning ai product" },
];

export const AREAS = [
  { id: "design", label: "Design", means: "CAD, drawings, analysis" },
  { id: "make", label: "Make", means: "Machining, printing, assembly" },
  { id: "test", label: "Test", means: "Test stands, measuring, data" },
  { id: "electronics", label: "Electronics", means: "Boards, sensors, firmware" },
  { id: "software", label: "Software", means: "Code, controls, models" },
  { id: "science", label: "Lab science", means: "Biology, chemistry, materials" },
] as const;
export type Area = (typeof AREAS)[number]["id"];

// What postings ask for by name, and how they and people write it. Whole words only.
const SKILLS: { name: string; area: Area; /** The kind of work it belongs to; none when every kind uses it. */ kind?: WorkKind; is: RegExp }[] = [
  { name: "CAD", area: "design", kind: "mechanical", is: /\b(CAD|solid ?works|siemens nx|\bNX\b|catia|creo|onshape|fusion 360|inventor|autocad)\b/i },
  { name: "Stress analysis (FEA)", area: "design", kind: "mechanical", is: /\b(FEA|finite element|ansys|nastran|abaqus|stress analysis|structural analysis)\b/i },
  { name: "Fluids and heat (CFD)", area: "design", kind: "mechanical", is: /\b(CFD|computational fluid|openfoam|star-ccm|thermal analysis|heat transfer|fluid (dynamics|systems))\b/i },
  { name: "Tolerancing (GD&T)", area: "design", kind: "mechanical", is: /\bGD ?& ?T\b|\btolerancing\b|\btolerance (stack|analys)\w*|\btight tolerances?\b/i },
  { name: "Machining", area: "make", kind: "make", is: /\b(CNC|machining|machinist|lathe|milling|mill)\b/i },
  { name: "3D printing", area: "make", kind: "make", is: /\b(3d[- ]print\w*|additive manufactur\w*|printed (part|bracket|hand)|FDM|SLA)\b/i },
  { name: "Welding", area: "make", kind: "make", is: /\b(weld\w*|braz(e|ed|ing))\b/i },
  { name: "Composites", area: "make", kind: "make", is: /\b(composites?|carbon fib(er|re)|layup)\b/i },
  { name: "Assembly", area: "make", is: /\b(assembl(y|ies|ing)|integration and test|hands-on build)\b/i },
  { name: "Propulsion testing", area: "test", kind: "aero", is: /\b(static fire|hot[- ]?fire|engine test\w*|propulsion test\w*|test stand|cryogenic\w*)\b/i },
  { name: "Vibration and load testing", area: "test", is: /\b(vibration|shock test\w*|load test\w*|environmental test\w*|structural test\w*|tensile)\b/i },
  { name: "Data acquisition", area: "test", is: /\b(data acquisition|DAQ|labview|instrumentation|load cells?|thermocouples?|strain gauges?)\b/i },
  { name: "Test planning", area: "test", is: /\b(test (plan|procedure|campaign|engineer|engineering)\w*|root cause|failure analysis)\b/i },
  { name: "Circuit boards", area: "electronics", kind: "electrical", is: /\b(PCBs?|altium|kicad|circuit (board|design)\w*|schematics?)\b/i },
  { name: "Firmware", area: "electronics", kind: "embedded", is: /\b(firmware|embedded|STM32|ESP32|arduino|microcontrollers?|RTOS)\b/i },
  { name: "FPGA", area: "electronics", kind: "embedded", is: /\b(FPGAs?|verilog|VHDL|systemverilog)\b/i },
  { name: "Lab instruments", area: "electronics", is: /\b(oscilloscopes?|multimeters?|logic analy[sz]ers?|spectrum analy[sz]ers?|solder\w*)\b/i },
  { name: "Radio (RF)", area: "electronics", kind: "electrical", is: /\b(RF|antennas?|LoRa|radio frequency)\b/ },
  { name: "Python", area: "software", is: /\bpython\b/i },
  { name: "C++", area: "software", is: /\bC\+\+|\bC\/C\+\+|\bembedded C\b/i },
  { name: "MATLAB", area: "software", is: /\b(matlab|simulink)\b/i },
  { name: "Controls", area: "software", kind: "robotics", is: /\b(control systems?|controls engineer\w*|control theory|PID|GNC|guidance, navigation|motion planning|kinematics)\b/i },
  { name: "Robotics software (ROS)", area: "software", kind: "robotics", is: /\b(ROS ?2?|robot operating system)\b/ },
  { name: "Machine learning", area: "software", kind: "ai", is: /\b(machine learning|deep learning|pytorch|tensorflow|computer vision|opencv)\b/i },
  // Software work, by what it's built and run with: a result about a database or a deploy is software work too.
  { name: "Databases", area: "software", kind: "platform", is: /\b(postgres(ql)?|mysql|mongodb|redis|cassandra|dynamodb|databases?|SQL|patroni|replication|failover)\b/i },
  { name: "Kubernetes and containers", area: "software", kind: "platform", is: /\b(kubernetes|k8s|docker|containers?iz\w*|helm charts?|EKS|GKE|service mesh|istio)\b/i },
  { name: "Cloud infrastructure", area: "software", kind: "platform", is: /\b(AWS|GCP|google cloud|azure|terraform|pulumi|cloudformation|infrastructure[- ]as[- ]code|cloud infrastructure)\b/i },
  { name: "Reliability", area: "software", kind: "platform", is: /\b(site reliability|SRE|uptime|on-?call|incident response|observability|prometheus|grafana|datadog|opentelemetry|SLOs?|high availability|failover)\b/i },
  { name: "Build and deploy", area: "software", kind: "platform", is: /\b(CI\/CD|continuous (integration|delivery|deployment)|deploy(s|ments?)? (pipelines?|from|time)|our deploys|build times?|github actions|jenkins|argo ?cd)\b/i },
  { name: "Backend services", area: "software", kind: "platform", is: /\b(back-?end|microservices?|distributed systems?|gRPC|REST APIs?|kafka|message queues?|API latency|golang)\b/i },
  { name: "Web apps", area: "software", kind: "software", is: /\b(react|next\.?js|typescript|javascript|front-?end|web ?apps?|websites?)\b/i },
  { name: "Mobile apps", area: "software", kind: "software", is: /\b(iOS|swiftui|android|kotlin|react native|mobile apps?)\b/i },
  { name: "Security", area: "software", kind: "security", is: /\b(penetration test\w*|vulnerabilit\w*|threat model\w*|cryptograph\w*|appsec|reverse engineer\w*)\b/i },
  { name: "Language models", area: "software", kind: "ai", is: /\b(LLMs?|large language models?|retrieval[- ]augmented|RAG|fine-?tun\w+|prompt engineering|AI agents?)\b/i },
  { name: "Data pipelines", area: "software", kind: "data", is: /\b(data pipelines?|ETL|airflow|apache spark|pyspark|dbt|data warehouse\w*|snowflake|bigquery)\b/i },
  { name: "Cell culture", area: "science", kind: "bio", is: /\b(cell culture|tissue culture|mammalian cells?)\b/i },
  { name: "Molecular biology", area: "science", kind: "bio", is: /\b(PCR|cloning|CRISPR|sequencing|molecular biology|gel electrophoresis)\b/ },
  { name: "Microscopy", area: "science", is: /\b(microscopy|microscopes?|SEM)\b/ },
  { name: "Chemistry", area: "science", kind: "chem", is: /\b(HPLC|mass spec\w*|spectroscopy|organic synthesis|analytical chemistry|electrochem\w*)\b/i },
  { name: "Materials", area: "science", kind: "chem", is: /\b(materials science|metallurg\w*|material characterization|battery materials|polymers?)\b/i },
];
const AREA_OF = new Map(SKILLS.map((s) => [s.name, s.area]));
export const areaOf = (skill: string): Area | undefined => AREA_OF.get(skill);
const KIND_OF = new Map(SKILLS.flatMap((s) => (s.kind ? [[s.name, s.kind] as const] : [])));
/** The kinds of work a list of skills belongs to. */
export const kindsOfSkills = (skills: string[]): WorkKind[] => [...new Set(skills.flatMap((s) => KIND_OF.get(s) ?? []))];
/** The kinds of work some plain words are about: what they call it, and what it was made with. */
export const kindsOf = (text: string): WorkKind[] => [...new Set([...kindsOfSkills(skillsIn(text)), ...kindsIn(text)])];
export const skillsIn = (text: string): string[] => SKILLS.filter((s) => s.is.test(text)).map((s) => s.name);

/** One line of a board's list. */
export type Post = { id: string; board: string; title: string; place: string; url: string; updated: string };
/** A posting read in full: what it names, and the things that rule people out. */
export type Outside = Post & { ref: string; company: string; asks: string[]; usOnly: boolean; closes: string | null; pay: string; /** Set on ones from lib/ways.ts: research, competitions, funding, open source, mentors. */ way?: string; note?: string; sides?: Area[]; /** Who a way is for; none when it is open to any kind of work. */ kinds?: WorkKind[]; /** A prize or a grant big enough to lead with. */ big?: boolean };
export type Kept = Outside & { state: "lined" | "applied" };
/** What a member can show: each skill, and the signed result or the logged project that names it. */
export type Have = { signed: Record<string, { id: string; title: string; by: string }>; logged: Record<string, string> };

export const refOf = (p: Pick<Post, "board" | "id">) => `gh:${p.board}:${p.id}`;
export const isRef = (s: string) => { const m = /^gh:([a-z0-9]{2,40}):([0-9]{3,20})$/.exec(s); return m && BOARDS.some((b) => b.id === m[1]) ? { board: m[1], id: m[2] } : null; };

const TECH = /\b(engineer\w*|scientist|technician|machinist|welder|research\w*|developer|software|hardware|firmware|robotic\w*|propulsion|avionics|mechanical|electrical|chemist|biolog\w*|manufactur\w*|test|designer|analyst|intern|internship|co-op|apprentice)\b/i;
const OFFICE = /\b(account(ant|s|ing)?|sales|recruit\w*|marketing|legal|counsel|payroll|people|talent|finance|financial|procurement|buyer|executive assistant|administrator|communications|brand|tax|real estate|customer success|business (development|operations|systems|analyst|intern)|program manager|operations analyst)\b/i;
/** Whether a posting is technical work, by its title. */
export const technical = (title: string) => TECH.test(title) && !OFFICE.test(title);
const INTERN = /\b(intern|interns|internship|co-?op)\b/i, SENIOR = /\b(senior|sr\.?|staff|principal|lead|manager|director|head|vp|vice president|chief|supervisor)\b/i;

/** The words of a posting's page, without its markup. */
export function plainText(html: string): string {
  const un = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&lsquo;/g, "'").replace(/&nbsp;/g, " ").replace(/&[mn]dash;/g, "-").replace(/&amp;/g, "&");
  return un(un(html)).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

export function readPost(p: Post, html: string, closes: string | null): Outside {
  const text = plainText(html);
  // The part about the work and what they want, not the paragraph every posting opens with or the one on benefits.
  const from = Math.max(0, text.search(/\b(responsibilities|what you.ll|you will|your role|in this role|the role|about the (role|job|team))\b/i)), rest = text.slice(from);
  const end = rest.slice(60).search(/\b(compensation|benefits|pay range|salary range|equal opportunity|what we offer)\b/i), work = end < 0 ? rest : rest.slice(0, end + 60);
  const pay = /\$ ?\d[\d,]*(?:\.\d\d)? ?(?:USD)? ?(?:-|–|—|to)? ?(?:\$ ?\d[\d,]*(?:\.\d\d)?)?(?: ?(?:USD|per hour|\/ ?h(?:ou)?r|hourly|per year|annually))*/i.exec(end < 0 ? rest : rest.slice(end + 60))?.[0].trim() ?? "";
  return { ...p, ref: refOf(p), company: BOARDS.find((b) => b.id === p.board)?.name ?? "", asks: skillsIn(`${p.title}. ${work}`).slice(0, 7), usOnly: /\bU\.?S\.? (person|citizen)|\bITAR\b|export control/i.test(text), closes, pay: pay.length > 3 && pay.length <= 60 ? pay : "" };
}

export function whatYouHave(facts: (Pick<BrainFact, "id" | "title" | "detail"> & { signers: { name: string }[] })[], projects: { title: string; summary: string; tools: string[] }[]): Have {
  const have: Have = { signed: {}, logged: {} };
  for (const f of facts) for (const s of skillsIn(`${f.title}. ${f.detail}`)) have.signed[s] ??= { id: f.id, title: f.title, by: f.signers[0]?.name ?? "someone who saw it" };
  for (const p of projects) for (const s of skillsIn(`${p.title}. ${p.summary}. ${p.tools.join(", ")}`)) if (!have.signed[s]) have.logged[s] ??= p.title;
  return have;
}

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9+]+/).filter((w) => w.length > 2 && !["and", "the", "for", "with", "your", "work"].includes(w)).map((w) => w.replace(/(ics|ing|s)$/, ""));

/** The postings worth reading in full: the right kind for the goal, nearest its words, no more than three from one company. */
/** What's asked for most right now in the postings nearest the goal: skills counted across real titles, never a generic list.
 *  Pure; `n` is how many postings name it. Empty when the goal matches too few postings to say anything. */
export function trendingFor(posts: Post[], goal: Pick<Goal, "kind" | "target"> | null, me: { field: string }): { skill: string; n: number }[] {
  const aim = words(goal?.target || me.field);
  const pool = aim.length ? posts.filter((p) => { const t = words(p.title), does = words(BOARDS.find((b) => b.id === p.board)?.fields ?? ""); return aim.some((w) => t.some((x) => x.startsWith(w)) || does.some((x) => x.startsWith(w))); }) : posts;
  if (pool.length < 8) return [];
  const n = new Map<string, number>();
  for (const p of pool) for (const s of skillsIn(p.title)) n.set(s, (n.get(s) ?? 0) + 1);
  return [...n.entries()].filter(([, k]) => k >= 2).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([skill, k]) => ({ skill, n: k }));
}

export function choose(posts: Post[], goal: Pick<Goal, "kind" | "target"> | null, me: { type: "student" | "professional" | null | undefined; field: string; have: Have }, n = 14): Post[] {
  const early = goal ? goal.kind === "internship" : me.type !== "professional";
  const aim = words(goal?.target || me.field).filter((w) => w !== "engineer"), skills = new Set([...Object.keys(me.have.signed), ...Object.keys(me.have.logged)]);
  const mine = whoYouAre(goal, me.field, me.have);
  const near = (p: Post) => {
    const asked = kindsOfTitle(p.title), close = closeness(asked, mine);
    if (mine.length && asked.length && !close) return 0;
    const title = words(p.title), does = words(BOARDS.find((b) => b.id === p.board)?.fields ?? "");
    return close * 5 + aim.filter((w) => title.some((t) => t.startsWith(w))).length * 4 + aim.filter((w) => does.some((t) => t.startsWith(w))).length * 2 + skillsIn(p.title).filter((s) => skills.has(s)).length * 2;
  };
  const right = posts.filter((p) => technical(p.title) && !/\b(manager|director|head of|vp|vice president|supervisor)\b/i.test(p.title) && // builds, not runs a department
     (early ? INTERN.test(p.title) : !INTERN.test(p.title) && (me.type === "professional" || !SENIOR.test(p.title))));
  const per = new Map<string, number>(), seen = new Set<string>(), out: Post[] = [];
  for (const { p, s } of right.map((p) => ({ p, s: near(p) })).sort((a, b) => b.s - a.s || b.p.updated.localeCompare(a.p.updated))) {
    const same = `${p.board}|${p.title.toLowerCase().replace(/\b(spring|summer|fall|autumn|winter|20\d\d)\b/g, "").replace(/[^a-z]+/g, " ").trim()}`, k = per.get(p.board) ?? 0;
    if (s === 0 && (aim.length || mine.length) && out.length >= 4) break;
    if (k >= 3 || seen.has(same)) continue;
    per.set(p.board, k + 1); seen.add(same); out.push(p);
    if (out.length === n) break;
  }
  return out;
}

/** The kinds of work someone does: what they're going for and what they've made, or their field when neither says. */
export function whoYouAre(goal: Pick<Goal, "target"> | null, field: string, have: Have): WorkKind[] {
  const said = [...kindsOf(goal?.target ?? ""), ...kindsOfSkills([...Object.keys(have.signed), ...Object.keys(have.logged)])];
  return [...new Set(said.length ? said : kindsOf(field))];
}
const FOR_GOAL: Partial<Record<GoalKind, string[]>> = { research: ["research"], grad: ["research"], competition: ["competition"], funding: ["funding"], internship: ["internship", "research"] };
/** Whether one is worth picking for someone at all. A poor match is left out, never shown lower down: the kind of work has
 *  to be theirs, or the posting has to name something they've done. Money is for people looking for money. */
export function fitsYou(o: Outside, mine: WorkKind[], h: Have, goal: GoalKind | null = null): boolean {
  const meant = !!goal && !!FOR_GOAL[goal]?.includes(o.way ?? "");
  if (o.way) {
    if (o.way === "funding" && goal && !meant) return false;
    if (!o.kinds?.length) return meant;
    return mine.length ? closeness(o.kinds, mine) === 2 : meant;
  }
  const asked = kindsOfTitle(o.title);
  if (asked.length && mine.length) return closeness(asked, mine) > 0;
  return canShow(o, h).length + hasLogged(o, h).length > 0;
}

/** The sides of the work something signed shows. */
export const whatShows = (h: Have) => new Set(Object.keys(h.signed).map(areaOf));
export const canShow = (o: Pick<Outside, "asks">, h: Have) => o.asks.filter((a) => h.signed[a]);
const hasLogged = (o: Pick<Outside, "asks">, h: Have) => o.asks.filter((a) => h.logged[a]);
/** The order they're read in: most that your signed work answers, then your logged work, as they came. */
export const inOrder = <T extends Outside>(list: T[], h: Have): T[] => list.map((o, i) => ({ o, i })).sort((a, b) => canShow(b.o, h).length - canShow(a.o, h).length || hasLogged(b.o, h).length - hasLogged(a.o, h).length || a.i - b.i).map((x) => x.o);

export type Rounded = { id: Area; label: string; means: string; signed: { id: string; title: string } | null; logged: string | null; asks: { skill: string; company: string } | null };
/** Each side of the work: what you can show for it, and which of your lineup asks for it. */
export function rounded(h: Have, lineup: Outside[]): Rounded[] {
  return AREAS.map((a) => {
    const signed = Object.entries(h.signed).find(([s]) => areaOf(s) === a.id)?.[1] ?? null;
    const logged = Object.entries(h.logged).find(([s]) => areaOf(s) === a.id)?.[1] ?? null;
    const asks = lineup.flatMap((o) => o.asks.map((skill) => ({ skill, company: o.company }))).find((x) => areaOf(x.skill) === a.id) ?? lineup.filter((o) => o.sides?.includes(a.id)).map((o) => ({ skill: `${a.label.toLowerCase()} work`, company: o.company }))[0] ?? null;
    return { ...a, signed, logged, asks };
  });
}

const list2 = (xs: string[]) => { const l = xs.slice(0, 2).map((x) => (/^[A-Z][a-z]+( [a-z(]|$)/.test(x) && !/^(Python|Kubernetes)/.test(x) ? x[0].toLowerCase() + x.slice(1) : x)); return l.join(" and "); };
/** The one to go for next, and why. It adds the most sides your lineup doesn't cover yet, and you can already answer some of
 *  it. `first`: the kind that fits the goal (a research goal starts with research, not a job). */
export function suggest(open: Outside[], lineup: Outside[], h: Have, first?: (o: Outside) => boolean, mine: WorkKind[] = []): { opening: Outside; why: string } | null {
  const left = open.filter((o) => (o.asks.length || o.sides?.length) && !lineup.some((l) => l.ref === o.ref));
  if (!left.length) return null;
  const covered = new Set(lineup.flatMap((o) => o.asks)), signed = whatShows(h);
  const of = (o: Outside) => new Set<Area | undefined>([...(o.sides ?? []), ...o.asks.map(areaOf)]);
  const sides = new Set(lineup.flatMap((o) => [...of(o)]));
  const worth = (o: Outside) => Math.min(canShow(o, h).length, 2) * 3 + Math.min(hasLogged(o, h).length, 2) + [...of(o)].filter((x) => !sides.has(x)).length * (lineup.length ? 2 : 0)
    + (lineup.some((l) => l.board === o.board && l.way === o.way) ? 0 : 1) + (o.sides?.some((x) => signed.has(x)) ? 2 : 0) + (first?.(o) && !lineup.some(first) ? 20 : 0) + (o.big && !lineup.some((l) => l.big) ? 1 : 0)
    + closeness(o.kinds ?? kindsOfTitle(o.title), mine) * 3;
  const opening = left.reduce((best, o) => (worth(o) > worth(best) ? o : best), left[0]);
  const name = (a: Area) => AREAS.find((x) => x.id === a)!.label.toLowerCase();
  if (opening.way) {
    const fresh = opening.sides!.filter((x) => !signed.has(x)), near = opening.sides!.find((x) => signed.has(x));
    const about = near ? `Your signed ${name(near)} work is a good start for it.` : `It's a way into ${name(fresh[0])} work.`;
    return { opening, why: `${about}${near && fresh.length ? ` It would also add ${name(fresh[0])}, which nothing signed on your record shows yet.` : ""}` };
  }
  const show = canShow(opening, h)[0], log = hasLogged(opening, h)[0], fresh = opening.asks.filter((a) => !covered.has(a));
  const why = show ? `It asks for ${list2([show])}, and “${h.signed[show].title}” already shows it.` : log ? `It asks for ${list2([log])}, which you've done in “${h.logged[log]}”. Get that signed and you can prove it.` : `It's close to where you're headed, and it asks for ${list2(opening.asks)}.`;
  return { opening, why: why + (lineup.length && fresh.length ? ` It also adds ${list2(fresh)}, which nothing else in your lineup asks for.` : "") };
}

/** Three at a time, best first and not three of a kind: each picked as if the ones before it were already lined up. */
export function picks(all: Outside[], lineup: Outside[], h: Have, first?: (o: Outside) => boolean, n = 9, you: { mine: WorkKind[]; goal?: GoalKind | null } = { mine: whoYouAre(null, "", h) }): Outside[] {
  const out: Outside[] = [], fit = all.filter((o) => fitsYou(o, you.mine, h, you.goal));
  for (let next = suggest(fit, lineup, h, first, you.mine); next && out.length < n; next = suggest(fit, [...lineup, ...out], h, first, you.mine)) out.push(next.opening);
  return out;
}
/** Why this one, from one thing they did: signed work first, then work they logged, then what it would add. */
export function whyThis(o: Pick<Outside, "asks" | "sides"> & Partial<Pick<Outside, "title" | "way" | "kinds">>, h: Have, mine: WorkKind[] = []): { text: string; signed: { id: string; title: string; by: string } | null; logged: string | null } {
  const name = (a: Area | undefined) => AREAS.find((x) => x.id === a)?.label.toLowerCase() ?? "";
  const kinds = o.kinds ?? kindsOfTitle(o.title ?? ""), label = (k: WorkKind) => KINDS[k].label, kindOf = (s: string) => kindsOfSkills([s])[0];
  // By name first, then by the kind of work. An opening that says which kind it's for never matches on "software" alone.
  const does = (from: Record<string, unknown>) => o.asks.find((a) => from[a]) ?? Object.keys(from).find((s) => (kinds.length ? kinds.includes(kindOf(s)) : o.sides?.includes(areaOf(s)!)));
  const s = does(h.signed), l = does(h.logged), say = (x: string) => (o.asks.includes(x) ? `It asks for ${list2([x])}` : `It's ${kinds.length ? label(kindOf(x)) : name(areaOf(x))} work`);
  if (s) return { text: `${say(s)}, and your signed result shows it.`, signed: h.signed[s], logged: null };
  if (l) return { text: `${say(l)}, which you've done. Get it verified and it counts here.`, signed: null, logged: h.logged[l] };
  const aimed = kinds.find((k) => mine.includes(k));
  if (aimed) return { text: `It's ${label(aimed)} work, which is where you're headed.`, signed: null, logged: null };
  const adds = o.sides?.[0] ?? areaOf(o.asks[0]);
  return { text: adds ? `It would add ${name(adds)} work, which nothing on your record shows yet.` : "Open to anyone with a project to push further.", signed: null, logged: null };
}
/** How long is left, in words. */
export function closesIn(closes: string | null, today: string): string {
  if (!closes) return "No closing date given";
  const d = Math.round((Date.parse(closes.slice(0, 10)) - Date.parse(today)) / 864e5);
  return d < 0 ? "Closed" : d === 0 ? "Closes today" : d === 1 ? "Closes tomorrow" : d <= 21 ? `Closes in ${d} days` : `Closes ${new Date(closes).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" })}`;
}
