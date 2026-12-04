// Torch's text (lib/copilot-text.ts): the follow-up line made by code (suggest_next), and the light
// formatting the reply renders (BRA-66). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanNext, inlines, nextLine, richBlocks, splitNext } from "@/lib/copilot-text";

test("suggest_next's options are cleaned for the line and the buttons", () => {
  assert.deepEqual(cleanNext(["Ask my advisor | to sign <it>", "  ", "x", "ask my advisor | to sign <it>", "A".repeat(81), "Write a post", "Log the next one", "A fourth"]), ["Ask my advisor to sign it", "Write a post", "Log the next one"]);
  assert.deepEqual(cleanNext("not a list"), []);
  assert.deepEqual(cleanNext([1, null, "ok go"]), ["ok go"]);
});

test("the line code writes is the one the page already reads", () => {
  const raw = `Logged it.${nextLine(["Ask my advisor to sign it", "Write a post"])}`;
  assert.deepEqual(splitNext(raw), { text: "Logged it.", next: ["Ask my advisor to sign it", "Write a post"] });
});

test("paragraphs, line breaks, lists and numbered steps", () => {
  const b = richBlocks("First line\nsecond line\n\n- one\n- two\n\n1. Do this\n2. Then that\n\nLast.");
  assert.deepEqual(b.map((x) => x.t), ["p", "ul", "ol", "p"]);
  assert.equal(b[0].t === "p" && b[0].lines.length, 2, "a single line break stays inside the paragraph");
  assert.equal(b[1].t === "ul" && b[1].items.length, 2);
  assert.equal(b[2].t === "ol" && b[2].start, 1);
});

test("a list right under a sentence starts its own block, and bullets split by blank lines stay one list", () => {
  const b = richBlocks("Here's what to do:\n- log it\n\n- ask Dana");
  assert.deepEqual(b.map((x) => x.t), ["p", "ul"]);
  assert.equal(b[1].t === "ul" && b[1].items.length, 2);
});

test("bold, places on Brazework and https links; everything else stays text", () => {
  assert.deepEqual(inlines("Got **3 of 3** signed"), [{ t: "text", v: "Got " }, { t: "bold", v: "3 of 3" }, { t: "text", v: " signed" }]);
  const club = inlines("Try /c/rocketry-01 or /projects/abc-123.");
  assert.deepEqual(club.filter((x) => x.t === "link").map((x) => x.t === "link" && [x.href, x.label]), [["/c/rocketry-01", "Open club"], ["/projects/abc-123", "Open project"]]);
  const web = inlines("Video: https://youtu.be/xyz.");
  assert.deepEqual(web[1], { t: "link", href: "https://youtu.be/xyz", label: "youtu.be/xyz", external: true });
  assert.deepEqual(web[2], { t: "text", v: "." }, "a sentence's full stop isn't part of the link");
  // Half-streamed bold, http (not https) and paths inside other words aren't markup.
  for (const s of ["the **3 of", "http://example.com", "see a/c/b"]) assert.ok(inlines(s).every((x) => x.t === "text"), s);
});
