import { OPEN_PROJECTS, nearest } from "../src/lib/open-projects";
import assert from "node:assert/strict";
import { test } from "node:test";
import { guessField, starterInterests } from "@/lib/front-door";
import type { GoalKind } from "@/lib/goals";
import { choose, fitsYou, picks, skillsIn, whatYouHave, whoYouAre, whyThis, type Outside, type Post } from "@/lib/outside";
import { WAYS, asOpening } from "@/lib/ways";
import { closeness, kindsOfTitle, fieldOfNeed } from "@/lib/work-kinds";

const signed = (title: string) => whatYouHave([{ id: "m1", title, detail: "", signers: [{ name: "Tess" }] }], []);
const job = (title: string, asks: string[] = []): Outside => ({ id: title, board: "b" + title.length, ref: `gh:x:${title}`, title, company: "A company", place: "", url: "https://x.example", updated: "2027-01-01", asks, usOnly: false, closes: null, pay: "" });
const JOBS = [job("Offensive Hardware Security Engineer, Platform Security", ["Python"]), job("Frontend Chip Design Engineer"), job("Site Reliability Engineer, Kubernetes", ["Databases"]), job("Machine Learning Engineer", ["Language models"]), job("Embedded Firmware Engineer", ["Firmware"]), job("Mechanical Design Engineer", ["CAD"]), job("Frontend Engineer", ["Web apps"])];
const ALL = [...WAYS.map(asOpening), ...JOBS];
const first = (work: string, target: string, goal: GoalKind = "job") => { const have = signed(work), mine = whoYouAre({ target }, "", have); return picks(ALL, [], have, goal === "job" ? (o) => !o.way : undefined, 9, { mine, goal }).map((o) => o.title); };

test("each kind of engineer is picked their own kind of work, and nothing else", () => {
  const platform = first("Cut our Postgres failover from 4 minutes to 12 seconds", "platform engineering");
  assert.equal(platform[0], "Site Reliability Engineer, Kubernetes");
  for (const no of ["Talk with a wild animal, in its own signals", "Seed money for a hard technology, for no equity", "Offensive Hardware Security Engineer, Platform Security", "Frontend Chip Design Engineer", "Mechanical Design Engineer"]) assert.ok(!platform.includes(no), no);
  assert.ok(platform.includes("Take a first issue in Kubernetes"));
  assert.equal(first("Fine-tuned an LLM that reads lab forms", "machine learning")[0], "Machine Learning Engineer");
  assert.equal(first("Wrote firmware for a battery sensor", "embedded systems")[0], "Embedded Firmware Engineer");
  const mech = first("Redesigned a bracket in SolidWorks", "mechanical design");
  assert.equal(mech[0], "Mechanical Design Engineer");
  assert.ok(!mech.some((t) => /Kubernetes|Machine Learning|Frontend/.test(t)));
});
test("fault tolerance isn't a machinist's tolerance", () => { assert.ok(!skillsIn("Build fault tolerance into our databases").includes("Tolerancing (GD&T)")); });
test("with nothing to go on, nothing is made up", () => { assert.deepEqual(picks(ALL, [], { signed: {}, logged: {} }), []); });
test("money is for people looking for money", () => {
  const nsf = asOpening(WAYS.find((w) => w.id === "nsf-seed-fund")!), none = { signed: {}, logged: {} };
  assert.equal(fitsYou(nsf, ["electrical"], none, "job"), false);
  assert.equal(fitsYou(nsf, ["electrical"], none, "funding"), true);
});
test("a database result is software work, and the reason says so", () => {
  const have = signed("Cut our Postgres failover from 4 minutes to 12 seconds");
  assert.equal(whyThis(JOBS[2], have).text, "It asks for databases, and your signed result shows it.");
  assert.equal(whyThis(asOpening(WAYS.find((w) => w.id === "kubernetes-first")!), have).text, "It's platform work, and your signed result shows it.");
  assert.match(whyThis(job("Platform Engineer"), { signed: {}, logged: {} }, ["platform"]).text, /where you're headed/);
});
test("the word engineer alone never makes a posting a match", () => {
  const post = (id: string, title: string): Post => ({ id, board: "spacex", title, place: "", url: "https://x.example", updated: "2026-12-01" });
  const got = choose([post("1", "Structural Engineer"), post("2", "Platform Engineer")], { kind: "job", target: "platform engineering" }, { type: "professional", field: "Engineering", have: { signed: {}, logged: {} } });
  assert.equal(got[0].id, "2");
});
test("a role is read by its discipline, and security stands alone", () => {
  assert.deepEqual(kindsOfTitle("Mechanical Engineer, Electronics Packaging"), ["mechanical"]);
  assert.equal(closeness(["platform", "security"], ["platform"]), 0);
  assert.equal(closeness(["software"], ["platform"]), 1);
  assert.equal(closeness(kindsOfTitle("Senior Embedded Linux Platform Engineer"), ["platform"]), 0);
});
test("sign-up knows the field from software work, and starts with interests near it", () => {
  for (const t of ["Cut our Postgres failover from 4 minutes to 12 seconds", "platform engineering", "Cut our deploys from 40 minutes to 6", "Moved 30 services to Kubernetes"]) assert.equal(guessField(t), "Computer Science", t);
  assert.equal(guessField("embedded systems"), "Engineering");
  assert.equal(starterInterests("Computer Science", "platform engineering")[0], "Distributed Systems");
  assert.equal(starterInterests("Engineering", "Wrote firmware for a battery sensor")[0], "Embedded Systems");
  assert.equal(starterInterests("Computer Science", "anything").length, 3);
});

test("a company's need starts the Field box, and a need with no kind leaves it empty", () => {
  assert.equal(fieldOfNeed("We're moving forty services to Kubernetes and can't afford an outage."), "software");
  assert.equal(fieldOfNeed("Our deploys take most of an hour. We need a faster deploy pipeline."), "software");
  assert.equal(fieldOfNeed("Our firmware drops packets on the sensor board."), "electrical");
  assert.equal(fieldOfNeed("Train a language model on our support tickets."), "data");
  assert.equal(fieldOfNeed("Someone careful and kind."), "");
});

test("Home starts with open projects mainly in the person's field, and drops none", () => {
  const first = (about: string) => nearest(OPEN_PROJECTS, about)[0];
  assert.equal(first("Computer Science. Distributed Systems. Software Engineering").areas[0], "software");
  assert.equal(first("Biology & Life Sciences. Synthetic Biology").areas[0], "biology");
  assert.equal(nearest(OPEN_PROJECTS, "Software Engineering").length, OPEN_PROJECTS.length);
  assert.deepEqual(nearest(OPEN_PROJECTS, ""), OPEN_PROJECTS);
});
