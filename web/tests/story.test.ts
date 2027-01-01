import assert from "node:assert/strict";
import { test } from "node:test";
import { byMonth, nextOne, soFar, type Moment } from "../src/lib/story";

const m = (o: Partial<Moment>): Moment => ({ id: "1", kind: "signed", title: "Held 40 drops", by: "Dana", at: "2026-12-20", project: "p", on: "Bracket", hidden: false, ...o });
test("says what happened in words, never a rate, a rank or a streak", () => {
  const s = soFar([m({}), m({ id: "2", by: "Lee" }), m({ id: "3", kind: "waiting" })], "Ben"), t = `${s.lead} ${s.rest}`;
  assert.equal(s.lead, "Ben, two results of yours are signed."); assert.match(s.rest, /Dana and Lee saw it happen/); assert.match(s.rest, /One more is waiting/);
  assert.doesNotMatch(t, /%|streak|in a row|rank|score/i);
  assert.equal(soFar([m({})], "Ben").rest, "Dana saw it happen and put a name to it.");
  assert.match(soFar([], "Ben").rest, /Show one thing/);
});
test("one next step, the most useful first", () => {
  assert.match(nextOne([m({}), m({ id: "2", kind: "waiting", by: "Lee" }), m({ id: "3", kind: "draft", title: "New one" })]).title, /Get “New one” signed/);
  assert.match(nextOne([m({ kind: "started", title: "Rover" }), m({ kind: "waiting" })]).title, /Rover/);
  assert.match(nextOne([m({ kind: "waiting", by: "Lee" })]).title, /Lee hasn't answered/);
  assert.equal(nextOne([]).go, "Log work"); assert.equal(nextOne([m({})]).href, undefined);
});
test("months, newest first, with the year only when it isn't this one", () => {
  const g = byMonth([m({}), m({ id: "2", kind: "draft" }), m({ id: "3", at: "2025-11-02" })], Date.parse("2026-12-31T12:00:00Z"));
  assert.deepEqual(g.map((x) => [x.label, x.says]), [["December", "1 signed, 1 more logged"], ["November 2025", "1 signed"]]);
});
