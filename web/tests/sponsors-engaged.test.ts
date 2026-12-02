// "Sponsors engaged" (lib/sponsors-engaged.ts, BRA-32): companies grouped with their counts, and a
// project's title only where the reader may read it. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { groupSponsors, sponsorNote } from "../src/lib/sponsors-engaged";

test("one group per company, case-insensitive, most projects first", () => {
  const g = groupSponsors([
    { company: "Acme Robotics", project_id: "p1", project: "Wind tunnel balance", signed: 2 },
    { company: "Northwind", project_id: null, project: null, signed: 0 },
    { company: "acme robotics ", project_id: null, project: null, signed: 1 },
  ]);
  assert.deepEqual(g.map((x) => [x.company, x.projects, x.signed]), [["Acme Robotics", 2, 3], ["Northwind", 1, 0]]);
  assert.deepEqual(g[0].named, [{ id: "p1", title: "Wind tunnel balance" }], "only the project the reader can see is named");
});

test("the note counts projects and signatures", () => {
  assert.equal(sponsorNote([{ projects: 1, signed: 0 }]), "1 sponsored project · 0 signed by sponsors");
  assert.equal(sponsorNote([{ projects: 2, signed: 1 }, { projects: 1, signed: 2 }]), "3 sponsored projects · 3 signed by sponsors");
});
