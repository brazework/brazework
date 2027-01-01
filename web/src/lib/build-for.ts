import { areaOf, type Have, type Outside } from "@/lib/outside";

// An opening, as the start of a build (2027-01-01: a place to build and find opportunities). What they look for becomes the
// plan, in their words; what nobody has signed for you yet comes first. Pure (tests/build-for.test.ts). Nothing here says
// what to build: that's theirs to choose.
export type Start = { title: string; said: string; next: string; plan: string[] };
const MAX = 120;
/** An area, as something you can show. */
const AS: Record<string, string> = { design: "your design work", make: "something you made", test: "how you test", electronics: "your electronics", software: "your software", science: "your lab work" };
export function startFor(o: Pick<Outside, "title" | "company" | "asks" | "sides" | "closes">, have: Have): Start {
  const label = (a: string | undefined) => (a ? AS[a] : undefined);
  const want = o.asks.length ? o.asks : (o.sides ?? []).flatMap((s) => label(s) ?? []);
  const shown = (w: string) => (o.asks.length ? !!have.signed[w] : Object.keys(have.signed).some((k) => label(areaOf(k)) === w));
  const plan = [...want].sort((a, b) => Number(shown(a)) - Number(shown(b))).slice(0, 3);
  // The company is part of the name: two companies hiring for the same title are two builds, and the name is how one is found again.
  const at = ` at ${o.company}`.slice(0, 60), room = MAX - "For ".length - at.length;
  const role = o.title.length <= room ? o.title : `${o.title.slice(0, room - 3).replace(/\s+\S*$/, "")}...`;
  return {
    title: `For ${role}${at}`,
    said: `Building toward ${o.title} at ${o.company}.`,
    next: plan[0] ? `Pick one thing you can build that shows ${plan[0]}` : "Pick one thing you can build for this",
    plan: [...plan.map((w) => `Show ${w}`), "Ask someone who saw it work to sign"],
  };
}
