import { NextResponse } from "next/server";
import { sealKey } from "@/lib/seal";
import { sealDue } from "@/lib/seal-run";

// Once a day: seal any signature that was missed when it was made, and older ones from before seals (supabase/proof-seals.sql).
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (!secret) return NextResponse.json({ error: "Set CRON_SECRET to run this." }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  if (!sealKey()) return NextResponse.json({ error: "Set PROOF_SEAL_KEY to seal signatures." }, { status: 503 });
  return NextResponse.json(await sealDue(100));
}
