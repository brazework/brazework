import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fitsOf, newFits, type Found, type OpenNeed } from "@/lib/torch-work";

// Torch looks again, once a day, for the work it has read (supabase/torch-work.sql): has a company started looking for this
// since? Words only, no model, and only for people who asked to be found. One quiet note in the app when there's something new.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (!secret) return NextResponse.json({ error: "Set CRON_SECRET to run the daily look." }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const db = createAdminClient();
  if (!db) return NextResponse.json({ error: "Set SUPABASE_SERVICE_ROLE_KEY to run the daily look." }, { status: 503 });
  const { data, error } = await db.rpc("torch_work_due", { p_limit: 300 });
  if (error) return NextResponse.json({ error: "Couldn't look." }, { status: 500 });
  let told = 0;
  for (const w of (data ?? []) as { project_id: string; title: string; found: Found; needs: OpenNeed[] }[]) {
    const before = w.found.fits ?? [], words = [w.title, w.found.writeup, ...(w.found.skills ?? []).map((s) => `${s.name}. ${s.quote}`), w.found.result?.title ?? ""].join(". ");
    const fresh = newFits(before, fitsOf(words, { needs: w.needs, open: [], ways: [] }));
    const { error: bad } = await db.rpc("torch_work_looked", { p_project: w.project_id, p_fits: [...fresh, ...before].slice(0, 4), p_new: fresh.length, p_first: fresh[0]?.by ?? "" });
    if (!bad && fresh.length) told++;
  }
  return NextResponse.json({ looked: (data ?? []).length, told });
}
