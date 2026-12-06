import type { SupabaseClient } from "@supabase/supabase-js";
import { avatarSrc } from "@/lib/media";

export type Pics = Record<string, string | null>;

// Everyone's profile photo, by id, so a face shows wherever a person does (comments, cards, rosters,
// teams, Talent). Reads in batches of 150 ids; a person without a photo maps to null and gets initials.
// Before media.sql has run there's no avatar_path column, the reads fail, and everyone gets initials.
export async function photosOf(supabase: SupabaseClient, ids: (string | null | undefined)[]): Promise<Pics> {
  const unique = [...new Set(ids.filter((x): x is string => !!x))];
  if (!unique.length) return {};
  const batches = Array.from({ length: Math.ceil(unique.length / 150) }, (_, i) => unique.slice(i * 150, (i + 1) * 150));
  const rows = await Promise.all(batches.map((b) => supabase.from("profiles").select("id, avatar_path").in("id", b)));
  return Object.fromEntries(rows.flatMap(({ data, error }) => (error ? [] : ((data ?? []) as { id: string; avatar_path?: string | null }[]).map((p) => [p.id, avatarSrc(p)]))));
}
