import assert from "node:assert/strict";
import test from "node:test";
import type { Proposal } from "@/lib/copilot-agent";
import { canRedo, chatOverview, chatTitle, findChats, forHandoff, giveChat, takeChat, type TorchMsg } from "@/lib/torch-chat";

const card = (id: string) => ({ id, kind: "milestone", title: "Cable guard", summary: "Held for 500 cycles" }) as unknown as Proposal;
const chat = (...ids: string[]): TorchMsg[] => [{ role: "user", content: "It held for 500 cycles" }, { role: "assistant", content: "Here it is.", proposals: ids.map(card), segments: [{ type: "text", text: "Here it is." }, ...ids.map((id) => ({ type: "card" as const, proposal: card(id) }))] as TorchMsg["segments"] }];
const yes = { kind: "milestone", state: "confirmed", label: "Cable guard" } as const;

test("a confirmed card moves to Torch's page as a record, never as a live card", () => {
  const [, a] = forHandoff(chat("a", "b"), { a: yes });
  assert.deepEqual(a.proposals?.map((p) => p.id), ["b"]);
  assert.equal(a.segments?.filter((s) => s.type !== "text").length, 1);
  assert.equal(a.outcomes?.length, 1);
  assert.equal(a.outcomes?.[0].state, "confirmed");
  assert.equal(a.cards?.length, 1);
});

test("an unanswered card moves live, untouched", () => {
  const msgs = chat("a");
  assert.deepEqual(forHandoff(msgs, {}), msgs);
});

test("a conversation is handed over once", () => {
  giveChat({ msgs: chat("a"), done: {}, chatId: null });
  assert.equal(takeChat()?.msgs.length, 2);
  assert.equal(takeChat(), null);
});

test("the last question can be asked again until something it led to is confirmed", () => {
  assert.equal(canRedo(chat("a"), {}), true);
  assert.equal(canRedo(chat("a"), { a: yes }), false);
  assert.equal(canRedo([], {}), false);
  assert.equal(canRedo([{ role: "user", content: "", follow: true }, { role: "assistant", content: "Next." }], {}), false);
  assert.equal(canRedo([{ role: "user", content: "Log it" }, { role: "assistant", content: "Done.", outcomes: [yes] }], {}), false);
});

test("finding a chat matches every word, in any order and any case", () => {
  const list = ["Gripper cable guard", "Rover wheel"].map((title, i) => ({ id: String(i), title, updated_at: "2026-12-29" }));
  assert.deepEqual(findChats(list, "guard GRIPPER").map((c) => c.id), ["0"]);
  assert.equal(findChats(list, "  ").length, 2);
  assert.equal(findChats(list, "drone").length, 0);
});

test("a chat is named by its first question, cut at a word", () => {
  assert.equal(chatTitle("  Log   my test "), "Log my test");
  assert.equal(chatTitle(""), "New chat");
  assert.equal(chatTitle("Finished the gripper cable guard test. It held for 500 cycles. My professor saw it."), "Finished the gripper cable guard test. It held for 500…");
  assert.equal(chatTitle("a".repeat(80)).length, 61);
});

test("the overview lists each card and each page Torch opened, once", () => {
  const read = { host: "hackaday.io", title: "Arm", url: "https://hackaday.io/1" } as never;
  const o = chatOverview([...chat("a"), { role: "assistant", content: "", reads: [read, read] }], { a: yes });
  assert.equal(o.cards.length, 1);
  assert.equal(o.cards[0].state, "confirmed");
  assert.equal(o.opened.length, 1);
});
