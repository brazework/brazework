import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import { env } from "@/lib/env";
import type { PublicVerify } from "@/lib/verify-public";

// The verify page's data (supabase/verify-links.sql). Signed out on purpose: no cookies, the same answer for everyone.
// Read again on every visit, never kept: the page says "Checked live", and work made private or deleted, a withdrawn
// signature or proof added later has to show at once, whichever way it changed. One read a visit, shared by the page and
// its title.
export const verifyTag = (id: string) => `verify:${id}`;

export const loadVerify = cache(async (id: string): Promise<PublicVerify | null> => {
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id) || !env.supabaseUrl || !env.supabaseAnonKey) return null;
  const anon = createClient(env.supabaseUrl, env.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data } = await anon.rpc("public_verify", { p_id: id });
  return (data as PublicVerify | null) ?? null;
});
