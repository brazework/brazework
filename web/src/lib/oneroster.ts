// Roster sync from the student information system (Brazework Courses, phase C): OneRoster 1.1 CSV,
// the format Banner, PeopleSoft, Workday Student and most SIS exports speak. The school's admin uploads
// classes.csv, users.csv and enrollments.csv (and courses.csv and academicSessions.csv when they have
// them); this turns them into the classes supabase/courses-c.sql sync_roster takes. Pure, and tested
// (tests/oneroster.test.ts).

export type SyncClass = { sourced_id: string; course: string; title: string; term: string; teacher_email: string; students: string[] };

/** RFC 4180 CSV: quoted fields, doubled quotes, commas and newlines inside quotes. Rows of strings. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"') { if (s[i + 1] === '"') { field += '"'; i++; } else quoted = false; } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && s[i + 1] === "\n") i++; row.push(field); rows.push(row); row = []; field = ""; }
    else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

/** A CSV with a header row as records keyed by lower-cased column names. */
export function records(text: string): Record<string, string>[] {
  const [head, ...rest] = parseCsv(text);
  if (!head) return [];
  const keys = head.map((h) => h.trim().toLowerCase());
  return rest.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])));
}

const active = (r: Record<string, string>) => !r.status || r.status.toLowerCase() === "active";
const email = (s: string) => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.trim()) ? s.trim().toLowerCase() : "");

/**
 * The classes in a OneRoster export, each with its primary teacher and its students by email. A class
 * with no teacher email is left out (it can't be owned); people with no email are skipped.
 */
export function oneRosterClasses(files: { classes: string; users: string; enrollments: string; courses?: string; academicSessions?: string }): { classes: SyncClass[]; skipped: number } {
  const users = new Map(records(files.users).filter(active).map((u) => [u.sourcedid, email(u.email || u.username || "")]));
  const courses = new Map(records(files.courses ?? "").map((c) => [c.sourcedid, c.coursecode || c.title]));
  const sessions = new Map(records(files.academicSessions ?? "").map((s) => [s.sourcedid, s.title]));
  const byClass = new Map<string, { teachers: { email: string; primary: boolean }[]; students: string[] }>();
  for (const e of records(files.enrollments).filter(active)) {
    const mail = users.get(e.usersourcedid);
    if (!mail) continue;
    const c = byClass.get(e.classsourcedid) ?? { teachers: [], students: [] };
    const role = (e.role || "").toLowerCase();
    if (role === "teacher") c.teachers.push({ email: mail, primary: (e.primary || "").toLowerCase() === "true" });
    else if (role === "student") c.students.push(mail);
    byClass.set(e.classsourcedid, c);
  }
  let skipped = 0;
  const classes: SyncClass[] = [];
  for (const k of records(files.classes).filter(active)) {
    const who = byClass.get(k.sourcedid);
    const teacher = who?.teachers.find((t) => t.primary) ?? who?.teachers[0];
    if (!k.sourcedid || !teacher) { skipped++; continue; }
    const course = (courses.get(k.coursesourcedid) || k.classcode || k.title || "").toUpperCase().slice(0, 12);
    const term = sessions.get((k.termsourcedids || "").split(",")[0]?.trim()) || "";
    classes.push({ sourced_id: k.sourcedid, course, title: (k.title || course).slice(0, 44), term: term.slice(0, 20), teacher_email: teacher.email, students: [...new Set(who!.students)] });
  }
  return { classes, skipped };
}
