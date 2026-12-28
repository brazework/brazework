// What a member can bring to a company's interview without typing it again (lib/torch/member.ts): only the
// public words of a line on their record, and only public GitHub projects.
import assert from "node:assert/strict";
import { test } from "node:test";
import { inYourWords, publicWords, repoFrom, repoWords, type MyLine } from "@/lib/torch/member";

const line = (over: Partial<MyLine> = {}): MyLine => ({ id: "m", title: "Secret project name", detail: "Private detail", status: "pending", private: false, community_name: "", ...over });

test("a line that isn't private brings its own words, and who verified it", () => {
  assert.deepEqual(publicWords(line({ status: "verified", community_name: "Rocketry Club" })), { title: "Secret project name", body: "Secret project name\nPrivate detail\nVerified by Rocketry Club" });
  assert.doesNotMatch(publicWords(line({ community_name: "Rocketry Club" }))!.body, /Verified/, "a pending line isn't called verified");
});

test("a private line brings only the words written to be public", () => {
  const w = publicWords(line({ private: true, headline: "Cut bracket weight 18%", zero_ip_summary: "Redesigned a mount and proved it on a shaker." }))!;
  assert.equal(w.body, "Cut bracket weight 18%\nRedesigned a mount and proved it on a shaker.");
  assert.equal(publicWords(line({ private: true })), null, "nothing public written: nothing to bring");
  assert.doesNotMatch(publicWords(line({ private: true, public_line: "A test rig" }))!.body, /Secret|Private/);
});

test("sealed and export-controlled lines never leave", () => {
  assert.equal(publicWords(line({ sealed: true, headline: "x" })), null);
  assert.equal(publicWords(line({ export_controlled: true, headline: "x" })), null);
});

test("only a project on GitHub is read", () => {
  assert.deepEqual(repoFrom("https://github.com/ada/engine/tree/main"), { owner: "ada", repo: "engine", url: "https://github.com/ada/engine" });
  for (const u of ["https://example.com/ada/engine", "https://github.com.evil.test/ada/engine", "https://github.com/ada", "http://github.com/ada/engine"]) assert.equal(repoFrom(u), null, u);
});

test("what Torch gets of a project fits, however big it is", () => {
  const w = repoWords({ fullName: "ada/engine", description: "d", readme: "r".repeat(20_000), files: Array.from({ length: 500 }, (_, i) => ({ path: `src/file-${i}.ts`, size: 1 })), commits: Array.from({ length: 200 }, () => ({ sha: "a", login: null, date: "2026-12-01T00:00:00Z", message: "Fix the pump\nlong body" })) });
  assert.ok(w.length <= 8000 && /Files:/.test(w) && /2026-12-01 Fix the pump/.test(w) && !/long body/.test(w));
});

test("a card's line is put in the first person only when that reads right", () => {
  assert.equal(inYourWords("They moved the hole 6 mm from the bend."), "I moved the hole 6 mm from the bend.");
  for (const c of ["They were asked about it.", "They checked their own work.", "The bracket held.", undefined]) assert.equal(inYourWords(c), "");
});
