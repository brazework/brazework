import { NextResponse } from "next/server";
import { introductionsOn } from "@/lib/introductions";
import { createAdminClient } from "@/lib/supabase/admin";

// Torch's follow-up on introductions (supabase/torch-introductions.sql): one quiet reminder in the app to whichever side owes an
// answer, a time, or how it went. Never after a no, and never twice. Vercel Cron calls it with "Authorization: Bearer $CRON_SECRET".
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (!secret) return NextResponse.json({ error: "Set CRON_SECRET to run the follow-ups." }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  // Off means off: no reminder points at an introduction nobody can open.
  if (!introductionsOn()) return NextResponse.json({ reminded: 0, off: true });
  const db = createAdminClient();
  if (!db) return NextResponse.json({ error: "Set SUPABASE_SERVICE_ROLE_KEY to run the follow-ups." }, { status: 503 });
  const { data, error } = await db.rpc("intro_follow_ups");
  return error ? NextResponse.json({ error: "Couldn't follow up." }, { status: 500 }) : NextResponse.json({ reminded: data ?? 0 });
}
