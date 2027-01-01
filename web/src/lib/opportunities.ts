import { cache } from "react";
import { copilotEnabled } from "@/lib/copilot";
import { dbFeatures } from "@/lib/db-features";
import { loadRecordFacts } from "@/lib/record-facts";
import { MATCH_FORMAT, MATCH_SYSTEM, matchFingerprint, matchPrompt, orderRoles, parseMatches, wordMatch, type OpenRole, type RoleMatch } from "@/lib/role-match";
import { getViewer, type createClient } from "@/lib/supabase/server";
import { askTorchJson } from "@/lib/torch-json";

type DB = Awaited<ReturnType<typeof createClient>>;

/** The openings and what the member's signed work shows for each. `stale`: Torch hasn't read them as they are now,
 *  so what's here is either its last reading or matched by words. */
export async function readOpportunities(db: DB, uid: string) {
  if (!(await dbFeatures()).opportunities) return { on: false, facts: [], list: [], stale: false, print: "" };
  const [facts, { data: open }, { data: kept }] = await Promise.all([
    loadRecordFacts(db, uid), db.rpc("open_roles"), db.from("role_matches").select("fingerprint, matches").eq("uid", uid).maybeSingle(),
  ]);
  const roles = (open ?? []) as OpenRole[];
  const print = matchFingerprint(facts, roles);
  const saved = kept as { fingerprint: string; matches: RoleMatch[] } | null;
  const have = new Set(facts.map((f) => f.id));
  const by = new Map((saved?.matches ?? []).map((m) => [m.role, m]));
  const list = orderRoles(roles.map((role) => {
    const m = by.get(role.id);
    // A saved reading is used only while it still fits the opening, and never with a result that's gone since.
    const ok = m && m.needs.length === role.skills.length && m.needs.every((n, i) => n.need === role.skills[i] && n.results.every((id) => have.has(id)));
    return { role, match: ok ? m : wordMatch(facts, role) };
  }));
  return { on: true, facts, list, stale: !!facts.length && !!roles.length && saved?.fingerprint !== print, print };
}
export const myOpportunities = cache(async () => {
  const { supabase, user } = await getViewer();
  return user ? readOpportunities(supabase, user.id) : null;
});

/** Has Torch read the record against the openings, and keeps the result. False when there was nothing new or it couldn't. */
export async function matchNow(db: DB, uid: string, first: string): Promise<boolean> {
  const { on, facts, list, stale, print } = await readOpportunities(db, uid);
  if (!on || !stale || !(await copilotEnabled())) return false;
  const { data: may } = await db.rpc("take_role_match");
  if (!may) return false;
  const roles = list.map((x) => x.role);
  const raw = await askTorchJson({ system: MATCH_SYSTEM, user: matchPrompt(first, facts, roles), format: MATCH_FORMAT, max: 8000, timeout: 60_000 });
  const matches = raw ? parseMatches(raw, facts, roles) : null;
  if (!matches) return false;
  return !(await db.rpc("save_role_matches", { p_fingerprint: print, p_matches: matches })).error;
}
