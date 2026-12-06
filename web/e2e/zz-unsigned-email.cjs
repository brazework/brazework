// The weekly "not signed yet" email (supabase/unsigned-reminder.sql, Linear BRA-115). Ben has a result
// he logged with "Just log it" a week ago and hasn't asked anyone about; Cara has none. The weekly job
// needs its secret, counts Ben (dry run), and with the app's local outbox on (BRAZEWORK_LOCAL_OUTBOX=1,
// E2E_OUTBOX naming the same file) emails Ben a link to that result's ask and nobody else. A second run
// the same week sends nothing. Ben's own switch in Settings → Email turns it off.
const fs = require("fs");
const { execSync } = require("child_process");
const { step, browser, as, go, summary } = require("./lib.cjs");

const STACK = process.env.E2E_STACK || "forge-e2e";
const BASE = process.env.E2E_BASE || "http://localhost:3200";
const OUTBOX = process.env.E2E_OUTBOX || "";
const psql = (sql) => execSync(`docker exec -i ${STACK}-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();
const ben = psql("select id from auth.users where email = 'ben@forge.test'");
const run = Date.now().toString(36);
const ms = `ms-unsigned-${run}`, title = `Injector cold flow, logged for later (${run})`;
const cron = (q = "") => fetch(`${BASE}/api/cron/unsigned${q}`, { headers: { Authorization: "Bearer cron_forge_e2e" } }).then((r) => r.json());
const outbox = () => (OUTBOX && fs.existsSync(OUTBOX) ? fs.readFileSync(OUTBOX, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);

(async () => {
  // Inserted directly, a week old, so it's due. Ben's other drafts are left alone; this one is ours.
  psql(`set session_replication_role = replica; insert into public.milestones (id, project_id, owner_id, title, status, created_at) values ('${ms}', 'p1', '${ben}', '${title}', 'draft', now() - interval '7 days'); delete from public.unsigned_reminder_sends; delete from public.email_prefs where user_id = '${ben}' and not weekly_digest;`);
  const b = await browser();
  const page = await as(b, "ben@forge.test");
  try {
    await step("the weekly job needs its secret, and counts Ben", async () => {
      const no = await fetch(`${BASE}/api/cron/unsigned`);
      if (no.status !== 401) throw new Error(`without the secret: ${no.status}`);
      const j = await cron("?dry=1");
      if (!j.dry || j.wouldSend < 1) throw new Error("dry run: " + JSON.stringify(j));
    });

    if (OUTBOX) {
      await step("Ben gets one email linking to the result's ask; Cara, with nothing waiting, gets none", async () => {
        const from = outbox().length;
        const j = await cron();
        if (j.sent < 1) throw new Error("sent: " + JSON.stringify(j));
        const mails = outbox().slice(from);
        const mine = mails.filter((m) => m.to === "ben@forge.test");
        if (mine.length !== 1) throw new Error(`Ben got ${mine.length} emails`);
        if (!/aren't signed yet|isn't signed yet/.test(mine[0].subject)) throw new Error(`subject: ${mine[0].subject}`);
        if (!mine[0].text.includes(`/projects/p1#milestone-${ms}`) && !mine[0].text.includes("more on your Ask page")) throw new Error("no link to the result's ask");
        if (mails.some((m) => m.to === "cara@forge.test")) throw new Error("Cara got one with nothing waiting");
        const again = await cron();
        if (again.sent !== 0) throw new Error("a second run the same week sent again: " + JSON.stringify(again));
      });
    }

    await step("Ben's own switch in Settings → Email turns it off", async () => {
      psql("delete from public.unsigned_reminder_sends");
      await go(page, "/settings#email");
      const sw = page.locator("#email-unsigned-weekly");
      await sw.waitFor({ timeout: 15000 });
      if (!(await sw.isChecked())) throw new Error("it isn't on by default");
      await sw.click();
      await page.getByText("The weekly not-signed-yet email is off.").waitFor({ timeout: 15000 });
      const j = await cron("?dry=1");
      const benOn = psql(`select coalesce((select unsigned_weekly from public.email_prefs where user_id = '${ben}'), true)`);
      if (benOn !== "f") throw new Error(`still on in the database (${benOn})`);
      if (j.wouldSend > 0 && psql(`select count(*) from public.unsigned_reminder_recipients(null, 500) where user_id = '${ben}'`) !== "0") throw new Error("Ben is still on the list");
      await page.locator("#email-unsigned-weekly").click();
      await page.getByText("We'll email you once a week").waitFor({ timeout: 15000 });
    }, page);
  } finally {
    psql(`delete from public.milestones where id = '${ms}'; delete from public.unsigned_reminder_sends;`);
  }
  await b.close();
  summary();
})();
