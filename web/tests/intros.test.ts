import assert from "node:assert/strict";
import { test } from "node:test";
import { inOrder, introSays, moveFor, type Intro } from "@/lib/intros";

const now = Date.parse("2027-01-05T12:00:00Z"), day = 86_400_000, at = (d: number) => new Date(now + d * day).toISOString();
const intro = (x: Partial<Intro>): Intro => ({ id: "a", side: "person", state: "asked", via: "company", note: "", title: "Test stand", working_on: "", needs: [], company: "Acme", uid: "u", person: "Ben Cho", results: [], conversation_id: null, times: null, my_times: null, meets_at: null, i_say: null, they_say: null, created_at: at(-1), answered_at: null, ...x });
test("each side is offered only its own next step", () => {
  assert.equal(moveFor(intro({}), now), "answer"); assert.equal(moveFor(intro({ side: "company" }), now), "wait_answer");
  assert.equal(moveFor(intro({ state: "offered" }), now), "wait_answer"); assert.equal(moveFor(intro({ state: "offered", side: "company" }), now), "answer");
  assert.equal(moveFor(intro({ state: "yes" }), now), "offer_times");
  assert.equal(moveFor(intro({ state: "yes", times: [at(1)], my_times: true }), now), "wait_times"); assert.equal(moveFor(intro({ state: "yes", times: [at(1)], my_times: false }), now), "pick_time");
  assert.equal(moveFor(intro({ state: "yes", times: [at(-1)], my_times: false }), now), "offer_times", "times that passed are asked for again");
  assert.equal(moveFor(intro({ state: "yes", meets_at: at(1) }), now), "get_ready"); assert.equal(moveFor(intro({ state: "yes", meets_at: at(-1) }), now), "say");
  assert.equal(moveFor(intro({ state: "no" }), now), "done");
});
test("nobody is told the other side said no or why", () => assert.equal(introSays(intro({ state: "no" }), "done"), "This one ended with a not now."));
test("what's waiting on you comes first", () => assert.deepEqual(inOrder([intro({ id: "w", state: "offered" }), intro({ id: "a" }), intro({ id: "s", state: "yes", meets_at: at(-1) })], now).map((x) => x.i.id), ["a", "s", "w"]));
