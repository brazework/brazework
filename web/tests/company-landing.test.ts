// Where a company's recruiter lands (BRA-126). Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { landsOnCompany } from "../src/lib/company-landing";

const base = { companyAdmin: true, student: false, projects: 0, memberships: 0 };
test("a recruiter who doesn't build lands on the company's hiring home", () => assert.equal(landsOnCompany(base), true));
test("someone who runs no company keeps Home", () => assert.equal(landsOnCompany({ ...base, companyAdmin: false }), false));
test("a student who is also a company's admin keeps Home", () => assert.equal(landsOnCompany({ ...base, student: true }), false));
test("a company admin who also builds keeps Home", () => assert.equal(landsOnCompany({ ...base, projects: 1 }), false));
test("a company admin who is in a club keeps Home", () => assert.equal(landsOnCompany({ ...base, memberships: 1 }), false));
