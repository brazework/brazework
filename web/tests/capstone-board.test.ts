// The capstone view on the school portal: each team with its plan, its result and its sponsor
// (lib/capstone-board.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { capstoneClasses, capstoneSummary, capstoneTeams, type SponsorRow } from "@/lib/capstone-board";
import type { BoardRow } from "@/lib/class-signoff-board";

const row = (id: string, over: Partial<BoardRow> = {}): BoardRow => ({
  project_id: id, project: `Team ${id}`, plan_state: "none", plan_signer: "", plan_signed_at: null,
  results_signed: 0, results_waiting: 0, result_signer: "", result_signed_at: null, ...over,
});

test("each team gets its sponsors; a sponsor on a project the reader can't read isn't matched", () => {
  const board = [row("a", { plan_state: "signed" }), row("b"), row("c")];
  const sponsors: SponsorRow[] = [
    { company: "Acme", project_id: "a", project: "Team a", signed: 1 },
    { company: "Vega Labs", project_id: "a", project: "Team a", signed: 0 },
    { company: "Acme", project_id: "a", project: "Team a", signed: 1 },
    { company: "Hidden Co", project_id: null, project: null, signed: 3 },
    { company: "Orbit", project_id: "c", project: "Team c", signed: 0 },
  ];
  const teams = capstoneTeams(board, sponsors);
  assert.deepEqual(teams.map((t) => t.sponsors), [["Acme", "Vega Labs"], [], ["Orbit"]]);
  assert.equal(teams[0].sponsorSigned, 1);
  assert.equal(teams[1].sponsorSigned, 0);
  // Nothing about a team the board didn't list leaks in.
  assert.ok(!teams.some((t) => t.sponsors.includes("Hidden Co")));
});

test("the summary counts plans, results signed at the end, and sponsored teams", () => {
  const teams = capstoneTeams([row("a", { plan_state: "signed", results_signed: 1 }), row("b", { plan_state: "asked" })], [{ company: "Acme", project_id: "b", project: "Team b", signed: 0 }]);
  assert.equal(capstoneSummary(teams), "2 teams · 1 plan signed · 1 signed at the end · 1 sponsored");
  assert.equal(capstoneSummary([]), "No team projects yet");
});

test("this term's classes first, then by course; a class listed twice shows once", () => {
  const list = capstoneClasses([
    { id: "1", name: "ME 410 · Capstone", course: "ME 410", term: "Spring 2026" },
    { id: "2", name: "EE 400 · Senior design", course: "EE 400", term: "Fall 2026" },
    { id: "3", name: "ME 490 · Formula SAE", course: "ME 490", term: "Fall 2026" },
    { id: "2", name: "EE 400 · Senior design", course: "EE 400", term: "Fall 2026" },
  ], "Fall 2026");
  assert.deepEqual(list.map((c) => c.id), ["2", "3", "1"]);
});
