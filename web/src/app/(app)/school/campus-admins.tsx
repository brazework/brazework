"use client";
import { Building2, Check, Eye, Landmark, Layers, Loader2, Plus, ShieldCheck, UserPlus } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { Button, Field, inputCls } from "@/components/ui";
import { Properties, PropertyGroup } from "@/components/app/workspace";
import { cn } from "@/lib/forge";
import { addPerson, addUnit, placeItem, removePerson, removeUnit, type CampusState } from "@/lib/campus-admins";
import { canAddCollege, collegesForDepartments, grantableLevels, placementLevels, removableUnits, roleName, scopeTree, type ScopeRow, type ScopeUnit, type StaffRow } from "@/lib/school-scope";
import { submitWithoutReset } from "@/lib/submit";
import { UnitOptions, unitSelectCls } from "./unit-select";

// Admins and structure (supabase/campus-admins.sql, Linear BRA-7): the colleges and departments you can
// see, who runs each, and where classes and clubs sit. Each level sees only its own part of the school;
// the forms offer only what you're allowed to do (the database checks again).
// Drawn as the school's org chart in one box (campus, its colleges, their departments, each with its
// people), with the two forms in a side panel beside it, the way Linear lays out a page's properties.
export type Placeable = { kind: "club" | "class"; id: string; name: string; detail: string; unit_id: string | null };
const idle: CampusState = { ok: false, message: "" };
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function Status({ state }: { state: CampusState }) {
  if (!state.message) return <p role="status" className="min-h-5 text-[13px]" />;
  return <p role="status" className={cn("flex min-h-5 items-start gap-1.5 text-[13px]", state.ok ? "text-ok" : "text-danger")}>{state.ok && <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}{state.message}</p>;
}

// Ask before anything that can't be undone with one click.
function Confirm({ label, run }: { label: string; run: () => Promise<CampusState> }) {
  const [pending, start] = useTransition();
  const [sure, setSure] = useState(false);
  const [err, setErr] = useState("");
  if (!sure) return <button type="button" onClick={() => setSure(true)} className="rounded px-1 text-[12px] text-muted transition hover:text-danger">{label}</button>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-[12px]">
      <button type="button" disabled={pending} onClick={() => start(async () => { const r = await run(); if (!r.ok) setErr(r.message); else setSure(false); })} className="font-medium text-danger">{pending ? "Working…" : `${label}?`}</button>
      <button type="button" onClick={() => { setSure(false); setErr(""); }} className="text-muted hover:text-text">Keep</button>
      {err && <span role="alert" className="text-danger">{err}</span>}
    </span>
  );
}

const initials = (s: StaffRow) => (`${s.first_name[0] ?? ""}${s.last_name[0] ?? ""}`.trim() || s.email[0] || "?").toUpperCase();

function People({ domain, unit, staff, me, removable, onlyCampusAdmin }: { domain: string; unit: ScopeUnit; staff: StaffRow[]; me: string; removable: Set<string>; onlyCampusAdmin: boolean }) {
  // Whoever could have added them can remove them: view-only by an admin at this level, an admin by an
  // admin above it (campus admins only by Brazework). Anyone can step down, except the school's only
  // campus admin: nobody would be left who can add one back.
  const canRemove = (s: StaffRow) => s.uid === me
    ? !(unit.kind === "campus" && s.role === "admin" && onlyCampusAdmin)
    : s.role === "viewer" ? unit.my_role === "admin" : unit.id !== null && removable.has(unit.id);
  const here = staff.filter((s) => s.unit_id === unit.id);
  // A college is run by its dean's office; a department by its chair (BRA-48).
  if (!here.length) return <p className="mt-2 text-[12.5px] text-faint">No one here yet{unit.kind !== "campus" && unit.my_role === "admin" ? `. Add ${unit.kind === "department" ? "the department's chair" : "the dean's office"} with Add someone.` : "."}</p>;
  return (
    <ul className="mt-2.5 flex flex-col gap-2">
      {here.map((s) => (
        <li key={s.uid} className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full border border-line bg-surface-2 text-[11px] font-semibold text-text-2">{initials(s)}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13.5px] font-medium text-text">{`${s.first_name} ${s.last_name}`.trim() || s.email}{s.uid === me && <span className="ml-1.5 font-normal text-faint">you</span>}</span>
            <span className="block truncate text-[12px] text-muted">{s.email}</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className={cn("inline-flex items-center gap-1 rounded-md border px-1.5 text-[12px] leading-5", s.role === "admin" ? "border-line-strong text-text-2" : "border-line text-muted")}>
              {s.role === "admin" ? <ShieldCheck className="size-3" aria-hidden="true" /> : <Eye className="size-3" aria-hidden="true" />} {roleName(unit.kind, s.role)}
            </span>
            {canRemove(s) && <Confirm label={s.uid === me ? "Step down" : "Remove"} run={() => removePerson(domain, unit.id, s.uid)} />}
          </span>
        </li>
      ))}
    </ul>
  );
}

function UnitBlock({ domain, unit, staff, me, removable, onlyCampusAdmin, depth = 0 }: { domain: string; unit: ScopeUnit; staff: StaffRow[]; me: string; removable: Set<string>; onlyCampusAdmin: boolean; depth?: number }) {
  const Icon = unit.kind === "campus" ? Landmark : unit.kind === "college" ? Building2 : Layers;
  const title = unit.kind === "campus" ? "Whole campus" : unit.name;
  const what = unit.kind === "campus" ? "Campus admins see every college. Counts here are what isn't placed in a college yet." : unit.kind === "college" ? "College, with its departments" : "Department";
  return (
    <>
      <li className={cn("px-4 py-3.5", depth > 0 && "bg-surface-2/40 sm:pl-14")}>
        <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-text-2"><Icon className="size-4" /></span>
          <div className="min-w-0 flex-1 basis-48">
            <h3 className="truncate text-[14px] font-semibold text-text">{title}</h3>
            <p className="mt-0.5 text-[12px] text-muted">{what}</p>
          </div>
          <dl className="flex w-full flex-wrap gap-x-4 gap-y-1 pl-11 text-[12px] text-muted sm:w-auto sm:justify-end sm:pl-0">
            {[["Classes", unit.classes], ["Clubs", unit.clubs], ["Students", unit.students], ["Signed", unit.verified]].map(([k, v]) => (
              <div key={k as string} className="flex items-baseline gap-1"><dt>{k}</dt><dd className={cn("font-semibold tabular-nums", k === "Signed" && (v as number) > 0 ? "text-ok" : "text-text")}>{v as number}</dd></div>
            ))}
          </dl>
          {unit.id && removable.has(unit.id) && <span className="pl-10 sm:pl-0"><Confirm label="Remove" run={() => removeUnit(unit.id as string)} /></span>}
        </div>
        <div className="sm:pl-11"><People domain={domain} unit={unit} staff={staff} me={me} removable={removable} onlyCampusAdmin={onlyCampusAdmin} /></div>
      </li>
      {unit.children.map((c) => <UnitBlock key={c.id} domain={domain} unit={c} staff={staff} me={me} removable={removable} onlyCampusAdmin={onlyCampusAdmin} depth={depth + 1} />)}
    </>
  );
}

function AddPersonForm({ domain, rows }: { domain: string; rows: ScopeRow[] }) {
  const [state, action, pending] = useActionState(addPerson, idle);
  const [role, setRole] = useState<"admin" | "viewer">(grantableLevels(rows, "admin").length ? "admin" : "viewer");
  const levels = grantableLevels(rows, role);
  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-3" aria-label="Add someone">
      <input type="hidden" name="domain" value={domain} />
      <Field label="School email"><input name="email" type="email" required placeholder={`name@${domain}`} autoComplete="off" className={inputCls} /></Field>
      <div className="grid grid-cols-1 gap-3">
        <Field label="Role">
          <select name="role" value={role} onChange={(e) => setRole(e.target.value === "admin" ? "admin" : "viewer")} className={inputCls}>
            {grantableLevels(rows, "admin").length > 0 && <option value="admin">Admin</option>}
            <option value="viewer">View-only</option>
          </select>
        </Field>
        <Field label="Where">
          <select name="unit" className={inputCls} key={role}><UnitOptions levels={levels} rows={rows} /></select>
        </Field>
      </div>
      <p className="text-[12px] leading-relaxed text-faint">{role === "admin" ? "An admin runs that college or department: they add people below them and decide its club requests." : "View-only people see that part of the school and change nothing."} They need a Brazework account with their {domain} email.</p>
      <Button type="submit" disabled={pending || !levels.length} className="self-start">{pending ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />} Add</Button>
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
      <Field label="Name"><input name="name" required maxLength={120} placeholder={campus ? "College of Engineering" : "Mechanical Engineering"} autoComplete="off" className={inputCls} /></Field>
      <Field label="Goes under">
        <select name="parent" className={inputCls}>
          {campus && <option value="campus">The campus (a new college)</option>}
          {colleges.map((c) => <option key={c.id} value={c.id ?? ""}>{c.label} (a new department)</option>)}
        </select>
      </Field>
      <Button type="submit" variant="outline" disabled={pending} className="self-start">{pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Add</Button>
      <Status state={state} />
    </form>
  );
}

function Placement({ items, rows }: { items: Placeable[]; rows: ScopeRow[] }) {
  const levels = placementLevels(rows);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<CampusState>(idle);
  if (!items.length) return <p className="rounded-xl border border-line bg-surface px-4 py-4 text-[13px] text-muted shadow-[var(--shadow)]">No verified clubs or classes to place yet. Classes show here when faculty start them; clubs once they&apos;re verified.</p>;
  return (
    <>
      <ul aria-label="Where clubs and classes sit" className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow)]">
        {items.map((it) => (
          <li key={`${it.kind}-${it.id}`} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-medium text-text">{it.name.replace(/^[^·]+·\s*/, "") || it.name}</span>
              <span className="block truncate text-[12px] text-muted">{it.kind === "club" ? "Verified club" : `Class${it.detail ? ` · ${it.detail}` : ""}`}</span>
            </span>
            <select aria-label={`Where ${it.name} sits`} disabled={pending} defaultValue={it.unit_id ?? "campus"} className={unitSelectCls}
              onChange={(e) => { const to = e.target.value === "campus" ? null : e.target.value; start(async () => setMsg(await placeItem(it.kind, it.id, to))); }}>
              {!levels.some((l) => l.id === null) && it.unit_id === null && <option value="campus">Not placed yet</option>}
              <UnitOptions levels={levels} rows={rows} campusLabel="Not placed yet" />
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
  const onlyCampusAdmin = staff.filter((s) => s.unit_id === null && s.role === "admin").length <= 1;
  const units = rows.filter((r) => r.kind !== "campus").length;
  return (
    <div className="flex flex-col gap-8">
      <div className={cn("grid grid-cols-1 gap-6", anyAdmin && "lg:grid-cols-[minmax(0,1fr)_20rem]")}>
        <div className="flex min-w-0 flex-col gap-3">
          <ul aria-label="Colleges, departments and admins" className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow)]">
            {tree.map((u) => <UnitBlock key={u.id ?? "campus"} domain={domain} unit={u} staff={staff} me={me} removable={removable} onlyCampusAdmin={onlyCampusAdmin} />)}
          </ul>
          {!units && canAddCollege(rows) && (
            <p className="flex items-start gap-2 text-[13px] text-muted"><Building2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> Start by adding your colleges, then give each dean&apos;s office its own admins. Each college then sees only its own clubs, classes and students, and decides its own club requests.</p>
          )}
          {onlyCampusAdmin && staff.some((s) => s.uid === me && s.unit_id === null && s.role === "admin") && (
            <p className="text-[12px] text-faint">You&apos;re the only campus admin, so you can&apos;t step down. Ask Brazework to add another campus admin first.</p>
          )}
        </div>
        {anyAdmin && (
          <Properties label="Add to your school" className="self-start">
            <PropertyGroup title="Add someone"><AddPersonForm domain={domain} rows={rows} /></PropertyGroup>
            {canShape && <PropertyGroup title="Add a college or department"><AddUnitForm domain={domain} rows={rows} /></PropertyGroup>}
          </Properties>
        )}
      </div>
      {anyAdmin && (
        <section aria-labelledby="placement-h">
          <div className="mb-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <h3 id="placement-h" className="text-[14px] font-semibold text-text">Where clubs and classes sit</h3>
            <span className="text-[13px] text-muted">A college sees what&apos;s placed in it and its departments; anything not placed, only campus admins.</span>
          </div>
          <Placement items={items} rows={rows} />
        </section>
      )}
      <p className="text-[12px] text-faint">{plural(units, "college or department", "colleges and departments")} you can see. Brazework sets up campus admins; everyone else is added from here.</p>
    </div>
  );
}
