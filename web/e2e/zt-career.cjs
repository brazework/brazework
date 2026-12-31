// The career engine (supabase/career.sql), start to end, with a plan already worked out (no AI here):
// 1. Ben sees what teams ask for beside his signed work, one thing to do this week, and a message to a team.
// 2. He copies it and says he sent it. Someone at the company, with no account, opens the link and asks to talk.
// 3. Ben's Opportunities and Home say who, and how to write back. His own look at the link never counts.
const { execSync } = require("child_process");
const { BASE, step, browser, as, go, hydrated, summary } = require("./lib.cjs");

const psql = (sql) => execSync(`docker exec -i ${process.env.E2E_DB || "forge-e2e-db"} psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();
const ben = psql("select id from auth.users where email = 'ben@forge.test'");

(async () => {
  const ms = psql(`select m.id from public.milestones m join public.projects p on p.id = m.project_id where m.owner_id = '${ben}' and m.status = 'verified' and not m.private and not p.private and m.title = 'Flight computer passed vibration test' limit 1`);
  const clean = () => psql(`delete from public.career_intros where uid = '${ben}' and company = 'Career E2E Motors'; delete from public.career_plans where uid = '${ben}'; delete from public.member_goals where uid = '${ben}' and target = 'career e2e'; delete from public.notifications where kind = 'intro_answered' and user_id = '${ben}';`);
  clean();
  psql(`update public.member_goals set status = 'dropped', closed_at = now() where uid = '${ben}' and status = 'active';
    insert into public.member_goals (uid, kind, target) values ('${ben}', 'internship', 'career e2e');
    insert into public.career_plans (uid, basis, plan, made_at, runs) values ('${ben}', 'v1|internship|career e2e|x', '${JSON.stringify({ asks: [{ ask: "Vibration testing", results: [ms], why: "It passed", source: { url: "https://motors.example/jobs", title: "Jobs" } }, { ask: "Building packs", results: [], why: "", source: null }], move: { title: "Run a pack through ten cycles", how: "Do it in the lab.", signer: "Your lab lead", ask: "Building packs" }, sources: [{ url: "https://motors.example/jobs", title: "Jobs" }] })}', now(), 1);
    insert into public.career_intros (uid, milestone_id, company, url, why, note) values ('${ben}', '${ms}', 'Career E2E Motors', 'https://motors.example/jobs', 'They shake parts.', 'My flight computer passed its vibration test.')`);
  const row = (col) => psql(`select ${col} from public.career_intros where uid = '${ben}' and company = 'Career E2E Motors'`);
  const b = await browser();
  try {
    const page = await as(b, "ben@forge.test", { width: 1440, height: 950 }, { permissions: ["clipboard-read", "clipboard-write"] });
    await step("the plan shows one thing to do, and what teams ask for beside signed work", async () => {
      await go(page, "/opportunities");
      await page.getByRole("heading", { name: "Run a pack through ten cycles" }).waitFor({ timeout: 20000 });
      await page.locator('[data-ask="shown"]').filter({ hasText: "Vibration testing" }).getByRole("link", { name: "Flight computer passed vibration test" }).waitFor();
      await page.locator('[data-ask="gap"]').filter({ hasText: "Building packs" }).getByText("This week's work would show it").waitFor();
    }, page);
    const letter = page.locator("[data-intro]").filter({ hasText: "Career E2E Motors" });
    await step("the member sends the message themselves, with a link to the signed work", async () => {
      const read = letter.getByRole("button", { name: /^Read the message/ });
      if (await read.isVisible().catch(() => false)) { await hydrated(read); await read.click(); }
      await letter.getByLabel("Your message").fill("My flight computer passed. Do you test yours this way?");
      const copy = letter.getByRole("button", { name: "Copy the message" }); await hydrated(copy); await copy.click();
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      if (!copied.startsWith("My flight computer passed. Do you") || !copied.includes(`/v/${ms}?for=${row("token")}`)) throw new Error(`copied: ${copied}`);
      if (row("state") !== "draft") throw new Error("counted as sent before they said so");
      await letter.getByRole("button", { name: "I sent it" }).click();
      await letter.getByRole("status").getByText("Sent, not opened yet").waitFor({ timeout: 20000 });
    }, page);
    const link = `/v/${ms}?for=${row("token")}`;
    await step("their own look at the link isn't counted", async () => {
      await go(page, link);
      await page.getByText("Your own visits aren't counted.").waitFor({ timeout: 20000 });
      if (row("opens") !== "0") throw new Error("counted their own look");
    }, page);
    const them = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    await step("someone at the company opens it on a phone and asks to talk, with no account", async () => {
      await go(them, link);
      await them.getByRole("heading", { name: "Want to talk to Ben?" }).waitFor({ timeout: 20000 });
      const yes = them.getByRole("button", { name: "Yes, let's talk" }); await hydrated(yes); await yes.click();
      await them.getByLabel("Your name").fill("Robin Vale"); await them.getByLabel("Your work email").fill("robin@motors.example");
      await them.getByLabel(/^A line for Ben/).fill("Come see our shaker table.");
      await them.getByRole("button", { name: "Send to Ben" }).click();
      await them.getByRole("status").getByText("Ben has your note").waitFor({ timeout: 20000 });
      if (row("opens || '|' || state || '|' || answer_email") !== "1|yes|robin@motors.example") throw new Error(row("opens || '|' || state || '|' || answer_email"));
      if (await them.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error("the page scrolls sideways");
    }, them);
    await step("a made-up link shows the proof and nothing about anyone else's message", async () => {
      await go(them, `/v/${ms}?for=00000000-0000-4000-8000-000000000000`);
      await them.getByRole("heading", { name: "Flight computer passed vibration test" }).waitFor({ timeout: 20000 });
      if (await them.getByText("Want to talk to Ben?").count()) throw new Error("answered a link that doesn't exist");
    }, them);
    await step("the member hears, on Opportunities, Home and Notifications", async () => {
      await go(page, "/opportunities");
      await letter.getByText("Robin Vale wants to talk").waitFor({ timeout: 20000 });
      await letter.getByText("Come see our shaker table.").waitFor(); await letter.getByRole("link", { name: "Write to robin@motors.example" }).waitFor();
      await go(page, "/feed");
      await page.locator("[data-next-move]").getByText("Robin Vale wants to talk").waitFor({ timeout: 20000 });
      await go(page, "/notifications");
      await page.getByText(/Career E2E Motors opened your work and wants to talk/).first().waitFor({ timeout: 20000 });
    }, page);
    await step("done is done, and it leads to getting it signed", async () => {
      await go(page, "/opportunities");
      const done = page.getByRole("button", { name: "I did it" }); await hydrated(done); await done.click();
      await page.getByRole("link", { name: "Log it and get it signed" }).waitFor({ timeout: 20000 });
    }, page);
    if (page.errs.length) throw new Error(page.errs.join("; "));
  } finally { clean(); await b.close(); }
  summary();
})();
