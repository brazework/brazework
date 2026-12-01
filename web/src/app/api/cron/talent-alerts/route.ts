import { NextResponse } from "next/server";
import { mailer } from "@/lib/email";
import { env } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Person, VerifiedRow } from "@/lib/talent";
import { buildTalentAlert, freshFromRows, type SavedFilters } from "@/lib/talent-alert";

// The Friday alert for recruiters (supabase/talent-alerts.sql): for each saved search with its email
// on, the people who match it and had work signed in the last 7 days. No one new means no email. Each
// search is emailed at most once a week (talent_alert_sends). Vercel Cron calls this on Fridays at
// 14:00 UTC (web/vercel.json) with "Authorization: Bearer $CRON_SECRET". Without RESEND_API_KEY, or
// with ?dry=1, it only counts what it would send.
export const maxDuration = 300;

type Due = { search_id: string; uid: string; email: string; first_name: string; name: string; filters: SavedFilters };
type Rows = { org: { name: string; type: string }; rows: VerifiedRow[]; people: Person[] } | null;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (!secret) return NextResponse.json({ error: "Set CRON_SECRET to run the alerts." }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const db = createAdminClient();
  if (!db) return NextResponse.json({ error: "Set SUPABASE_SERVICE_ROLE_KEY to run the alerts." }, { status: 503 });

  const mail = mailer();
  const dry = !mail.enabled || new URL(req.url).searchParams.get("dry") === "1";
  const now = Date.now();
  const d = new Date(now); const day = (d.getUTCDay() + 6) % 7;
  const week = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10);

  const counts = { sent: 0, wouldSend: 0, quiet: 0, failed: 0 };
  // One read of the signed work per recruiter, whatever how many searches they saved.
  const byUser = new Map<string, Rows>();
  let after: string | null = null;
  for (let page = 0; page < 20; page++) {
    const { data, error } = await db.rpc("talent_alert_due", { p_after: after, p_limit: 200 });
    if (error) return NextResponse.json({ error: "Couldn't read the saved searches.", ...counts }, { status: 500 });
    const due = (data ?? []) as Due[];
    if (!due.length) break;
    for (const s of due) {
      const backed = s.filters?.level === "backed";
      const key = `${s.uid}:${backed}`;
      if (!byUser.has(key)) {
        const { data: rows } = await db.rpc("talent_rows_for", { p_uid: s.uid, p_backed: backed });
        byUser.set(key, (rows ?? null) as Rows);
      }
      const r = byUser.get(key);
      const matches = r ? freshFromRows(r.rows, r.people, s.filters ?? {}, now) : [];
      const email = r ? buildTalentAlert(s.first_name, r.org.name, s, matches, env.siteUrl) : null;
      if (!email) { counts.quiet++; continue; }
      if (dry) { counts.wouldSend++; continue; }
      const res = await mail.send({ to: s.email, ...email });
      if (res.ok) { counts.sent++; await db.from("talent_alert_sends").insert({ search_id: s.search_id, week, people: matches.length }); } else counts.failed++;
    }
    after = due[due.length - 1].search_id;
  }
  return NextResponse.json({ emailOn: mail.enabled, dry, week, ...counts });
}
