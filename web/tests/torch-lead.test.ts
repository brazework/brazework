import assert from "node:assert/strict";
import { test } from "node:test";
import { deskMove, fieldFor, nextMove, type LeadFacts } from "@/lib/torch/lead";
import type { DeskRow } from "@/lib/torch/desk";
import { FIELDS } from "@/lib/torch/rules";

const p = { id: "p1", title: "A line-following robot" };
const base: LeadFacts = { talk: null, interviews: true, torch: true, goals: true, mine: [], projects: [], later: {}, session: { step: "build" }, field: "Engineering", signed: 0, waiting: 0, sent: 0, goal: "", opening: null, plan: null, planDone: false, question: null };
const f = (o: Partial<LeadFacts>): LeadFacts => ({ ...base, ...o });
const milestone = { step: "milestone" as const, project: p };
const card = { id: "i1", title: p.title, done: true };

test("the way goes show, explain, sign, aim, plan, and then asks for more", () => {
  assert.equal(nextMove(base).step, "show");
  assert.equal(nextMove(f({ projects: [p], session: milestone })).step, "explain");
  assert.equal(nextMove(f({ projects: [p], session: milestone, mine: [card] })).step, "sign");
  assert.equal(nextMove(f({ projects: [p], session: null, mine: [card], waiting: 1 })).step, "aim");
  assert.equal(nextMove(f({ projects: [p], session: null, mine: [card], waiting: 1, goal: "a job" })).step, "more");
  assert.equal(nextMove(f({ projects: [p], session: null, mine: [card], signed: 1, goal: "a job" })).step, "plan");
  assert.equal(nextMove(f({ projects: [p], session: null, mine: [card], signed: 1, goal: "a job", plan: { title: "Run it", how: "" } })).step, "week");
});

test("a person who wants to talk comes before everything, then what was left half done", () => {
  const talk = { title: "Volt wants to talk", body: "", href: "/messages", go: "Open" };
  const half = { id: "i2", title: "x", done: false };
  assert.equal(nextMove(f({ talk, mine: [half] })).step, "talk");
  assert.deepEqual(nextMove(f({ mine: [half], projects: [p] })), { step: "resume", id: "i2", title: "x" });
});

test("'later' moves on to the next part for that work only", () => {
  assert.equal(nextMove(f({ projects: [p], session: milestone, later: { explain: "p1" } })).step, "sign");
  assert.equal(nextMove(f({ projects: [p], session: milestone, later: { explain: "p1", sign: "p1" } })).step, "aim");
  assert.equal(nextMove(f({ projects: [{ id: "p2", title: "New" }, p], session: null, later: { explain: "p1" } })).step, "explain");
});

test("without interviews or goals in the database those parts aren't offered or drawn", () => {
  const x = f({ projects: [p], session: null, interviews: false, goals: false });
  assert.equal(nextMove(x).step, "more");
});

test("the field follows the words, and every field is one Torch takes", () => {
  assert.equal(fieldFor("A line-following robot", "Mathematics"), "robotics");
  assert.equal(fieldFor("A quilt", null), "");
  const ids = new Set(FIELDS.map((x) => x.id));
  for (const s of ["drone", "rocket", "rover", "gripper", "bridge", "baja", "pcb", "dataset", "api", "bracket"]) assert.ok(ids.has(fieldFor(s, null) as never), s);
});

test("a company marks a call it has had, then reads a brief, then waits, then invites", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  const row = (o: Partial<DeskRow>): DeskRow => ({ id: "a", email: "a@x.co", role_id: "r", role_title: "Engineer", status: "sent", result: null, title: "", answers: [], has_brief: false, marked: 0, meets_at: null, created_at: "2026-12-29T00:00:00Z", reported_at: null, ...o });
  const ready = row({ id: "b", status: "reported", has_brief: true, reported_at: "2026-12-30T00:00:00Z" });
  const had = { ...ready, id: "c", meets_at: "2026-12-30T09:00:00Z" };
  assert.equal(deskMove([], now).step, "invite");
  assert.deepEqual(deskMove([row({}), row({ id: "z", status: "expired" })], now), { step: "wait", n: 1 });
  assert.equal(deskMove([row({}), ready], now).step, "read");
  assert.equal(deskMove([row({}), ready, had], now).step, "mark");
  assert.equal(deskMove([row({ status: "withdrawn" })], now).step, "invite");
});
