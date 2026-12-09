import { createHash, randomBytes } from "node:crypto";
import { mailer } from "@/lib/email";
import { env } from "@/lib/env";
import { friendlyError } from "@/lib/forge";
import { createAdminClient } from "@/lib/supabase/admin";
import type { getViewer } from "@/lib/supabase/server";
import { buildWorkCheckEmail, sentLine } from "@/lib/work-check";

// Sending a work check (supabase/work-checks.sql, Linear BRA-133), the way lib/vouch-ask.ts sends a
// vouch ask: the company admin's send_work_check() makes the check, unarmed; then the server makes the
// link, arms the check with its sha256 (arm_work_check, service role only, once) and emails the link to
// the applicant. The raw token exists only here and in the email, so the company never holds a link it
// could answer itself. If the email never goes out, the check is withdrawn, so it doesn't hold the
// applicant's one open check.

export type SendState = { ok: boolean; message: string };
type Viewer = Pick<Awaited<ReturnType<typeof getViewer>>, "supabase" | "user">;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const reason = (e: { message?: string; code?: string }) => (e.code === "P0001" || e.code === "42501" ? e.message ?? friendlyError(e) : friendlyError(e));

export async function sendWorkCheck({ supabase, user }: Viewer, orgId: string, email: string, role: string): Promise<SendState> {
  if (!user) return { ok: false, message: "Log in again." };
  const mail = mailer();
  const admin = createAdminClient();
  if (!mail.enabled || !admin) return { ok: false, message: "Email isn't available right now, so we can't send the check. Try again later." };

  const { data: id, error } = await supabase.rpc("send_work_check", { p_org: orgId, p_email: email, p_role: role });
  if (error || !id) return { ok: false, message: error ? reason(error) : "We couldn't send the check. Try again in a moment." };
  // Close a check whose link never went out. If even that fails, say so: it would hold the applicant's
  // one open check until it expires.
  const withdraw = async () => {
    const { error: e } = await supabase.rpc("withdraw_work_check", { p_id: id });
    if (e) console.error("work check: couldn't withdraw an unsent check", id, e.code);
    return !e;
  };
  const stuck = " It may show as Sent in your list: withdraw it there before you send again.";

  const token = randomBytes(32).toString("base64url");
  const { error: armError } = await admin.rpc("arm_work_check", { p_id: id, p_hash: hash(token) });
  if (armError) { const closed = await withdraw(); return { ok: false, message: `We couldn't send the check. Try again in a moment.${closed ? "" : stuck}` }; }

  const [{ data: org }, { data: row }] = await Promise.all([
    supabase.from("organizations").select("name").eq("id", orgId).maybeSingle(),
    supabase.rpc("org_work_check", { p_id: id }),
  ]);
  const addr = (row as { email?: string } | null)?.email ?? email.trim().toLowerCase();
  const sent = await mail.send({ to: addr, ...buildWorkCheckEmail({ company: org?.name ?? "", role: role.trim(), link: `${env.siteUrl}/check/${token}` }) });
  if (!sent.ok) {
    const closed = await withdraw();
    return { ok: false, message: `We couldn't send the email. Check the address and try again.${closed ? "" : stuck}` };
  }
  return { ok: true, message: sentLine(addr) };
}
