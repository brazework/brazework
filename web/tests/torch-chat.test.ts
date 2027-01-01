import assert from "node:assert/strict";
import test from "node:test";
import type { Proposal } from "@/lib/copilot-agent";
import { canRedo, chatTitle, findChats, type TorchMsg } from "@/lib/torch-chat";

const card = (id: string) => ({ id, kind: "milestone", title: "Cable guard", summary: "Held for 500 cycles" }) as unknown as Proposal;
const chat = (...ids: string[]): TorchMsg[] => [{ role: "user", content: "It held for 500 cycles" }, { role: "assistant", content: "Here it is.", proposals: ids.map(card), segments: [{ type: "text", text: "Here it is." }, ...ids.map((id) => ({ type: "card" as const, proposal: card(id) }))] as TorchMsg["segments"] }];
const yes = { kind: "milestone", state: "confirmed", label: "Cable guard" } as const;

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

test("a draft still waiting is kept whole, an answered one only as what happened, and a redraft takes the old one's place", async () => {
  const { savedCardsOf, fromSaved, replacedCards } = await import("@/lib/torch-chat");
  const card = (id: string, title: string) => ({ id, kind: "signature", project_id: "p", project_title: "Mushrooms", title, evidence: "", detail: "" }) as unknown as import("@/lib/copilot-agent").Proposal;
  const a = card("a", "Two of six molded"), b = card("b", "Two of six molded: raw jars only"), c = card("c", "Another result");
  assert.deepEqual([...replacedCards([[a, c], [b]], {})], ["a"]);
  const yes = { a: { kind: "signature" as const, label: "Two of six molded", state: "confirmed" as const } };
  assert.equal(replacedCards([[a], [b]], yes).size, 0, "a confirmed card stays as what happened");
  const saved = savedCardsOf([a, c], yes);
  assert.deepEqual(saved.open?.map((p) => p.id), ["c"]);
  assert.equal(saved.outcomes?.[0].state, "confirmed");
  assert.deepEqual(fromSaved({ role: "assistant", content: "x", ...saved }).proposals?.map((p) => p.id), ["c"]);
});
