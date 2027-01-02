// Torch's tool loop (lib/copilot-agent.ts runAgent) at its limits. An answer that ran out of tokens
// used to end without a word, and a project card's write-up alone can be longer than the old limit,
// so a card could be cut off and never appear. Now the limit is higher and a cut-off answer says so.
// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { ASK_TOKENS, taskPrompt } from "@/lib/copilot";
import { MAX_ROUNDS, OUT_OF_ROOM, OUT_OF_ROUNDS, REFUSED, runAgent } from "@/lib/copilot-agent";
import { TOOLS } from "@/lib/copilot-tools";

type Final = { stop_reason: string; content: unknown[] };
// A stand-in for the API: each round streams `text` (if any) and ends with the next scripted message.
function mock(script: (round: number) => Final & { text?: string }) {
  const sent: Record<string, unknown>[] = [];
  const client = {
    messages: {
      stream: (params: Record<string, unknown>) => {
        sent.push(params);
        const { text, ...final } = script(sent.length);
        return {
          async *[Symbol.asyncIterator]() { if (text) yield { type: "content_block_delta", delta: { type: "text_delta", text } }; },
          finalMessage: async () => final,
        };
      },
    },
  };
  return { client: client as never, sent };
}
const lookup = (n: number): Final => ({ stop_reason: "tool_use", content: [{ type: "tool_use", id: `t${n}`, name: "my_profile", input: {} }] });

async function run(script: Parameters<typeof mock>[0]) {
  const { client, sent } = mock(script);
  let text = "";
  const tools: string[] = [];
  let ran = 0;
  await runAgent({ client, model: "m", system: "s", messages: [{ role: "user", content: "hi" }], tools: [], exec: async () => { ran++; return { ok: true }; }, emit: (e) => { if (e.type === "text") text += e.text; else tools.push(e.name); } });
  return { text, tools, ran, rounds: sent.length };
}

test("an answer cut off for length says so, and runs no half-written tool", async () => {
  const r = await run(() => ({ text: "I've drafted the project.", stop_reason: "max_tokens", content: [{ type: "text", text: "I've drafted the project." }, { type: "tool_use", id: "t1", name: "propose_project", input: {} }] }));
  assert.equal(r.text, `I've drafted the project.\n\n${OUT_OF_ROOM}`);
  assert.equal(r.ran, 0, "the cut-off card is never run");
  assert.equal(r.rounds, 1);
});

test("an answer that finishes normally gets no notice", async () => {
  const r = await run(() => ({ text: "Done.", stop_reason: "end_turn", content: [] }));
  assert.equal(r.text, "Done.");
});

test(`an answer may use ${MAX_ROUNDS} rounds of tools, and no more`, async () => {
  const fits = await run((n) => (n < MAX_ROUNDS ? lookup(n) : { text: "Here it is.", stop_reason: "end_turn", content: [] }));
  assert.equal(fits.rounds, MAX_ROUNDS);
  assert.equal(fits.ran, MAX_ROUNDS - 1);
  assert.ok(fits.text.endsWith("Here it is."));
  assert.ok(!fits.text.includes(OUT_OF_ROUNDS));

  const over = await run((n) => lookup(n));
  assert.equal(over.rounds, MAX_ROUNDS, "it stops asking");
  assert.ok(over.text.endsWith(OUT_OF_ROUNDS));
  assert.equal(MAX_ROUNDS, 8);
});

test("an ask has room for the longest card Torch can prepare", () => {
  assert.equal(taskPrompt({ task: "ask", input: "hi" }).maxTokens, ASK_TOKENS);
  // The longest field any card may carry, as its tool describes it ("details (the write-up) <= 5000").
  const limits = TOOLS.filter((t) => t.name.startsWith("propose_")).flatMap((t) => [...JSON.stringify(t).matchAll(/(?:<=|at most) ?(\d[\d,]*) ?(?:chars|characters)?/g)].map((m) => Number(m[1].replace(/,/g, ""))));
  const longest = Math.max(...limits);
  assert.ok(longest >= 3000, "the tools still say how long their fields may be");
  // About 4 characters a token, and room left for the words around the card.
  assert.ok(ASK_TOKENS >= longest / 4 + 500, `${ASK_TOKENS} tokens can't hold a ${longest}-character field`);
});

test("the notices are Torch's, in brackets like its other system lines", () => {
  for (const s of [OUT_OF_ROOM, OUT_OF_ROUNDS, REFUSED]) assert.match(s, /^\[Torch .*\]$/);
});

test("offering answers ends the message: no lookup line, no closing round", async () => {
  const { client, sent } = mock((n) => (n === 1
    ? { text: "Which club saw it?", stop_reason: "tool_use", content: [{ type: "text", text: "Which club saw it?" }, { type: "tool_use", id: "c1", name: "offer_choices", input: { options: ["Rocketry Club", "A person"] } }] }
    : { text: "This round should never happen.", stop_reason: "end_turn", content: [] }));
  let text = "";
  const tools: string[] = [];
  await runAgent({ client, model: "m", system: "s", messages: [{ role: "user", content: "hi" }], tools: [], exec: async () => ({ shown_to_member: true }), emit: (e) => { if (e.type === "text") text += e.text; else tools.push(e.name); } });
  assert.equal(sent.length, 1);
  assert.equal(text, "Which club saw it?");
  assert.deepEqual(tools, [], "it isn't shown as a lookup");
});

test("a refused offer goes back to Torch, which carries on in words", async () => {
  const { client, sent } = mock((n) => (n === 1
    ? { stop_reason: "tool_use", content: [{ type: "tool_use", id: "c1", name: "offer_choices", input: { options: ["Only one"] } }] }
    : { text: "Which club saw it?", stop_reason: "end_turn", content: [] }));
  let text = "";
  await runAgent({ client, model: "m", system: "s", messages: [{ role: "user", content: "hi" }], tools: [], exec: async () => ({ error: "Offer 2 to 4" }), emit: (e) => { if (e.type === "text") text += e.text; } });
  assert.equal(sent.length, 2);
  assert.ok(text.endsWith("Which club saw it?"));
});

// BRA-66: the follow-ups are a tool (suggest_next) that ends the message like offer_choices does.
test("suggesting next steps ends the message, and a lookup in the same round still gets its answer", async () => {
  const alone = mock((n) => (n === 1
    ? { text: "Logged.", stop_reason: "tool_use", content: [{ type: "text", text: "Logged." }, { type: "tool_use", id: "n1", name: "suggest_next", input: { options: ["Ask my advisor to sign it"] } }] }
    : { text: "never", stop_reason: "end_turn", content: [] }));
  let text = "";
  const tools: string[] = [];
  await runAgent({ client: alone.client, model: "m", system: "s", messages: [{ role: "user", content: "hi" }], tools: [], exec: async () => ({ shown_to_member: true }), emit: (e) => { if (e.type === "text") text += e.text; else tools.push(e.name); } });
  assert.equal(alone.sent.length, 1);
  assert.equal(text, "Logged.");
  assert.deepEqual(tools, []);

  const mixed = mock((n) => (n === 1
    ? { stop_reason: "tool_use", content: [{ type: "tool_use", id: "l1", name: "my_profile", input: {} }, { type: "tool_use", id: "n1", name: "suggest_next", input: { options: ["x y"] } }] }
    : { text: "Here's what I found.", stop_reason: "end_turn", content: [] }));
  await runAgent({ client: mixed.client, model: "m", system: "s", messages: [{ role: "user", content: "hi" }], tools: [], exec: async () => ({ ok: true }), emit: () => {} });
  assert.equal(mixed.sent.length, 2, "the lookup's result goes back for an answer");
});

test("a declined request says so in Torch's words instead of ending silently", async () => {
  const r = await run(() => ({ stop_reason: "refusal", content: [] }));
  assert.equal(r.text, REFUSED);
});

test("effort goes with each round; no effort sends none (BRA-66)", async () => {
  const { client, sent } = mock(() => ({ text: "Done.", stop_reason: "end_turn", content: [] }));
  await runAgent({ client, model: "m", system: "s", messages: [{ role: "user", content: "hi" }], tools: [], exec: async () => ({}), emit: () => {}, effort: "medium" });
  assert.deepEqual(sent[0].output_config, { effort: "medium" });
  const plain = mock(() => ({ text: "Done.", stop_reason: "end_turn", content: [] }));
  await runAgent({ client: plain.client, model: "m", system: "s", messages: [{ role: "user", content: "hi" }], tools: [], exec: async () => ({}), emit: () => {} });
  assert.equal(plain.sent[0].output_config, undefined);
});

test("the refusal fallback goes through the beta endpoint with its header, only when asked", async () => {
  const sent: Record<string, unknown>[] = [];
  const stream = (params: Record<string, unknown>) => { sent.push(params); return { async *[Symbol.asyncIterator]() {}, finalMessage: async () => ({ stop_reason: "end_turn", content: [] }) }; };
  const client = { messages: { stream: () => { throw new Error("the plain endpoint was used"); } }, beta: { messages: { stream } } } as never;
  await runAgent({ client, model: "m", system: "s", messages: [{ role: "user", content: "hi" }], tools: [], exec: async () => ({}), emit: () => {}, fallbacks: true });
  assert.deepEqual(sent[0].betas, ["server-side-fallback-2026-07-01"]);
  assert.equal(sent[0].fallbacks, "default");
});

// The current models hide words written just before a tool call, so an answer could vanish in front of suggest_next.
test("follow-ups called before any words are held: Torch writes the answer, then they show", async () => {
  const { client, sent } = mock((n) => (n === 1 ? lookup(1)
    : n === 2 ? { stop_reason: "tool_use", content: [{ type: "thinking", thinking: "", signature: "x" }, { type: "tool_use", id: "n1", name: "suggest_next", input: { options: ["Get it verified"] } }] }
    : { text: "Cut cycle time by 2.3 s.", stop_reason: "end_turn", content: [] }));
  const seen: string[] = [];
  await runAgent({ client, model: "m", system: "s", messages: [{ role: "user", content: "hi" }], tools: [], exec: async (name) => { seen.push(name); return { ok: true }; }, emit: (e) => { if (e.type === "text") seen.push(e.text.trim()); } });
  assert.equal(sent.length, 3);
  assert.deepEqual(seen, ["my_profile", "Cut cycle time by 2.3 s.", "suggest_next"]);
});

test("a web search is announced, a paused one carries on, and the pages it quoted are listed once", async () => {
  let round = 0;
  const cite = { type: "content_block_delta", delta: { type: "citations_delta", citation: { type: "web_search_result_location", url: "https://acme.com/cells", title: "Acme | Cells" } } };
  const client = { messages: { stream: () => { round++; const first = round === 1; return {
    async *[Symbol.asyncIterator]() { if (first) yield { type: "content_block_start", content_block: { type: "server_tool_use", name: "web_search" } }; else { yield { type: "content_block_delta", delta: { type: "text_delta", text: "They build cells." } }; yield cite; yield cite; } },
    finalMessage: async () => ({ stop_reason: first ? "pause_turn" : "end_turn", content: [] }) }; } } } as never;
  let text = "";
  const tools: string[] = [];
  await runAgent({ client, model: "m", system: "s", messages: [{ role: "user", content: "hi" }], tools: [], exec: async () => ({}), emit: (e) => { if (e.type === "text") text += e.text; else tools.push(e.name); } });
  assert.equal(round, 2);
  assert.deepEqual(tools, ["web_search"]);
  assert.equal(text.trim(), "They build cells.\n\n**Sources**\n- Acme Cells: https://acme.com/cells");
});
