// Capstone sponsors (supabase/capstone-sponsors.sql, Linear BRA-32).
// 1. A student names their class project's sponsor on the project page; a throwaway inbox is refused.
// 2. Logging a milestone queues the sponsor's email; the cron route needs CRON_SECRET and counts it.
// 3. The sponsor signs it off by link, signed out; the signature says sponsor and carries its trust
//    label; the link signed only its own milestone.
// 4. The sponsor follows the team signed out (/sponsor/<token>), never sees a milestone the student
//    keeps private, and stops the emails.
// 5. Talk to this team: the sponsor writes from the follow page; a student reads it and replies in
//    Brazework; the professor sees both; the sponsor's page never shows a student's address.
// 6. The class shows "Sponsors engaged"; the school's admin sees the company and counts only.
// The sends are claimed straight in the database with known links (as the cron does), because the
// real links only ever exist in the email.
const crypto = require("crypto"), { execSync } = require("child_process");
const { BASE, step, browser, as, go, summary } = require("./lib.cjs");

const DB = `${process.env.E2E_STACK || "forge-e2e"}-db`;
const psql = (sql) => execSync(`docker exec -i ${DB} psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();
const last = (out) => out.split("\n").pop();
const tok = () => { const t = crypto.randomBytes(32).toString("base64url"); return [t, crypto.createHash("sha256").update(t).digest("hex")]; };
const ben = psql("select id from auth.users where email = 'ben@forge.test'");
const maya = psql("select id from auth.users where email = 'maya@forge.test'");
const cara = psql("select id from auth.users where email = 'cara@forge.test'");
const run = Date.now().toString(36);
const cls = `cls-sponsor-${run}`, project = `pj-sponsor-${run}`, domain = `sponsor-${run}.edu`;
const title = `Sponsor e2e: balance within 0.5% (${run})`, title2 = `Sponsor e2e: tunnel run at 30 m/s (${run})`, title3 = `Sponsor e2e: supplier test under NDA (${run})`;
const [signTok, signHash] = tok(), [followTok, followHash] = tok();

(async () => {
  const b = await browser();

  await step("seed: a class, Maya teaching it, Ben's private group project in it", async () => {
    psql(`insert into public.school_domains (domain, school) values ('${domain}', 'Sponsor E2E University') on conflict do nothing;
      insert into public.communities (id, name, type, privacy, owner_id, school_domain, course, term)
      values ('${cls}', 'ME 410 · Capstone Design', 'class', 'approval', '${maya}', '${domain}', 'ME 410', 'Spring 2027');
      insert into public.community_members (community_id, uid, role) values ('${cls}', '${maya}', 'owner'), ('${cls}', '${ben}', 'member');
      insert into public.projects (id, owner_id, title, summary, community_id, private) values ('${project}', '${ben}', 'Wind tunnel balance ${run}', 'A six-axis balance.', '${cls}', true);`);
  });

  const page = await as(b, "ben@forge.test");
  await step("the student names the sponsor on the project page (a throwaway inbox is refused)", async () => {
    await go(page, `/projects/${project}`);
    const panel = page.locator("section", { has: page.getByText("Capstone sponsor", { exact: true }) });
    await panel.getByRole("button", { name: "Name the sponsor" }).click();
    await panel.getByLabel("Company").fill("Acme Robotics");
    await panel.getByLabel("Their emails (up to 5)").fill("sam@mailinator.com");
    await panel.getByRole("button", { name: "Save sponsor" }).click();
    await panel.getByText("can't follow the team").waitFor({ timeout: 15000 });
    await panel.getByLabel("Their emails (up to 5)").fill("Sam@Acme-Robotics.com\nlee.chen@gmail.com");
    await panel.getByRole("button", { name: "Save sponsor" }).click();
    await panel.getByText(/^Saved/).waitFor({ timeout: 15000 });
    const n = psql(`select string_agg(email, ',' order by email) from public.project_sponsor_contacts where project_id = '${project}'`);
    if (n !== "lee.chen@gmail.com,sam@acme-robotics.com") throw new Error("contacts: " + n);
    await go(page, `/projects/${project}`);
    await page.getByText("Acme Robotics", { exact: true }).first().waitFor({ timeout: 15000 });
  }, page);

  let update = "", sam = "";
  await step("logging milestones queues the sponsor's email; the cron needs its secret", async () => {
    psql(`select set_config('request.jwt.claim.sub', '${ben}', false);
      insert into public.milestones (project_id, community_id, title, detail, evidence, private) values
        ('${project}', '${cls}', '${title}', 'Calibrated with dead weights', 'https://example.com/cal', false),
        ('${project}', '${cls}', '${title2}', '', 'https://example.com/run', false),
        ('${project}', '${cls}', '${title3}', '', 'https://example.com/nda', true);`);
    update = psql(`select u.id from public.sponsor_updates u join public.milestones m on m.id = u.milestone_id where m.title = '${title}' and u.kind = 'logged'`);
    if (!update) throw new Error("no update queued");
    const no = await fetch(`${BASE}/api/cron/sponsors`);
    if (no.status !== 401 && no.status !== 503) throw new Error("cron without a secret: " + no.status);
    const r = await fetch(`${BASE}/api/cron/sponsors?dry=1`, { headers: { Authorization: `Bearer ${process.env.CRON_SECRET || "cron_forge_e2e"}` } });
    const j = await r.json();
    if (!r.ok || !j.dry || j.wouldSend < 4) throw new Error("cron: " + JSON.stringify(j));
    sam = psql(`select id from public.project_sponsor_contacts where project_id = '${project}' and email = 'sam@acme-robotics.com'`);
    const vid = last(psql(`set role service_role; select public.claim_sponsor_send(${update}, ${sam}, '${signHash}', '${followHash}');`));
    if (!(Number(vid) > 0)) throw new Error("claim: " + vid);
  });

  await step("the sponsor signs it off by link, signed out, with their trust label", async () => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/vouch/${signTok}`, { waitUntil: "networkidle" });
    await p.getByRole("heading", { name: title }).waitFor({ timeout: 15000 });
    await p.getByText("logged this on the capstone project you sponsor").waitFor();
    await p.getByLabel("Your name").fill("Sam Rivera");
    await p.getByLabel("Your role").fill("Engineering Manager");
    await p.getByLabel("What did you see them do?").fill("I was at the calibration and checked the readings against our reference loads.");
    await p.getByLabel("How do you know their work?").fill("Acme sponsors their capstone");
    await p.getByRole("button", { name: "Sign it", exact: true }).click();
    await p.getByText("Your signature is on their record").waitFor({ timeout: 15000 });
    const row = psql(`select status || '|' || reviewer_role || '|' || vouched_by from public.milestones where title = '${title}'`);
    if (row !== "verified|sponsor|Sam Rivera, Engineering Manager · acme-robotics.com (company not verified)") throw new Error("after signing: " + row);
    const other = psql(`select status from public.milestones where title = '${title2}'`);
    if (other !== "pending") throw new Error("the link signed another milestone: " + other);
    await ctx.close();
  });

  // Talk to this team: the sponsor writes from the follow page (no account); a student on the team reads
  // it on the project and replies; the professor sees it too. Never a student's address on the sponsor's page.
  const note = `Could the team demo the balance in our lab on Tuesday? (${run})`;
  await step("the sponsor writes to the team from the follow page, with no account", async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/sponsor/${followTok}#talk`, { waitUntil: "networkidle" });
    const form = p.getByRole("form", { name: "Write to the team" });
    await form.getByLabel("Your name").fill("Sam Rivera");
    await form.getByLabel(/Message to/).fill(note);
    await form.getByRole("button", { name: "Send to the team" }).click();
    await form.getByRole("status").getByText(/^Sent\./).waitFor({ timeout: 15000 });
    await p.getByRole("list", { name: "Messages with the team" }).getByText(note).waitFor({ timeout: 15000 });
    const width = await p.evaluate(() => document.documentElement.scrollWidth);
    if (width > 390) throw new Error(`the follow page scrolls sideways on a phone (${width}px)`);
    await ctx.close();
  });

  await step("a student on the team reads it on the project, is notified, and replies through Brazework", async () => {
    await go(page, "/notifications");
    await page.getByText("Sam Rivera from Acme Robotics wrote to the team").first().waitFor({ timeout: 15000 });
    await go(page, `/projects/${project}#sponsor`);
    const t = page.locator("#sponsor");
    await t.getByText(note).waitFor({ timeout: 15000 });
    await t.getByLabel("Reply to Acme Robotics").fill(`Tuesday at 3 works for us. (${run})`);
    await t.getByRole("button", { name: "Send reply" }).click();
    await t.getByRole("status").waitFor({ timeout: 15000 });
    await t.getByText(`Tuesday at 3 works for us. (${run})`).waitFor({ timeout: 15000 });
  }, page);

  await step("the professor sees the sponsor wrote, and the reply", async () => {
    const prof = await as(b, "maya@forge.test");
    try {
      await go(prof, "/notifications");
      await prof.getByText("Sam Rivera from Acme Robotics wrote to the team").first().waitFor({ timeout: 15000 });
      await go(prof, `/projects/${project}#sponsor`);
      const t = prof.locator("#sponsor");
      await t.getByText(note).waitFor({ timeout: 15000 });
      await t.getByText(`Tuesday at 3 works for us. (${run})`).waitFor();
    } finally { await prof.context().close(); }
  });

  await step("the sponsor sees the reply by the student's name, never their address", async () => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/sponsor/${followTok}`, { waitUntil: "networkidle" });
    await p.getByText(`Tuesday at 3 works for us. (${run})`).waitFor({ timeout: 15000 });
    const text = await p.locator("main").innerText();
    if (/@forge\.test/.test(text)) throw new Error("a student's address is on the sponsor's page");
    await ctx.close();
  });

  await step("the sponsor follows the team signed out, and stops the emails", async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/sponsor/${followTok}`, { waitUntil: "networkidle" });
    await p.getByRole("heading", { name: `Wind tunnel balance ${run}` }).waitFor({ timeout: 15000 });
    await p.getByText("Acme Robotics sponsors this capstone project").waitFor();
    await p.getByText(title, { exact: true }).waitFor();
    await p.getByText(title2, { exact: true }).waitFor();
    await p.getByText("Signed by you").waitFor();
    if (await p.getByText(title3).count()) throw new Error("the follow page shows a milestone the student keeps private");
    if (await p.getByText("example.com/cal").count()) throw new Error("the follow page shows evidence");
    const ref = await p.evaluate(() => document.querySelector('meta[name="referrer"]')?.getAttribute("content"));
    if (ref !== "no-referrer") throw new Error("referrer: " + ref);
    await p.getByRole("button", { name: "Stop these emails" }).click();
    await p.getByText("You won't get any more emails about this project").waitFor({ timeout: 15000 });
    if (psql(`select stopped_at is not null from public.project_sponsor_contacts where id = ${sam}`) !== "t") throw new Error("not stopped");
    await p.goto(`${BASE}/sponsor/${"x".repeat(43)}`, { waitUntil: "networkidle" });
    await p.getByText("This link isn't valid any more.").waitFor({ timeout: 10000 });
    await ctx.close();
  });

  await step("the class shows the sponsors engaged", async () => {
    await go(page, `/c/${cls}`);
    const s = page.locator("#sponsors");
    await s.getByText("Sponsors engaged").waitFor({ timeout: 15000 });
    await s.getByText("Acme Robotics").waitFor();
    await s.getByText("1 sponsored project · 1 signed by sponsors").waitFor();
  }, page);

  await step("the school's admin sees the company and counts, never the work", async () => {
    psql(`update auth.users set email = 'cara@${domain}', email_confirmed_at = now() where id = '${cara}';
      insert into public.forge_admins (uid) values ('${cara}') on conflict do nothing;`);
    const admin = await as(b, `cara@${domain}`);
    try {
      // Sponsors have their own tab on the portal (called Sponsors for the school's admins).
      await go(admin, "/school?tab=capstone");
      const s = admin.locator("#sponsors");
      await s.getByText("Acme Robotics").waitFor({ timeout: 20000 });
      await s.getByText("1 project in 1 class").waitFor();
      if (await s.getByText(title).count() || await s.getByText("Wind tunnel balance").count()) throw new Error("the school sees the work");
    } finally {
      psql(`delete from public.forge_admins where uid = '${cara}'; update auth.users set email = 'cara@forge.test' where id = '${cara}';`);
      await admin.context().close();
    }
  }, page);

  psql(`delete from public.projects where id = '${project}'; delete from public.communities where id = '${cls}';`);
  await b.close();
  summary();
})();
