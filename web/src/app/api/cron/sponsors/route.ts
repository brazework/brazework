import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { mailer } from "@/lib/email";
import { env } from "@/lib/env";
import { buildSponsorUpdate } from "@/lib/sponsor-email";
import { createAdminClient } from "@/lib/supabase/admin";

// Capstone sponsors' emails (supabase/capstone-sponsors.sql, Linear BRA-32): each milestone a sponsored
// class project logs or gets signed, to each sponsor address that still wants them. A "logged" one that
// can still be signed carries a sign link: an ordinary ask to sign for that one milestone and that one
// address, made here (only its hash is stored). Every email carries its own follow link. Each send is
// claimed before emailing, so overlapping runs can't both send it; a failed send hands its claim back
// for the next run. Vercel Cron calls this hourly (web/vercel.json) with "Authorization: Bearer
// $CRON_SECRET". Without RESEND_API_KEY (or with ?dry=1) it only counts what it would send.
export const maxDuration = 300;

type Row = {
  update_id: number; contact_id: number; kind: "logged" | "signed"; email: string; company: string; project_id: string; project: string;
  class: string; term: string; member: string; team: string | null; title: string; signed_by: string | null; can_sign: boolean;
};
const sha = (t: string) => createHash("sha256").update(t).digest("hex");

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET ?? "";
  if (!secret) return NextResponse.json({ error: "Set CRON_SECRET to send sponsor emails." }, { status: 503 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const db = createAdminClient();
  if (!db) return NextResponse.json({ error: "Set SUPABASE_SERVICE_ROLE_KEY to send sponsor emails." }, { status: 503 });

  const mail = mailer();
  const dry = !mail.enabled || new URL(req.url).searchParams.get("dry") === "1";
  const { data, error } = await db.rpc("sponsor_sends_due", { p_limit: 500 });
  if (error) return NextResponse.json({ error: "Couldn't read what's due." }, { status: 500 });
  const counts = { sent: 0, withSignLink: 0, wouldSend: 0, skipped: 0, failed: 0 };
  for (const r of (data ?? []) as Row[]) {
    if (dry) { counts.wouldSend++; continue; }
    const follow = randomBytes(32).toString("base64url");
    const sign = r.can_sign ? randomBytes(32).toString("base64url") : null;
    const claim = await db.rpc("claim_sponsor_send", { p_update: r.update_id, p_contact: r.contact_id, p_token_hash: sign ? sha(sign) : null, p_link_hash: sha(follow) });
    if (claim.error || claim.data === null) { counts.skipped++; continue; }
    // 0: no ask was made (it was signed meanwhile, or they were already asked), so no sign link.
    const signLink = sign && Number(claim.data) > 0 ? `${env.siteUrl}/vouch/${sign}` : null;
    const res = await mail.send({
      to: r.email,
      ...buildSponsorUpdate({
        kind: r.kind, company: r.company, project: r.project, cls: r.class, term: r.term, member: r.member, title: r.title,
        signedBy: r.signed_by, sign: signLink, follow: `${env.siteUrl}/sponsor/${follow}`,
      }),
    });
    if (res.ok) { counts.sent++; if (signLink) counts.withSignLink++; }
    else { counts.failed++; await db.rpc("release_sponsor_send", { p_update: r.update_id, p_contact: r.contact_id, p_link_hash: sha(follow) }); }
  }
  return NextResponse.json({ emailOn: mail.enabled, dry, ...counts });
}
