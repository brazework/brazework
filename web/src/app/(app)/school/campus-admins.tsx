"use client";
import { Building2, Check, Eye, Loader2, Plus, ShieldCheck, UserPlus } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { Button, Field, inputCls } from "@/components/ui";
import { cn } from "@/lib/forge";
import { addPerson, addUnit, placeItem, removePerson, removeUnit, type CampusState } from "@/lib/campus-admins";
import { canAddCollege, collegesForDepartments, grantableLevels, placementLevels, removableUnits, roleName, scopeTree, type ScopeRow, type ScopeUnit, type StaffRow } from "@/lib/school-scope";
import { submitWithoutReset } from "@/lib/submit";

// Admins and structure (supabase/campus-admins.sql, Linear BRA-7): the colleges and departments you can
// see, who runs each, and where classes and clubs sit. Each level sees only its own part of the school;
// the forms offer only what you're allowed to do (the database checks again).
export type Placeable = { kind: "club" | "class"; id: string; name: string; detail: string; unit_id: string | null };
const idle: CampusState = { ok: false, message: "" };

function Status({ state }: { state: CampusState }) {
  if (!state.message) return <p role="status" className="min-h-5 text-sm" />;
  return <p role="status" className={cn("flex min-h-5 items-start gap-1.5 text-sm", state.ok ? "text-ok" : "text-danger")}>{state.ok && <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}{state.message}</p>;
}

// Ask before anything that can't be undone with one click.
function Confirm({ label, run }: { label: string; run: () => Promise<CampusState> }) {
  const [pending, start] = useTransition();
  const [sure, setSure] = useState(false);
  const [err, setErr] = useState("");
  if (!sure) return <button type="button" onClick={() => setSure(true)} className="text-xs text-muted hover:text-danger">{label}</button>;
  return (
    <span className="inline-flex items-center gap-2 text-xs">
      <button type="button" disabled={pending} onClick={() => start(async () => { const r = await run(); if (!r.ok) setErr(r.message); else setSure(false); })} className="font-medium text-danger">{pending ? "Working…" : label}</button>
      <button type="button" onClick={() => { setSure(false); setErr(""); }} className="text-muted hover:text-text">Keep</button>
      {err && <span role="alert" className="text-danger">{err}</span>}
    </span>
  );
}

function People({ domain, unit, staff, me, removable }: { domain: string; unit: ScopeUnit; staff: StaffRow[]; me: string; removable: Set<string> }) {
  // Whoever could have added them can remove them: view-only by an admin at this level, an admin by an
  // admin above it (campus admins only by Brazework). Anyone can step down.
  const canRemove = (s: StaffRow) => s.uid === me || (s.role === "viewer" ? unit.my_role === "admin" : unit.id !== null && removable.has(unit.id));
  const here = staff.filter((s) => s.unit_id === unit.id);
  if (!here.length) return <p className="mt-2 text-xs text-faint">No one added here yet.</p>;
  return (
    <ul className="mt-2 flex flex-col gap-1.5">
      {here.map((s) => (
        <li key={s.uid} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
          <span className="min-w-0">
            <span className="font-medium">{`${s.first_name} ${s.last_name}`.trim() || s.email}</span>
            <span className="ml-2 text-muted">{s.email}</span>
          </span>
          <span className="inline-flex items-center gap-3">
            <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-xs text-text-2">
              {s.role === "admin" ? <ShieldCheck className="size-3" aria-hidden="true" /> : <Eye className="size-3" aria-hidden="true" />} {roleName(unit.kind, s.role)}
            </span>
            {canRemove(s) && <Confirm label={s.uid === me ? "Step down" : "Remove"} run={() => removePerson(domain, unit.id, s.uid)} />}
          </span>
        </li>
      ))}
    </ul>
  );
}

function UnitCard({ domain, unit, staff, me, removable, depth = 0 }: { domain: string; unit: ScopeUnit; staff: StaffRow[]; me: string; removable: Set<string>; depth?: number }) {
  const title = unit.kind === "campus" ? "Campus" : unit.name;
  const counts = [[unit.classes, "class", "classes"], [unit.clubs, "club", "clubs"], [unit.students, "student", "students"], [unit.verified, "verified result", "verified results"]] as const;
  return (
    <li className={cn("rounded-xl border border-line bg-surface p-4", depth > 0 && "mt-3")}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="font-semibold">{title} <span className="ml-1 text-xs font-normal text-muted">{unit.kind === "campus" ? "not placed in a college yet" : unit.kind}</span></h3>
        {unit.id && removable.has(unit.id) && <Confirm label="Remove" run={() => removeUnit(unit.id as string)} />}
      </div>
      <p className="mt-1 text-xs text-muted">{counts.map(([n, one, many]) => `${n} ${n === 1 ? one : many}`).join(" · ")}</p>
      <People domain={domain} unit={unit} staff={staff} me={me} removable={removable} />
      {unit.children.length > 0 && <ul>{unit.children.map((c) => <UnitCard key={c.id} domain={domain} unit={c} staff={staff} me={me} removable={removable} depth={depth + 1} />)}</ul>}
    </li>
  );
}

function AddPersonForm({ domain, rows }: { domain: string; rows: ScopeRow[] }) {
  const [state, action, pending] = useActionState(addPerson, idle);
  const [role, setRole] = useState<"admin" | "viewer">(grantableLevels(rows, "admin").length ? "admin" : "viewer");
  const levels = grantableLevels(rows, role);
  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-3" aria-label="Add someone">
      <input type="hidden" name="domain" value={domain} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_9rem_minmax(0,1fr)]">
        <Field label="School email"><input name="email" type="email" required placeholder={`dean@${domain}`} autoComplete="off" className={inputCls} /></Field>
        <Field label="Role">
          <select name="role" value={role} onChange={(e) => setRole(e.target.value === "admin" ? "admin" : "viewer")} className={inputCls}>
            {grantableLevels(rows, "admin").length > 0 && <option value="admin">Admin</option>}
            <option value="viewer">View-only</option>
          </select>
        </Field>
        <Field label="Where">
          <select name="unit" className={inputCls} key={role}>
            {levels.map((l) => <option key={l.id ?? "campus"} value={l.id ?? "campus"}>{l.label}</option>)}
          </select>
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || !levels.length}>{pending ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />} Add</Button>
        <p className="text-xs text-faint">They need a Brazework account with their {domain} email. You can add admins only below your own level, and view-only people at your level or below.</p>
      </div>
      <Status state={state} />
    </form>
  );
}

function AddUnitForm({ domain, rows }: { domain: string; rows: ScopeRow[] }) {
  const [state, action, pending] = useActionState(addUnit, idle);
  const colleges = collegesForDepartments(rows);
  const campus = canAddCollege(rows);
  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-3" aria-label="Add a college or department">
      <input type="hidden" name="domain" value={domain} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Field label="Name"><input name="name" required maxLength={120} placeholder={campus ? "College of Engineering" : "Mechanical Engineering"} autoComplete="off" className={inputCls} /></Field>
        <Field label="Goes under">
          <select name="parent" className={inputCls}>
            {campus && <option value="campus">The campus (a new college)</option>}
            {colleges.map((c) => <option key={c.id} value={c.id ?? ""}>{c.label} (a new department)</option>)}
          </select>
        </Field>
      </div>
      <Button type="submit" disabled={pending} className="self-start">{pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Add</Button>
      <Status state={state} />
    </form>
  );
}

function Placement({ items, rows }: { items: Placeable[]; rows: ScopeRow[] }) {
  const levels = placementLevels(rows);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<CampusState>(idle);
  if (!items.length) return <p className="text-sm text-muted">No verified clubs or classes to place yet.</p>;
  return (
    <>
      <ul className="flex flex-col divide-y divide-line">
        {items.map((it) => (
          <li key={`${it.kind}-${it.id}`} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
            <span className="min-w-0">
              <span className="font-medium">{it.name}</span>
              <span className="ml-2 text-xs text-muted">{it.kind === "club" ? "Club" : `Class${it.detail ? ` · ${it.detail}` : ""}`}</span>
            </span>
            <select aria-label={`Where ${it.name} sits`} disabled={pending} defaultValue={it.unit_id ?? "campus"} className={cn(inputCls, "h-9 w-auto max-w-[18rem]")}
              onChange={(e) => { const to = e.target.value === "campus" ? null : e.target.value; start(async () => setMsg(await placeItem(it.kind, it.id, to))); }}>
              {!levels.some((l) => l.id === null) && it.unit_id === null && <option value="campus">Campus (not placed)</option>}
              {levels.map((l) => <option key={l.id ?? "campus"} value={l.id ?? "campus"}>{l.id === null ? "Campus (not placed)" : l.label}</option>)}
            </select>
          </li>
        ))}
      </ul>
      <Status state={msg} />
    </>
  );
}

export function CampusAdmins({ domain, rows, staff, items, me }: { domain: string; rows: ScopeRow[]; staff: StaffRow[]; items: Placeable[]; me: string }) {
  const tree = scopeTree(rows);
  const anyAdmin = rows.some((r) => r.my_role === "admin");
  const canShape = canAddCollege(rows) || collegesForDepartments(rows).length > 0;
  // Removing a unit takes admin rights above it (the database checks again; a refusal shows inline).
  const removable = new Set(removableUnits(rows));
  return (
    <div className="flex flex-col gap-6">
      <ul className="flex flex-col gap-3">{tree.map((u) => <UnitCard key={u.id ?? "campus"} domain={domain} unit={u} staff={staff} me={me} removable={removable} />)}</ul>
      {!rows.some((r) => r.kind !== "campus") && canAddCollege(rows) && (
        <p className="flex items-start gap-2 text-sm text-muted"><Building2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> Add your colleges, then give each dean&apos;s office its own admins. Each college sees only its own clubs, classes and students.</p>
      )}
      {anyAdmin && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section aria-labelledby="add-person-h"><h3 id="add-person-h" className="mb-3 text-sm font-semibold">Add someone</h3><AddPersonForm domain={domain} rows={rows} /></section>
          {canShape && <section aria-labelledby="add-unit-h"><h3 id="add-unit-h" className="mb-3 text-sm font-semibold">Add a college or department</h3><AddUnitForm domain={domain} rows={rows} /></section>}
        </div>
      )}
      {anyAdmin && (
        <section aria-labelledby="placement-h">
          <h3 id="placement-h" className="mb-1 text-sm font-semibold">Where clubs and classes sit</h3>
          <p className="mb-3 text-xs text-faint">A college&apos;s admins see what&apos;s placed in it and its departments. Anything not placed is seen by campus admins only.</p>
          <Placement items={items} rows={rows} />
        </section>
      )}
    </div>
  );
}
