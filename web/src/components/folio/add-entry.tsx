"use client";
import { Download, Plus } from "lucide-react";
import type { Entry } from "@/lib/portfolio";

/** Opens Arrange (u/[id]/folio-editor.tsx) with a new job or school ready to fill in. */
export const ADD_ENTRY = "folio:add";
export function AddEntry({ kind, small = false }: { kind: Entry["kind"]; small?: boolean }) {
  const words = kind === "work" ? "Add a job or team" : "Add a school or course";
  return <button type="button" className={small ? "ac-more" : "ac-go"} aria-label={small ? words : undefined} onClick={() => window.dispatchEvent(new CustomEvent(ADD_ENTRY, { detail: kind }))}><Plus aria-hidden="true" /> {small ? "Add" : words}</button>;
}

/** Opens Arrange at "Bring in from LinkedIn or a résumé" (u/[id]/folio-editor.tsx). */
export const IMPORT_ENTRIES = "folio:import";
export function ImportEntries({ small = false }: { small?: boolean }) {
  const words = "Bring in from LinkedIn or a résumé";
  return <button type="button" className={small ? "ac-more" : "ac-go"} aria-label={small ? words : undefined} title={words} onClick={() => window.dispatchEvent(new CustomEvent(IMPORT_ENTRIES))}><Download aria-hidden="true" /> {small ? "Import" : words}</button>;
}
