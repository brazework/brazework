"use client";
import { cn } from "@/lib/forge";
import { inputCls } from "@/components/ui";
import type { Level, ScopeRow } from "@/lib/school-scope";

// A college-or-department picker. Departments sit in their college's group, so an option reads
// "Mechanical Engineering" under "College of Engineering" instead of one long "College › Department"
// label that a narrow select cuts off. The campus, when offered, comes first on its own.
export function UnitOptions({ levels, rows, campusLabel = "Whole campus" }: { levels: Level[]; rows: ScopeRow[]; campusLabel?: string }) {
  const nameOf = (id: string | null) => rows.find((r) => r.id === id)?.name ?? "";
  const parentOf = (id: string | null) => rows.find((r) => r.id === id)?.parent_id ?? null;
  const groups = new Map<string, { title: string; items: Level[] }>();
  const loose: Level[] = [];
  for (const l of levels) {
    if (l.id === null) continue;
    const college = l.kind === "college" ? l.id : parentOf(l.id);
    if (!college) { loose.push(l); continue; }
    const g = groups.get(college) ?? { title: nameOf(college) || l.label, items: [] };
    g.items.push(l);
    groups.set(college, g);
  }
  return (
    <>
      {levels.some((l) => l.id === null) && <option value="campus">{campusLabel}</option>}
      {[...groups.values()].map((g) => (
        <optgroup key={g.title} label={g.title}>
          {g.items.map((l) => <option key={l.id} value={l.id ?? ""}>{nameOf(l.id) || l.label}</option>)}
        </optgroup>
      ))}
      {loose.map((l) => <option key={l.id} value={l.id ?? ""}>{nameOf(l.id) || l.label}</option>)}
    </>
  );
}

export const unitSelectCls = cn(inputCls, "h-10 w-full sm:h-9 sm:w-60 sm:text-[13px]");
