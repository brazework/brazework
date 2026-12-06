import { test } from "node:test";
import assert from "node:assert/strict";
import { askTarget } from "../src/lib/ask-target";

test("no project: add one first", () => assert.deepEqual(askTarget([]), { kind: "none" }));

test("one project opens its milestone form", () =>
  assert.deepEqual(askTarget([{ id: "rover", title: "Rover", updated_at: "2026-12-05T23:00:00Z" }]), { kind: "one", href: "/projects/rover?ask=1#milestones" }));

test("several: Which project?, most recent first, duplicates once", () => {
  const t = askTarget([
    { id: "climber", title: "Stair climber", updated_at: "2026-11-30T10:00:00Z" },
    { id: "rover", title: "Rover", updated_at: "2026-12-05T23:00:00Z" },
    { id: "climber", title: "Stair climber", updated_at: "2026-11-30T10:00:00Z" },
  ]);
  assert.equal(t.kind, "pick");
  assert.deepEqual(t.kind === "pick" && t.projects.map((p) => p.id), ["rover", "climber"]);
});
