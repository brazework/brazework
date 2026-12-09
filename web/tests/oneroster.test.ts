// Roster sync from a OneRoster 1.1 CSV export (lib/oneroster.ts), and reading a Common Cartridge page
// (lib/cartridge.ts htmlToText). Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { oneRosterClasses, parseCsv } from "@/lib/oneroster";
import { htmlToText } from "@/lib/cartridge";

test("CSV: quotes, doubled quotes, commas and newlines inside a field, a byte-order mark", () => {
  assert.deepEqual(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\n"two\nlines",z\n'), [["a", "b"], ["x, y", 'say "hi"'], ["two\nlines", "z"]]);
});

test("OneRoster: each class with its primary teacher and students, its course code and term", () => {
  const { classes, skipped } = oneRosterClasses({
    classes: "sourcedId,status,title,courseSourcedId,classCode,termSourcedIds\nk1,active,Fluid Mechanics,c1,,t1\nk2,active,Orphan,c1,,t1\nk3,tobedeleted,Old,c1,,t1\n",
    courses: "sourcedId,title,courseCode\nc1,Fluids,ME 330\n",
    academicSessions: "sourcedId,title,type\nt1,Spring 2027,term\n",
    users: "sourcedId,status,role,givenName,familyName,email\nu1,active,teacher,Maya,Ortiz,MAYA@usea.edu\nu2,active,teacher,Ben,Cho,ben.ta@usea.edu\nu3,active,student,Cara,Diaz,cara@usea.edu\nu4,active,student,No,Email,\n",
    enrollments: "sourcedId,status,classSourcedId,userSourcedId,role,primary\ne1,active,k1,u2,teacher,false\ne2,active,k1,u1,teacher,true\ne3,active,k1,u3,student,false\ne4,active,k1,u4,student,false\ne5,active,k1,u3,student,false\n",
  });
  assert.equal(skipped, 1, "the class with no teacher is left out");
  assert.deepEqual(classes, [{ sourced_id: "k1", course: "ME 330", title: "Fluid Mechanics", term: "Spring 2027", teacher_email: "maya@usea.edu", students: ["cara@usea.edu"] }]);
});

test("a Common Cartridge page becomes plain paragraphs", () => {
  assert.equal(htmlToText("<h2>Week 1</h2><p>Read <b>chapter 3</b>.</p><ul><li>Bring a laptop</li><li>Safety glasses</li></ul><script>x()</script>"),
    "Week 1\n\nRead chapter 3.\n\n• Bring a laptop\n\n• Safety glasses");
});
