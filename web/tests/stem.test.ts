import assert from "node:assert/strict";
import { test } from "node:test";
import { OPEN_PROJECTS, type OpenProject } from "@/lib/open-projects";
import { nearOf } from "@/lib/near";
import { asked, find, STEM, stemOf } from "@/lib/stem";

const read = (p: OpenProject) => ({ title: `${p.title} ${p.name}`, people: [p.maker], things: [...p.tools, p.field], text: [p.what, p.line, ...p.story.map((s) => s.text)].join(" ") });
const slugs = (q: string) => find(OPEN_PROJECTS, read, q).found.map((p) => p.slug);

test("every field has real work in it", () => {
  for (const f of STEM) assert.ok(OPEN_PROJECTS.some((p) => p.areas.includes(f.id)), f.id);
  for (const p of OPEN_PROJECTS) assert.ok(p.areas.length, p.slug);
});

test("search takes a plain sentence, a tool, a maker, or half a word", () => {
  assert.ok(slugs("low-cost water sensor").includes("mayfly-logger"), slugs("low-cost water sensor").join());
  assert.ok(slugs("show me something with a solar charger").includes("solar-charge-controller"));
  assert.ok(slugs("Onshape").includes("open-source-rover"));
  assert.ok(slugs("jpl").includes("open-source-rover"));
  assert.ok(slugs("rov").includes("open-source-rover"));
  assert.equal(find(OPEN_PROJECTS, read, "  ").found.length, OPEN_PROJECTS.length);
});

test("when nothing has every word, it gives the closest and says so", () => {
  const near = find(OPEN_PROJECTS, read, "rover xylophone");
  assert.equal(near.close, true); assert.ok(near.found.length > 0 && near.found.length <= 6);
  const none = find(OPEN_PROJECTS, read, "zzqqxx");
  assert.equal(none.close, false); assert.equal(none.found.length, 0);
});

test("a project's field comes from its own words", () => {
  assert.equal(stemOf("A PCB with an STM32 that logs voltage from a sensor", "KiCad")[0], "electronics");
  assert.equal(stemOf("Balsa bridge that held 40 kg, loaded beam by beam", "")[0], "civil");
  assert.ok(stemOf("I grew oyster mushrooms on used coffee grounds").includes("biology"));
  assert.deepEqual(stemOf("Hello there"), []);
  assert.deepEqual(asked("a robot that works"), ["robot"]);
});

test("near: where the member typed, word by word, and remote counts; nothing without a place", async () => {
  assert.equal(nearOf("Boston, MA", "Boston"), true);
  assert.equal(nearOf("Remote - US", "Austin, TX"), true);
  assert.equal(nearOf("Long Beach, CA", "Austin, TX"), false);
  assert.equal(nearOf("Austin, Texas", ""), false);
});

test("trending comes from real postings near the goal, counted, and says nothing on too few", async () => {
  const { trendingFor } = await import("@/lib/outside");
  const posts = Array.from({ length: 10 }, (_, i) => ({ id: String(i), board: "rocketlab", title: i % 2 ? "Propulsion Engineer, CAD and Python" : "Avionics Engineer, embedded C", place: "", url: "https://x", updated: "2026-12-01" }));
  const t = trendingFor(posts, { kind: "job", target: "propulsion" }, { field: "" });
  assert.ok(t.length > 0 && t.every((x: { n: number }) => x.n >= 2), JSON.stringify(t));
  assert.deepEqual(trendingFor(posts.slice(0, 3), { kind: "job", target: "propulsion" }, { field: "" }), []);
});
