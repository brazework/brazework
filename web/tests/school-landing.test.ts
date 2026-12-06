import { test } from "node:test";
import assert from "node:assert/strict";
import { landsOnSchool } from "../src/lib/school-landing";

const base = { staff: true, forgeAdmin: false, projects: 0, memberships: 0 };

test("a dean or campus admin who doesn't build or sign lands on School", () => assert.equal(landsOnSchool(base), true));
test("a student keeps Home", () => assert.equal(landsOnSchool({ ...base, staff: false, projects: 1, memberships: 2 }), false));
test("an admin who also builds keeps Home", () => assert.equal(landsOnSchool({ ...base, projects: 1 }), false));
test("an admin who also teaches or is in a club keeps Home", () => assert.equal(landsOnSchool({ ...base, memberships: 1 }), false));
test("Brazework's own admins keep Home", () => assert.equal(landsOnSchool({ ...base, forgeAdmin: true }), false));
