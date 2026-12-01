// Campus admins (supabase/campus-admins.sql, Linear BRA-7): turning school_scope() rows into a tree, naming
// each role, and working out which levels a person can add someone to. The database is the authority
// (can_grant_school_role); this only decides what the forms offer, so nobody is shown a choice that
// would be refused. Pure functions, tested in tests/school-scope.test.ts.

export type ScopeRow = { id: string | null; parent_id: string | null; kind: "campus" | "college" | "department"; name: string; my_role: "admin" | "viewer"; clubs: number; classes: number; students: number; verified: number };
export type ScopeUnit = ScopeRow & { children: ScopeUnit[] };
export type StaffRow = { unit_id: string | null; uid: string; first_name: string; last_name: string; email: string; role: "admin" | "viewer"; added_at: string };
export type Level = { id: string | null; label: string; kind: ScopeRow["kind"] };

// Campus first, then colleges with their departments under them, each sorted by name. A department
// whose college is out of scope (a department admin) stands on its own.
export function scopeTree(rows: ScopeRow[]): ScopeUnit[] {
  const byId = new Map<string, ScopeUnit>();
  const units = rows.map((r) => ({ ...r, children: [] as ScopeUnit[] }));
  for (const u of units) if (u.id) byId.set(u.id, u);
  const top: ScopeUnit[] = [];
  for (const u of units) {
    const parent = u.parent_id ? byId.get(u.parent_id) : undefined;
    if (parent) parent.children.push(u); else top.push(u);
  }
  const order = (a: ScopeUnit, b: ScopeUnit) => (a.kind === "campus" ? -1 : b.kind === "campus" ? 1 : a.name.localeCompare(b.name));
  const sort = (list: ScopeUnit[]) => { list.sort(order); for (const u of list) sort(u.children); return list; };
  return sort(top);
}

// What to call someone, from where they sit and what they can do.
export function roleName(kind: ScopeRow["kind"], role: "admin" | "viewer"): string {
  if (role === "viewer") return "View-only";
  return kind === "campus" ? "Campus admin" : kind === "college" ? "College admin" : "Department admin";
}

// Your title on the school page: your strongest role, at your highest level.
export function myTitle(rows: ScopeRow[]): string | null {
  const rank = (r: ScopeRow) => (r.my_role === "admin" ? 10 : 0) + (r.kind === "campus" ? 3 : r.kind === "college" ? 2 : 1);
  const top = [...rows].sort((a, b) => rank(b) - rank(a))[0];
  return top ? roleName(top.kind, top.my_role) : null;
}

const label = (u: ScopeRow, rows: ScopeRow[]) => {
  if (u.kind === "campus") return "Campus";
  if (u.kind === "department") {
    const college = rows.find((r) => r.id === u.parent_id);
    return college ? `${college.name} › ${u.name}` : u.name;
  }
  return u.name;
};

// The levels where you can add someone with a role. View-only: anywhere you're an admin (your level or
// below). Admin: only below a level where you're an admin, so never the campus (Brazework adds those).
export function grantableLevels(rows: ScopeRow[], role: "admin" | "viewer"): Level[] {
  const adminAt = (id: string | null) => rows.some((r) => r.id === id && r.my_role === "admin");
  const out = rows.filter((u) => {
    if (u.my_role !== "admin") return false;
    if (role === "viewer") return true;
    if (u.kind === "campus") return false;
    // An admin row for a unit means you're an admin there or above; you can add admins to it only if
    // you're an admin at its parent (the campus, for a college).
    return adminAt(u.parent_id);
  });
  return scopeTree(out.map((r) => ({ ...r }))).flatMap(function walk(u): Level[] {
    return [{ id: u.id, label: label(u, rows), kind: u.kind }, ...u.children.flatMap(walk)];
  });
}

// Where you can put a college or department: colleges if you're a campus admin, departments under any
// college where you're an admin.
export function canAddCollege(rows: ScopeRow[]): boolean {
  return rows.some((r) => r.kind === "campus" && r.my_role === "admin");
}
export function collegesForDepartments(rows: ScopeRow[]): Level[] {
  return rows.filter((r) => r.kind === "college" && r.my_role === "admin").sort((a, b) => a.name.localeCompare(b.name)).map((r) => ({ id: r.id, label: r.name, kind: r.kind }));
}

// The colleges and departments you can rename or remove: those with an admin level of yours above them.
export function removableUnits(rows: ScopeRow[]): string[] {
  const adminAt = (id: string | null) => rows.some((r) => r.id === id && r.my_role === "admin");
  return rows.filter((r) => r.id !== null && r.kind !== "campus" && adminAt(r.parent_id)).map((r) => r.id as string);
}

// Where something can be placed: any unit where you're an admin (and the campus, if you're a campus admin).
export function placementLevels(rows: ScopeRow[]): Level[] {
  return grantableLevels(rows, "viewer");
}
