import assert from "node:assert/strict";
import { test } from "node:test";
import { guideFor, guideLine } from "@/lib/torch/guide";
import { matchesFor, type Person } from "@/lib/matching";

const who = (uid: string, title: string): Person => ({ uid, first_name: "", last_name: "", headline: "", field: "", account_type: "", avatar_path: "", open_to: null, ask: null, results: [{ id: `r-${uid}`, title, detail: "", project: "", project_id: "", by: "Lead", at: "", on: "" }] });
const need = { needs: ["moved services", "cut deploys", "rolled back release"], reading: [] };
const people = [who("a", "Cut deploys from 40 minutes to 6"), who("b", "Moved 30 services onto one pipeline")];

test("Torch starts in one place, the same one everywhere, and says what nobody has shown", () => {
  const list = matchesFor(need, people), g = guideFor(need, list);
  assert.equal(list[0].person.uid, "b", "an even match goes to whoever shows what was asked for first");
  assert.match(g[0].say, /^Start here\./); assert.doesNotMatch(g[1].say, /Start here/);
  assert.equal(g[2].title, undefined); assert.match(g[2].say, /Nobody’s signed work shows this yet/);
  const line = guideLine(need, list);
  assert.match(line, /start with “Moved 30 services/); assert.match(line, /Nobody’s signed work shows “rolled back release” yet/);
});
test("a long list of things nobody has shown is counted, not read out", () => {
  const long = { needs: ["cut deploys", "build caching", "parallel tests", "rolled back release"], reading: [] };
  const line = guideLine(long, matchesFor(long, [people[0]]));
  assert.match(line, /^3 of the 4 things you asked for/); assert.doesNotMatch(line, /build caching/);
});
test("guidance never carries a score or a question", () => {
  const list = matchesFor(need, people);
  for (const s of [guideLine(need, list), ...guideFor(need, list).map((x) => x.say)]) assert.doesNotMatch(s, /\?|%|score|rank|best|top/i);
  assert.equal(guideLine(need, []), "");
});
