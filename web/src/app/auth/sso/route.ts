import { NextResponse, type NextRequest } from "next/server";
import { callbackUrl, safeNext } from "@/lib/oauth";
import { createClient } from "@/lib/supabase/server";

// "Sign in with your school" (Brazework Courses, phase C): /auth/sso?school_email=you@school.edu&next=/school.
// Starts Supabase's SAML single sign-on for the school whose domain the email has (registered per
// school with the Supabase CLI: docs/single-sign-on.md), and comes back through /auth/callback like
// the other providers. A school that hasn't switched it on goes back to the login page with a note.
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const back = (code: string) => NextResponse.redirect(new URL(`/login?oauth=${code}`, request.nextUrl.origin), { status: 303 });
  const raw = (sp.get("school_email") ?? sp.get("domain") ?? "").trim().toLowerCase();
  const domain = raw.includes("@") ? raw.split("@").pop()! : raw;
  if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(domain)) return back("sso-domain");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithSSO({ domain, options: { redirectTo: callbackUrl(request.nextUrl.origin, safeNext(sp.get("next")), "login") } });
  if (error || !data?.url) return back("no-sso");
  return NextResponse.redirect(data.url, { status: 303 });
}
