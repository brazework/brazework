import { NextResponse } from "next/server";
import { mailer } from "@/lib/email";
import { env } from "@/lib/env";
import { buildSchoolReminder, type ReminderStage } from "@/lib/school-requests";
import { createAdminClient } from "@/lib/supabase/admin";

// Club verification reminders (supabase/campus-admins-b.sql, Linear BRA-7): a request still waiting after
// a week goes to the dean's office of the college it's placed in (the campus admins, if no one placed
// it); after two weeks, to the campus admins. Each one is claimed in the database first, which also puts
// it in the app, so overlapping runs can't send it twice. Vercel Cron calls this once a day
// (web/vercel.json) with "Authorization: Bearer $CRON_SECRET". With ?dry=1 it only counts what's due;
// without RESEND_API_KEY it still sends the in-app reminders, and counts the emails it would have sent.
export const maxDuration = 300;

type Due = { community_id: string; stage: ReminderStage };
type To = { email: string; first_name: string; club: string; school_name: string; unit_name: string; days: number; requester: string };

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (!secret) return NextResponse.json({ error: "Set CRON_SECRET to run the reminders." }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const db = createAdminClient();
  if (!db) return NextResponse.json({ error: "Set SUPABASE_SERVICE_ROLE_KEY to run the reminders." }, { status: 503 });

  const mail = mailer();
  const dry = new URL(req.url).searchParams.get("dry") === "1";
  const { data, error } = await db.rpc("school_link_reminders_due", { p_limit: 500 });
  if (error) return NextResponse.json({ error: "Couldn't read the waiting requests." }, { status: 500 });
  const counts = { due: 0, claimed: 0, sent: 0, wouldSend: 0, failed: 0 };
  for (const d of (data ?? []) as Due[]) {
    counts.due++;
    if (dry) continue;
    const claim = await db.rpc("claim_school_link_reminder", { p_cid: d.community_id, p_stage: d.stage });
    if (claim.error) { counts.failed++; continue; }
    const to = (claim.data ?? []) as To[];
    if (to.length) counts.claimed++;
    for (const r of to) {
      if (!mail.enabled) { counts.wouldSend++; continue; }
      const res = await mail.send({ to: r.email, ...buildSchoolReminder({ stage: d.stage, firstName: r.first_name, club: r.club, school: r.school_name, where: r.unit_name, days: r.days, requester: r.requester, link: `${env.siteUrl}/school?tab=clubs#club-requests` }) });
      if (res.ok) counts.sent++; else counts.failed++;
    }
  }
  return NextResponse.json({ emailOn: mail.enabled, dry, ...counts });
}
