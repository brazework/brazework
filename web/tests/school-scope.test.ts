// Campus admins: the tree, role names and what each person can add (lib/school-scope.ts). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { canAddCollege, collegesForDepartments, grantableLevels, myTitle, removableUnits, roleName, scopeTree, type ScopeRow } from "@/lib/school-scope";

const row = (id: string | null, kind: ScopeRow["kind"], name: string, my_role: ScopeRow["my_role"], parent_id: string | null = null): ScopeRow =>
  ({ id, parent_id, kind, name, my_role, clubs: 0, classes: 0, students: 0, verified: 0 });

// What school_scope() returns for each person at one school.
const campusAdmin = [row(null, "campus", "", "admin"), row("eng", "college", "Engineering", "admin"), row("bus", "college", "Business", "admin"),
  row("me", "department", "Mechanical", "admin", "eng"), row("ee", "department", "Electrical", "admin", "eng")];
const dean = [row("eng", "college", "Engineering", "admin"), row("me", "department", "Mechanical", "admin", "eng"), row("ee", "department", "Electrical", "admin", "eng")];
const chair = [row("me", "department", "Mechanical", "admin", "eng")];
const viewer = [row("eng", "college", "Engineering", "viewer"), row("me", "department", "Mechanical", "viewer", "eng")];

test("the tree puts the campus first and departments under their college, by name", () => {
  const tree = scopeTree(campusAdmin);
  assert.deepEqual(tree.map((u) => u.kind === "campus" ? "campus" : u.name), ["campus", "Business", "Engineering"]);
  assert.deepEqual(tree[2].children.map((u) => u.name), ["Electrical", "Mechanical"]);
  // A department admin's department stands on its own (its college isn't in their scope).
  assert.deepEqual(scopeTree(chair).map((u) => u.name), ["Mechanical"]);
});

test("roles are named by level, and your title is your strongest role at your highest level", () => {
  assert.equal(roleName("campus", "admin"), "Campus admin");
  assert.equal(roleName("college", "admin"), "College admin");
  assert.equal(roleName("department", "admin"), "Department admin");
  assert.equal(roleName("college", "viewer"), "View-only");
  assert.equal(myTitle(campusAdmin), "Campus admin");
  assert.equal(myTitle(dean), "College admin");
  assert.equal(myTitle(chair), "Department admin");
  assert.equal(myTitle(viewer), "View-only");
  assert.equal(myTitle([]), null);
});

test("admins can be added only below your level; view-only at your level or below", () => {
  const ids = (rows: ScopeRow[], role: "admin" | "viewer") => grantableLevels(rows, role).map((l) => l.id);
  // Campus admin: admins to any college or department, never the campus; view-only anywhere.
  assert.deepEqual(ids(campusAdmin, "admin"), ["bus", "eng", "ee", "me"]);
  assert.deepEqual(ids(campusAdmin, "viewer"), [null, "bus", "eng", "ee", "me"]);
  // Dean: admins only to their departments; view-only to the college too.
  assert.deepEqual(ids(dean, "admin"), ["ee", "me"]);
  assert.deepEqual(ids(dean, "viewer"), ["eng", "ee", "me"]);
  // Department chair: no admins at all; view-only in their department.
  assert.deepEqual(ids(chair, "admin"), []);
  assert.deepEqual(ids(chair, "viewer"), ["me"]);
  // View-only people add no one.
  assert.deepEqual(ids(viewer, "admin"), []);
  assert.deepEqual(ids(viewer, "viewer"), []);
  // Labels show where a department sits.
  assert.equal(grantableLevels(dean, "admin")[1].label, "Engineering › Mechanical");
});

test("colleges come from campus admins, departments from their college's admins", () => {
  assert.equal(canAddCollege(campusAdmin), true);
  assert.equal(canAddCollege(dean), false);
  assert.deepEqual(collegesForDepartments(dean).map((c) => c.id), ["eng"]);
  assert.deepEqual(collegesForDepartments(chair), []);
  assert.deepEqual(collegesForDepartments(viewer), []);
});

test("only the admins above a college or department can remove it", () => {
  assert.deepEqual(removableUnits(campusAdmin).sort(), ["bus", "ee", "eng", "me"]);
  assert.deepEqual(removableUnits(dean).sort(), ["ee", "me"]);
  assert.deepEqual(removableUnits(chair), []);
  assert.deepEqual(removableUnits(viewer), []);
});
