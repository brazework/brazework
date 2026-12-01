// Signing quickly without an empty signature (lib/signer-ease.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { KNOWS_STARTERS, OWN_WORDS_MIN, SAW_STARTERS, ownWords, recallSigner, rememberSigner, startWith } from "@/lib/signer-ease";

test("a starter alone can never be sent as a signature", () => {
  // answer_vouch needs 20+ characters of what they saw; every starter is shorter, with its space.
  for (const p of SAW_STARTERS) assert.ok(startWith("", p).length < 20, p);
  // And the form wants the signer's own words after it.
  for (const p of SAW_STARTERS) assert.equal(ownWords(startWith("", p)), 0, p);
  assert.ok(ownWords("I watched them run the thrust stand calibration") >= OWN_WORDS_MIN);
  assert.ok(ownWords("I saw them do it") < OWN_WORDS_MIN);
  assert.equal(ownWords("Ran the test with me in the lab"), "Ran the test with me in the lab".length);
});

test("a starter goes in front of what's typed, and replaces another starter", () => {
  assert.equal(startWith("", "I watched them"), "I watched them ");
  assert.equal(startWith("run the thrust test", "I watched them"), "I watched them run the thrust test");
  assert.equal(startWith("I reviewed their pull requests", "I watched them"), "I watched them pull requests");
  assert.equal(startWith("We built it with the team", "I saw them"), "I saw them the team");
  assert.equal(startWith("I'm their manager", KNOWS_STARTERS[2]), "I'm their tech lead ");
});

test("remembering works without a browser (no localStorage) and never throws", () => {
  assert.doesNotThrow(() => rememberSigner("prof@stateu.edu", "Dr. Ruiz", "Professor"));
  assert.equal(recallSigner("prof@stateu.edu"), null);
});

test("remembered per address, trimmed, and only what was saved", () => {
  const store = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  try {
    rememberSigner("Prof@StateU.edu", "  Dr. Ruiz ", " Assistant Professor ");
    assert.deepEqual(recallSigner("prof@stateu.edu"), { name: "Dr. Ruiz", title: "Assistant Professor" });
    assert.equal(recallSigner("someone.else@stateu.edu"), null);
    rememberSigner("x@y.edu", "   ", "Role");
    assert.equal(recallSigner("x@y.edu"), null);
  } finally { delete (globalThis as { localStorage?: unknown }).localStorage; }
});
