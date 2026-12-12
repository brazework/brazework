import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { classRole } from "@/lib/signed-result";

// A school's public showcase (/showcase/<domain>, supabase/school-showcase.sql), signed out on purpose:
// the same answer for everyone, from public_school_showcase(), which returns only signed work that the
// student and the project both keep public, from the school's classes and verified clubs, and only for
// a school that runs Brazework. Not cached, so work made private or revoked leaves at once.

export type ShowcaseItem = {
  id: string; title: string; project: string; student: string;
  setting: string; term: string; kind: "class" | "club";
  signer: string; signer_role: string; signed_at: string | null;
  // "result" when the class's professor signed it at the end of the project (class-signoffs.sql, BRA-9).
  signoff?: string;
};
// A public class project whose plan its professor signed at the start (class-signoffs.sql, BRA-9): who,
// where, who signed and when, never the plan itself.
export type ShowcasePlan = { project: string; student: string; setting: string; term: string; signer: string; signed_at: string | null };
export type ShowcaseSetting = { name: string; term: string; kind: "class" | "club"; signed: number };
export type Showcase = {
  school: string; domain: string;
  signed: number; students: number; projects: number;
  settings: ShowcaseSetting[]; items: ShowcaseItem[];
  plans_signed?: number; plans?: ShowcasePlan[];
};

const DOMAIN = /^([a-z0-9-]+\.)+[a-z]{2,}$/;

export async function loadShowcase(raw: string): Promise<Showcase | null> {
  const domain = decodeURIComponent(raw).trim().toLowerCase();
  if (!DOMAIN.test(domain) || !env.supabaseUrl || !env.supabaseAnonKey) return null;
  const anon = createClient(env.supabaseUrl, env.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await anon.rpc("public_school_showcase", { p_domain: domain });
  if (error || !data) return null;
  const s = data as Showcase;
  return { ...s, settings: s.settings ?? [], items: s.items ?? [], plans: s.plans ?? [] };
}

/** How a signer reads under the work: "Faculty", "Club officer", or what they called themselves.
 *  `inClass`: signed in a class, where the professor's role is the class's owner or admin (BRA-146). */
export function signerRole(role: string, inClass = false): string {
  const r = role.trim().toLowerCase();
  const asClass = inClass ? classRole(r) : undefined;
  if (asClass) return asClass;
  if (r === "faculty" || r === "professor") return "Faculty";
  if (r === "officer" || r === "owner" || r === "admin") return "Club officer";
  return role ? role[0].toUpperCase() + role.slice(1) : "";
}
