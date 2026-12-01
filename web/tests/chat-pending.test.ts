import { test } from "node:test";
import assert from "node:assert/strict";
import { copiesOf, stillSending } from "@/lib/chat-pending";

const me = "me";
const from = (sender_id: string, body: string) => ({ sender_id, body });

test("a sent message stays 'Sending…' until its own copy arrives, even if you've said the same before", () => {
  const msgs = [from(me, "ok"), from("them", "see you")];
  const base = copiesOf("ok", msgs, [], me);
  assert.equal(base, 1);
  const pending = [{ body: "ok", base }];
  assert.equal(stillSending(pending, msgs, me).length, 1, "the old 'ok' doesn't count as this one");
  assert.equal(stillSending(pending, [...msgs, from(me, "ok")], me).length, 0, "the new copy arrives");
});

test("two identical messages sent quickly each wait for their own copy", () => {
  const first = { body: "ok", base: copiesOf("ok", [], [], me) };
  const second = { body: "ok", base: copiesOf("ok", [], [first], me) };
  assert.deepEqual([first.base, second.base], [0, 1]);
  assert.deepEqual(stillSending([first, second], [from(me, "ok")], me), [second], "one copy in: the second still sending");
  assert.deepEqual(stillSending([first, second], [from(me, "ok"), from(me, "ok")], me), []);
});

test("someone else saying the same thing doesn't count as your copy", () => {
  const pending = [{ body: "hi", base: 0 }];
  assert.equal(stillSending(pending, [from("them", "hi")], me).length, 1);
});
