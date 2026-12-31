// Explore's fields and its search (Josh, 2026-12-31: "all throughout stem, not just robotics"; "search for anything").
// A project's fields come from its own words, so nobody has to file it. Search reads a part, a tool, a person, a signer or a
// plain sentence; when nothing has every word, it gives the closest work and says so. Order is by the words, never by person.
export const STEM = [
  { id: "mechanical", name: "Mechanical and robotics", words: "mechanical robot robotics robotic arm gear gears bracket cad solidworks onshape fusion fusion360 freecad machining cnc mill lathe weld welding print printed printing 3d gripper chassis suspension servo hinge bearing drivetrain actuator motor mechanism fixture fea aluminum manufacturing legged rover" },
  { id: "electronics", name: "Electronics", words: "electronics electronic electrical circuit pcb board kicad eagle altium solder arduino teensy esp32 raspberry microcontroller firmware embedded sensor logger oscilloscope amplifier driver fpga can spi i2c stm32 wiring harness voltage" },
  { id: "software", name: "Software and AI", words: "software app code python javascript typescript react api database backend frontend ai ml llm model neural vision learning algorithm server web compiler linux kubernetes github automation security" },
  { id: "aerospace", name: "Aerospace", words: "aerospace rocket engine propulsion airplane aircraft drone uav quadcopter helicopter wing airfoil aerodynamic flight avionics thrust nozzle cubesat satellite altitude launch parachute" },
  { id: "energy", name: "Energy", words: "energy battery batteries solar wind turbine power charger inverter grid cell lithium photovoltaic mppt bms fuel hydrogen heat thermal efficiency" },
  { id: "biology", name: "Biology and medical", words: "biology biological biomedical medical medicine health plant plants grow grew mushroom mushrooms cell cells dna gene genome protein bacteria culture microscope prosthetic clinical patient neuroscience tissue lab" },
  { id: "chemistry", name: "Chemistry and materials", words: "chemistry chemical materials material polymer composite carbon alloy catalyst corrosion colorimeter absorbance titration synthesis reaction coating ceramic resin steel fatigue tensile" },
  { id: "civil", name: "Civil and environment", words: "civil structural structure bridge concrete beam truss soil water stream river moisture weather environment environmental climate pollution air erosion survey construction building timber seismic irrigation" },
  { id: "physics", name: "Physics and space", words: "physics optics optical laser telescope mirror quantum particle detector plasma cryogenic vacuum space astronomy astrophysics magnetic spectrum photon orbit mars" },
  { id: "math", name: "Math and data", words: "math mathematics statistics statistical data dataset simulation simulate modeling visualization optimization probability regression matlab numerical analysis forecast proof theorem" },
] as const;
export type StemId = (typeof STEM)[number]["id"];

// Words that say nothing about the work, so a sentence can be searched as it's said.
const PLAIN = new Set("a an and any are at be been by can could do does find for from get has have how i in is it its like made make making me my of on or our show some someone somebody something such that the their them there these they this those to us use used uses using want was we were what when where which who with work works would you your project projects anything people person build building built".split(" "));
// The few pairs people swap without thinking. Kept short: a guess that's wrong costs more trust than a miss.
const SAME: Record<string, string[]> = {
  cheap: ["low", "cost"], affordable: ["low", "cost"], plane: ["airplane", "aircraft"], airplane: ["aircraft", "plane"], drone: ["uav", "quadcopter"], pcb: ["board", "circuit"], solar: ["photovoltaic"],
  bot: ["robot"], ml: ["learning"], coding: ["code", "software"], programming: ["code", "software"], hydrology: ["water", "stream"], river: ["stream", "water"], lake: ["water"], sensor: ["logger", "probe"], medical: ["biomedical", "health"], astronomy: ["telescope", "space"],
};
const root = (w: string) => (w.length > 4 ? w.replace(/(ies)$/, "y").replace(/(ing|ers|er|ed|es|s)$/, "") : w.length > 3 ? w.replace(/s$/, "") : w);
export const wordsOf = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const FIELD_WORDS = STEM.map((f) => ({ id: f.id, words: new Set(f.words.split(" ").map(root)) }));

/** The fields a piece of work belongs to, from its own words: the best one, and up to two more that are nearly as close. */
export function stemOf(text: string, named = ""): StemId[] {
  const said = new Set(wordsOf(text).map(root)), told = new Set(wordsOf(named).map(root));
  const hits = FIELD_WORDS.map((f) => ({ id: f.id, n: [...f.words].reduce((k, w) => k + (said.has(w) ? 1 : 0) + (told.has(w) ? 2 : 0), 0) })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  return hits.filter((x) => x.n >= Math.max(2, hits[0].n * 0.6)).slice(0, 3).map((x) => x.id).concat(hits[0] && hits[0].n < 2 ? [hits[0].id] : []);
}

export type Findable = { title: string; people: string[]; things: string[]; text: string };
/** What someone typed, as the words worth looking for. */
export const asked = (q: string) => { const all = wordsOf(q), said = all.filter((w) => !PLAIN.has(w)); return [...new Set(said.length ? said : all)]; };

/** How well a piece answers: `share` is the part of what was asked that it has, and `n` orders the ones that tie. */
export function score(item: Findable, ask: string[]): { share: number; n: number } {
  const title = wordsOf(item.title), people = item.people.flatMap(wordsOf), things = item.things.flatMap(wordsOf), text = wordsOf(item.text);
  const has = (list: string[], w: string, whole: boolean) => { const r = root(w); return list.some((x) => x === w || root(x) === r || (!whole && w.length > 1 && x.startsWith(w))); };
  let got = 0, n = 0;
  ask.forEach((w, i) => {
    const typing = i === ask.length - 1; // the last word may be half typed
    const at = (v: string, whole: boolean) => (has(title, v, whole) ? 5 : has(things, v, whole) || has(people, v, whole) ? 4 : has(text, v, whole) ? 1 : 0);
    const direct = at(w, !typing), like = direct ? 0 : Math.max(0, ...(SAME[w] ?? []).map((v) => at(v, true)));
    if (direct || like) { got += 1; n += direct || like / 2; }
  });
  return { share: ask.length ? got / ask.length : 1, n };
}

/** Everything with every word. When there's none, the closest work instead, and `close` says so. */
export function find<T>(items: T[], read: (x: T) => Findable, q: string): { found: T[]; close: boolean } {
  const ask = asked(q);
  if (!ask.length) return { found: items, close: false };
  const rated = items.map((x) => ({ x, ...score(read(x), ask) })).filter((r) => r.share > 0).sort((a, b) => b.share - a.share || b.n - a.n);
  const all = rated.filter((r) => r.share === 1);
  if (all.length) return { found: all.map((r) => r.x), close: false };
  const best = rated[0]?.share ?? 0;
  return { found: rated.filter((r) => r.share === best).slice(0, 6).map((r) => r.x), close: rated.length > 0 };
}
