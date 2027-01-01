// The proof graph (lib/proof-graph.ts): only public, signed work; one node per person and per
// organization however many times they signed; an edge only where there's a signature; the same
// picture every time; never more than 40 nodes. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildProofGraph, graphBounds, graphHeadline, initials, labelFor, labelSide, MAX_NODES, meanAngle, parseVouch, PROFILE_GEOMETRY, showsInGraph, signaturesOf, signerAngle, spread, type GraphMilestone, type GraphNode } from "@/lib/proof-graph";

let n = 0;
const ms = (over: Partial<GraphMilestone> = {}): GraphMilestone => ({
  id: `m${++n}`, title: `Milestone ${n}`, achieved_on: "2026-10-01", status: "verified", private: false,
  project: { id: "p1", title: "Test stand" },
  reviewer_name: "Maya Patel", reviewer_role: "admin", vouched_by: "", community_id: "rkt", community_name: "Rocketry Club",
  ...over,
});
const member = { id: "ben", name: "Ben Cho" };

test("only public, signed work is drawn", () => {
  assert.equal(showsInGraph(ms()), true);
  for (const status of ["pending", "logged", "draft", "revoked", "disputed", "refused", "declined"]) assert.equal(showsInGraph(ms({ status })), false, status);
  assert.equal(showsInGraph(ms({ private: true })), false, "a private milestone");
  assert.equal(showsInGraph(ms({ project: { id: "p9", title: "Secret", private: true } })), false, "a milestone on a private project");
  const g = buildProofGraph({ member, milestones: [ms({ title: "Public" }), ms({ title: "Hidden", private: true }), ms({ title: "Waiting", status: "pending" })] });
  assert.deepEqual(g.nodes.filter((x) => x.kind === "milestone").map((x) => x.label), ["Public"]);
  assert.equal(JSON.stringify(g).includes("Hidden"), false, "private work leaves no trace, in the picture or the list");
  assert.equal(JSON.stringify(g).includes("Waiting"), false);
});

test("who signed: a club officer, a voucher with their domain, and pro sign-offs with their employer", () => {
  assert.deepEqual(parseVouch("Dr. Priya Lee, Assistant Professor · utexas.edu"), { name: "Dr. Priya Lee", title: "Assistant Professor", domain: "utexas.edu" });
  assert.deepEqual(parseVouch("Sam Ortiz · acme.com"), { name: "Sam Ortiz", title: "", domain: "acme.com" });

  const [club] = signaturesOf(ms({ id: "c1" }));
  assert.equal(club.person, "Maya Patel");
  assert.equal(club.role, "club officer");
  assert.equal(club.org, "Rocketry Club");
  assert.equal(club.orgKind, "club");
  assert.equal(club.personHref, "/v/c1", "a signer links to the verify page of what they signed");
  assert.equal(club.orgHref, "/c/rkt", "a club links to the club");

  const [cls] = signaturesOf(ms({ community_id: "me410", community_name: "ME 410", community_kind: "class", reviewer_name: "Dr. Kim", reviewer_role: "" }));
  assert.equal(cls.orgKind, "class");
  assert.equal(cls.role, "professor");

  const [vouch] = signaturesOf(ms({ id: "v1", community_id: null, community_name: "", reviewer_name: "Priya Lee", reviewer_role: "professor", vouched_by: "Priya Lee, Assistant Professor · utexas.edu" }));
  assert.equal(vouch.person, "Priya Lee");
  assert.equal(vouch.role, "professor");
  assert.equal(vouch.org, "utexas.edu");
  assert.equal(vouch.orgKind, "school", ".edu is a school");
  assert.equal(vouch.orgHref, "/v/v1");
  const [cow] = signaturesOf(ms({ community_id: null, reviewer_name: "Sam Ortiz", reviewer_role: "manager", vouched_by: "Sam Ortiz, Lead · acme.com" }));
  assert.equal(cow.role, "coworker");
  assert.equal(cow.orgKind, "company");

  const both = signaturesOf(ms({ pro: [{ name: "Ada Park", title: "Propulsion engineer", employer: "Blue Origin" }] }));
  assert.equal(both.length, 2);
  assert.equal(both[1].org, "Blue Origin");
  assert.equal(both[1].orgKind, "company");
});

test("a personal email address is a person, never an organization", () => {
  for (const label of ["Chris Lane · gmail.com (personal email)", "Chris Lane · gmail.com", "Chris Lane · somewhere.example (personal email)"]) {
    const [s] = signaturesOf(ms({ community_id: null, community_name: "", reviewer_name: "", reviewer_role: "other", vouched_by: label }));
    assert.equal(s.person, "Chris Lane");
    assert.equal(s.org, "", label);
    assert.equal(s.title, "personal email", "the reader still sees what kind of address it was");
  }
  const g = buildProofGraph({ member, milestones: [ms(), ms({ id: "m9", community_id: null, community_name: "", reviewer_name: "", reviewer_role: "other", vouched_by: "Chris Lane · gmail.com (personal email)" })] });
  assert.equal(g.totals.people, 2);
  assert.equal(g.totals.orgs, 1, "only the club counts");
});

test("one node per person and per organization, with an edge only where there's a signature", () => {
  const g = buildProofGraph({
    member,
    milestones: [
      ms({ id: "a" }),
      ms({ id: "b" }),
      ms({ id: "c", project: { id: "p2", title: "Rover" }, reviewer_name: "Jo Diaz", reviewer_role: "owner" }),
      ms({ id: "d", project: { id: "p2", title: "Rover" }, community_id: null, community_name: "", reviewer_name: "Sam Ortiz", reviewer_role: "manager", vouched_by: "Sam Ortiz, Lead · acme.com" }),
    ],
  });
  const kinds = (k: string) => g.nodes.filter((x) => x.kind === k);
  assert.equal(kinds("member").length, 1);
  assert.equal(kinds("project").length, 2);
  assert.equal(kinds("milestone").length, 4);
  assert.deepEqual(kinds("person").map((x) => x.label).sort(), ["Jo Diaz", "Maya Patel", "Sam Ortiz"], "Maya signed twice, drawn once");
  assert.deepEqual(kinds("org").map((x) => x.label).sort(), ["Rocketry Club", "acme.com"], "two people from one club: one club node");
  assert.deepEqual(g.totals, { projects: 2, milestones: 4, people: 3, orgs: 2 });

  const ids = new Set(g.nodes.map((x) => x.id));
  for (const e of g.edges) assert.ok(ids.has(e.from) && ids.has(e.to), `edge ${e.from} → ${e.to} joins drawn nodes`);
  const maya = kinds("person").find((x) => x.label === "Maya Patel")!;
  assert.deepEqual(g.edges.filter((e) => e.to === maya.id).map((e) => e.from).sort(), ["milestone:a", "milestone:b"], "an edge per milestone she signed");
  const rkt = kinds("org").find((x) => x.label === "Rocketry Club")!;
  assert.equal(g.edges.filter((e) => e.to === rkt.id).length, 2, "both officers point at their club");
  // Nobody is joined to anything they didn't sign.
  const sam = kinds("person").find((x) => x.label === "Sam Ortiz")!;
  assert.deepEqual(g.edges.filter((e) => e.to === sam.id).map((e) => e.from), ["milestone:d"]);
});

test("one person who signed for two clubs is one person, joined to both", () => {
  const g = buildProofGraph({ member, milestones: [ms({ id: "x1" }), ms({ id: "x2", project: { id: "p2", title: "Rover" }, community_id: "rob", community_name: "Robotics Society" })] });
  assert.deepEqual(g.totals, { projects: 2, milestones: 2, people: 1, orgs: 2 });
  const maya = g.nodes.find((x) => x.kind === "person")!;
  assert.deepEqual(g.edges.filter((e) => e.from === maya.id).map((e) => e.to).sort(), ["org:club:rkt", "org:club:rob"]);
  // Stand-in names aren't people: two clubs' unnamed officers stay two.
  const anon = buildProofGraph({ member, milestones: [ms({ id: "y1", reviewer_name: "" }), ms({ id: "y2", reviewer_name: "", community_id: "rob", community_name: "Robotics Society" })] });
  assert.equal(anon.totals.people, 2);
});

test("the same record always gives the same picture", () => {
  const rows = Array.from({ length: 12 }, (_, i) => ms({ id: `s${i}`, project: { id: `p${i % 3}`, title: `Project ${i % 3}` }, reviewer_name: `Signer ${i % 5}`, community_id: `club${i % 4}`, community_name: `Club ${i % 4}` }));
  const a = buildProofGraph({ member, milestones: rows });
  const b = buildProofGraph({ member, milestones: [...rows].reverse() });
  assert.deepEqual(a.nodes, b.nodes, "input order doesn't matter");
  assert.deepEqual(a.edges.map((e) => `${e.from}>${e.to}`).sort(), b.edges.map((e) => `${e.from}>${e.to}`).sort());
});

test("a big record folds into +N more and never passes 40 nodes", () => {
  const rows = Array.from({ length: 60 }, (_, i) => ms({ id: `big${i}`, project: { id: `p${i % 10}`, title: `Project ${i % 10}` }, reviewer_name: `Signer ${i}`, community_id: `club${i % 15}`, community_name: `Club ${i % 15}` }));
  const g = buildProofGraph({ member, milestones: rows });
  assert.ok(g.nodes.length <= MAX_NODES, `${g.nodes.length} nodes`);
  assert.ok(g.nodes.some((x) => x.kind === "more"), "what doesn't fit is folded into +N more");
  assert.equal(g.totals.milestones, 60, "the headline counts everything");
  assert.equal(g.totals.people, 60);
  assert.equal(g.facts.reduce((k, p) => k + p.milestones.length, 0), 60, "and so does the text list");
  const drawnMs = g.nodes.filter((x) => x.kind === "milestone").length;
  assert.equal(drawnMs + g.hidden.milestones, 60);
  const moreTotal = g.nodes.filter((x) => x.kind === "more" && x.ring === 2).reduce((k, x) => k + Number(x.label.match(/\d+/)![0]), 0);
  const hiddenInHiddenProjects = g.facts.filter((p) => !g.nodes.some((x) => x.id === `project:${p.project.id}`)).reduce((k, p) => k + p.milestones.length, 0);
  assert.equal(moreTotal + hiddenInHiddenProjects, g.hidden.milestones, "every +N adds up");
  for (const budget of [8, 12, 20, 33]) assert.ok(buildProofGraph({ member, milestones: rows, maxNodes: budget }).nodes.length <= budget, `budget ${budget}`);
});

test("nodes sit on their rings, inside the drawing", () => {
  const rows = Array.from({ length: 9 }, (_, i) => ms({ id: `r${i}`, project: { id: `p${i % 3}`, title: `P${i % 3}` }, reviewer_name: `S${i}` }));
  const g = buildProofGraph({ member, milestones: rows });
  const { width, height, radii } = PROFILE_GEOMETRY;
  for (const x of g.nodes) {
    const r = Math.hypot(x.x - width / 2, x.y - height / 2);
    assert.ok(Math.abs(r - (x.ring === 0 ? 0 : radii[x.ring - 1])) < 0.2, `${x.id} on ring ${x.ring}`);
    assert.ok(x.x >= 0 && x.x <= width && x.y >= 0 && x.y <= height);
  }
  // Signers on one ring are spread apart.
  const people = g.nodes.filter((x) => x.kind === "person").map((x) => x.angle).sort((a, b) => a - b);
  for (let i = 1; i < people.length; i++) assert.ok(people[i] - people[i - 1] > 360 / 28 - 0.01);
});

test("angle helpers: average across 0°, spread keeps order and spacing", () => {
  assert.ok(Math.abs(meanAngle([350, 10])) < 1e-6 || Math.abs(meanAngle([350, 10]) - 360) < 1e-6);
  assert.equal(Math.round(meanAngle([80, 100])), 90);
  const s = spread([10, 11, 12, 200], 20);
  const gap = (a: number, b: number) => (((b - a) % 360) + 360) % 360;
  assert.ok(gap(s[0], s[1]) >= 19.99 && gap(s[1], s[2]) >= 19.99, "pushed apart, in order around the ring");
  assert.equal(s[3], 200, "a point with room isn't moved");
  assert.deepEqual(spread([5], 30), [5]);
  assert.equal(labelSide(90), "start");
  assert.equal(labelSide(270), "end");
  assert.equal(labelSide(0), "middle");
});

test("the headline counts people and organizations", () => {
  assert.equal(graphHeadline({ projects: 2, milestones: 5, people: 4, orgs: 3 }), "5 results signed by 4 people from 3 organizations, across 2 projects.");
  assert.equal(graphHeadline({ projects: 1, milestones: 1, people: 1, orgs: 1 }), "1 result signed by 1 person from 1 organization, across 1 project.");
  assert.equal(graphHeadline({ projects: 0, milestones: 0, people: 0, orgs: 0 }), "Nothing signed and public yet.");
});

test("initials for small nodes", () => {
  assert.equal(initials("Dr. Priya Lee"), "PL");
  assert.equal(initials("Maya Patel"), "MP");
  assert.equal(initials("utexas.edu"), "UT");
  assert.equal(initials("Rocketry Club"), "RC");
  assert.equal(initials("Ben"), "BE");
  assert.equal(initials("  "), "?");
});

test("a small record reads left to right, and a signer of work on both sides sits on top", () => {
  // Two projects, one signer (Maya) on both: the first project points right, the second left, and
  // Maya goes to the top, so her lines don't cut through the member in the middle.
  const g = buildProofGraph({ member, milestones: [ms({ project: { id: "a", title: "Liquid engine test stand" } }), ms({ project: { id: "b", title: "Recovery avionics" } })] });
  const projects = g.nodes.filter((x) => x.kind === "project").map((x) => Math.round(x.angle));
  assert.deepEqual(projects.sort((p, q) => p - q), [90, 270]);
  assert.equal(Math.round(g.nodes.find((x) => x.kind === "person")!.angle), 0);
  assert.equal(signerAngle([90, 270]), 0, "work on opposite sides: the top");
  assert.equal(Math.round(signerAngle([80, 100])), 90, "work on one side: its average");
  assert.equal(Math.round(signerAngle([200])), 200, "one result: its direction");
});

test("names go beside a project's line and outward from an organization", () => {
  const node = (over: Partial<GraphNode>): GraphNode => ({ id: "x", kind: "project", label: "Liquid engine test stand", detail: "", href: null, ring: 1, angle: 90, x: 450, y: 300, ...over });
  const right = labelFor(node({ angle: 90 }))!;
  assert.equal(right.baseline, "hanging", "a sideways line: the name goes under the node");
  assert.equal(right.anchor, "start", "on the right it runs outward, away from the member");
  assert.equal(labelFor(node({ angle: 270, x: 310 }))!.anchor, "end", "on the left it runs outward too");
  assert.deepEqual([labelFor(node({ angle: 0 }))!.anchor, labelFor(node({ angle: 0 }))!.baseline], ["start", "central"], "an upright line: the name goes beside it");
  const org = (angle: number) => labelFor(node({ kind: "org", ring: 4, angle, label: "Rocketry Club" }))!;
  assert.equal(org(352).anchor, "end", "two organizations near the top: one to the left");
  assert.equal(org(8).anchor, "start", "and one to the right");
  assert.equal(org(0).anchor, "middle", "straight up: centred above");
  assert.equal(org(0).baseline, "auto");
  assert.equal(labelFor(node({ kind: "milestone" })), null);
  assert.equal(labelFor(node({ label: "A project with a very long name indeed" }))!.text.endsWith("…"), true);
});

test("the drawing is cropped to what's in it, labels included", () => {
  const small = buildProofGraph({ member, milestones: [ms({ project: { id: "a", title: "Liquid engine test stand" } }), ms({ project: { id: "b", title: "Recovery avionics" } })] });
  const b = graphBounds(small, { labels: true });
  assert.ok(b.height < PROFILE_GEOMETRY.height * 0.75, `a small record isn't drawn in the full ${PROFILE_GEOMETRY.height}px square (got ${b.height})`);
  for (const x of small.nodes) assert.ok(x.x >= b.x && x.x <= b.x + b.width && x.y >= b.y && x.y <= b.y + b.height, `${x.id} inside`);
  for (const x of small.nodes) {
    const l = labelFor(x);
    if (!l) continue;
    const w = l.text.length * l.size * 0.6;
    const left = l.anchor === "start" ? l.x : l.anchor === "end" ? l.x - w : l.x - w / 2;
    assert.ok(left >= b.x && left + w <= b.x + b.width, `${x.id}'s name isn't cut off`);
  }
  const bare = graphBounds(small, { labels: false });
  assert.ok(bare.width <= b.width, "without names (the phone drawing) it's no wider");
  assert.deepEqual(graphBounds({ ...small, nodes: [] }, { labels: true }), { x: 0, y: 0, width: 0, height: 0 });
});
