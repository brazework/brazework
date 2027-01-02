import assert from "node:assert/strict";
import { test } from "node:test";
import { ago, cameFrom, nextUp, plainTitle, progressOf, wordsFor, type BuildNote, type ProgressItem } from "../src/lib/build-workspace";
import { MCP_TOOLS, annotationsFor } from "../src/lib/mcp";
import { nextStep } from "../src/lib/mcp-results";
import { promptText } from "../src/lib/mcp-playbooks";

const note = (kind: BuildNote["kind"], body: string, day: number, state: BuildNote["state"] = "open"): BuildNote => ({ id: body, kind, body, state, via: "", created_at: `2026-12-${String(day).padStart(2, "0")}T12:00:00Z`, done_at: null });
const item = (kind: string, title: string): ProgressItem => ({ kind, title });

test("the next step: what they wrote, then the latest thing broken, then the first thing on the plan", () => {
  const plan = [note("plan", "Paint it", 3), note("plan", "Wire it", 1)], broke = [note("broke", "Old fault", 2), note("broke", "New fault", 5)];
  assert.equal(nextUp([...plan, ...broke, note("next", "Order the motor", 1)])?.text, "Order the motor");
  assert.deepEqual([nextUp([...plan, ...broke])?.text, nextUp([...plan, ...broke])?.from], ["New fault", "broke"]);
  assert.equal(nextUp(plan)?.text, "Wire it");
  assert.equal(nextUp([note("next", "Done already", 4, "done"), note("decided", "Use carbon", 4)]), null, "nothing is made up");
});

test("what landed reads as an update, in the work's own words", () => {
  assert.equal(plainTitle(item("pr_merged", "Merged #4: Arm limits")), "Arm limits");
  assert.equal(plainTitle(item("push", "2 commits to main: Slow the last 10 degrees")), "Slow the last 10 degrees");
  assert.equal(plainTitle(item("push", "1 commit to main: Merge pull request #4 from a/b")), null, "a merge's own commit says nothing");
  assert.equal(wordsFor([item("push", "1 commit to main: Arm limits"), item("pr_merged", "Merged #4: Arm limits"), item("file", "arm.jpg"), item("file", "elbow.PNG"), item("file", "log.csv")]), "Arm limits\n2 new photos and a new file.");
  assert.equal(wordsFor([item("file", "run.mp4")]), "A new video.");
  assert.match(wordsFor(Array.from({ length: 7 }, (_, i) => item("push", `1 commit to main: Change ${i}`))), /And 2 more changes\.$/);
  assert.equal(wordsFor([]), "");
});

test("a draft is read safely, and an AI tool's always says so", () => {
  const p = progressOf({ project_id: "p", body: 4, broke: ["a", 2, " "], items: [null, { kind: "link", title: "x", url: "javascript:alert(1)" }, { kind: "file", title: "a.jpg", file: 7 }, { kind: "push" }] });
  assert.deepEqual([p.body, p.broke, p.items], ["", ["a"], [{ kind: "link", title: "x" }, { kind: "file", title: "a.jpg", file: 7 }]]);
  assert.equal(cameFrom("Claude Code", true), "AI-assisted, from Claude Code");
  assert.equal(cameFrom("GitHub", false), "From your GitHub");
});

test("how long ago", () => {
  const now = Date.parse("2026-12-31T12:00:00Z"), day = 864e5;
  assert.deepEqual([0, 1, 5, 21, 90].map((d) => ago(now - d * day, now)), ["today", "yesterday", "5 days ago", "3 weeks ago", "3 months ago"]);
});

test("AI tools: opening a build only reads, saving progress only ever drafts", () => {
  const tool = (n: string) => MCP_TOOLS.find((t) => t.name === n)!;
  assert.equal(tool("my_build").needs, undefined);
  assert.equal(annotationsFor(tool("my_build")).readOnlyHint, true);
  assert.equal(tool("save_progress").needs, "draft");
  assert.ok(!("draft" in (tool("save_progress").inputSchema.properties as object)), "there's no way to ask for it to be posted");
  assert.deepEqual(tool("save_progress").args({ project_id: "p", did: "x", broke: ["a", 1], next: 5 }), { p_payload: { project_id: "p", did: "x", next: "", broke: ["a"], decided: [], plan: [], links: [] }, p_source: "", p_source_key: null });
  const r = nextStep("save_progress", { id: "1", review_url: "/projects/p#drafts" }, "https://b.test");
  assert.deepEqual([r?.open, /Nothing is posted/.test(r?.next ?? "")], ["https://b.test/projects/p#drafts", true]);
  assert.match(promptText("wrap_up", {}, { canDraft: true, canPost: true })!, /save_progress/);
  assert.doesNotMatch(promptText("wrap_up", {}, { canDraft: false, canPost: false })!, /save_progress/);
  assert.match(promptText("pick_up", { build: "Rover" }, { canDraft: false, canPost: false })!, /“Rover”.*my_build/);
});
