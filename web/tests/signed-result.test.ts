// One signed result across School, Record and Talent (BRA-100): the signer's role, the date and the
// link to the exact result read the same everywhere. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { classRole, evidenceHref, signedByLine, signedOn, signerRole } from "@/lib/signed-result";

test("signer roles from the evidence export and from a milestone read the same", () => {
  assert.equal(signerRole("faculty"), "Faculty");
  assert.equal(signerRole("officer"), "Club officer");
  assert.equal(signerRole("sponsor"), "Sponsor");
  assert.equal(signerRole("professor"), "Professor");
  assert.equal(signerRole("ta"), "Teaching assistant");
  assert.equal(signerRole("club president"), "Club president");
  assert.equal(signerRole("admin"), "Club officer");
  assert.equal(signerRole(""), "");
  assert.equal(signerRole(null), "");
});

test("a signature in a class reads as faculty, never as a club president", () => {
  assert.equal(signerRole("owner"), "Club president");
  assert.equal(signerRole("owner", true), "Faculty");
  assert.equal(signerRole("admin", true), "Faculty");
  assert.equal(signerRole("moderator", true), "Teaching assistant");
  assert.equal(signerRole("faculty", true), "Faculty");
});

test("a signature's date from a day or a timestamp, and nothing for none", () => {
  assert.equal(signedOn("2026-12-02"), "Dec 2, 2026");
  assert.equal(signedOn("2026-12-02T23:30:00Z"), "Dec 2, 2026");
  assert.equal(signedOn(null), "");
  assert.equal(signedOn("not a date"), "");
});

test("the signed-by line names the signer, role and date, and never says 'Signed by '", () => {
  assert.equal(signedByLine("Elena Ruiz", "faculty", "2026-12-02"), "Signed by Elena Ruiz · Faculty · Dec 2, 2026");
  assert.equal(signedByLine("", null, null), "Signed by an officer");
});

test("View evidence opens the exact result's verify page", () => {
  assert.equal(evidenceHref("abc-123"), "/v/abc-123");
  assert.equal(evidenceHref("a/b"), "/v/a%2Fb");
});

// BRA-146: a professor's signature in a class stores the class role ("owner"); the showcase, the school
// page and the evidence export read it as the role it is.
test("classRole reads class roles, and nothing else", () => {
  assert.equal(classRole("owner"), "Faculty");
  assert.equal(classRole(" Admin "), "Faculty");
  assert.equal(classRole("moderator"), "Teaching assistant");
  assert.equal(classRole("faculty"), undefined);
  assert.equal(classRole("club president"), undefined);
  assert.equal(classRole(null), undefined);
});
