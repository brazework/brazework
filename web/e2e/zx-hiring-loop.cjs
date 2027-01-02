// The hiring loop (supabase/hiring-loop.sql), start to end:
// 1. A company posts a practice problem, free. A builder takes it on in one tap, works in a project of their own, and sends a
//    link that shows it works. The company's engineer signs what they saw, and it's on the builder's Home.
// 2. A company says what it needs, meets someone whose signed work shows it, and both say it led to a job. Only then is it a
//    hire on the company's page. One side saying so isn't enough. The company then says which agreed fee it is.
const { execSync } = require("child_process");
const { step, browser, as, go, hydrated, summary } = require("./lib.cjs");
const psql = (sql) => execSync(`docker exec -i ${process.env.E2E_STACK || "forge-e2e"}-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();
const pad = (n) => String(n).padStart(2, "0");

(async () => {
  const title = `Start in under two seconds ${Date.now() % 100000}`, needTitle = `Loop ${Date.now() % 100000}`;
  // One open problem at a time is free, so any other from Acme is set aside while this runs.
  const org = psql("select id from public.organizations where name = 'Acme Aerospace'");
  const aside = psql(`select coalesce(string_agg(quote_literal(id), ','), '') from public.challenges where org_id = '${org}' and status = 'open' and sponsorship = 'unpaid'`);
  if (aside) psql(`update public.challenges set status = 'closed' where id in (${aside})`);
  const b = await browser(), cara = await as(b, "cara@forge.test"), ben = await as(b, "ben@forge.test");
  let url = "";
  await step("a company posts a practice problem, free, and says it won't use the answers", async () => {
    await go(cara, "/challenges/new");
    await hydrated(cara.locator("#challenge-title"));
    await cara.fill("#challenge-title", title);
    await cara.fill("#challenge-brief", "Our telemetry service takes nine seconds to start. It works when five cold starts in a row are under two.");
    const d = new Date(Date.now() + 9 * 864e5);
    await cara.fill("#challenge-deadline", `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T17:00`);
    await cara.getByLabel(/This is practice, not free work/).check();
    await cara.getByRole("button", { name: "Save draft" }).click();
    await cara.waitForURL((u) => /^\/challenges\/(?!new$)[^/]+$/.test(u.pathname), { timeout: 20000 });
    url = new URL(cara.url()).pathname;
    await cara.getByRole("button", { name: "Post it, free" }).click();
    await cara.getByRole("button", { name: "Close this problem" }).waitFor({ timeout: 20000 });
    const said = await cara.locator("main").getByText(/sponsor/i).filter({ visible: true }).allInnerTexts();
    if (said.length) throw new Error(`a free problem talks about sponsoring: ${said}`);
  }, cara);
  await step("a builder takes it on in one tap and lands in a project of their own", async () => {
    await go(ben, url);
    const on = ben.getByRole("button", { name: "Take it on" });
    await hydrated(on); await on.click();
    await ben.waitForURL(/\/projects\/[^/]+$/, { timeout: 30000 });
    await ben.getByRole("heading", { name: title }).first().waitFor({ timeout: 20000 });
  }, ben);
  await step("they send a link that shows it, and the company hears", async () => {
    await go(ben, url);
    const what = ben.getByLabel("What works now");
    await hydrated(what); await what.fill("Cold start is down from 9 seconds to 1.6");
    await ben.getByLabel(/A link that shows it/).fill("https://github.com/example/telemetry/pull/12");
    await ben.getByRole("button", { name: "Send it to Acme Aerospace" }).click();
    await ben.getByText("You'll hear when their engineer signs").waitFor({ timeout: 20000 });
    await go(cara, "/notifications");
    await cara.getByText(/solved your problem/).first().waitFor({ timeout: 20000 });
  }, ben);
  await step("the company's engineer signs what they saw, and the builder's Home says so", async () => {
    await go(cara, url);
    const saw = cara.getByRole("button", { name: "I saw it work" });
    await hydrated(saw); await saw.click();
    await cara.getByLabel(/What you saw it do/).fill("I ran it on our staging service. Five cold starts, all under two seconds.");
    await cara.getByLabel(/Your role/).fill("Staff engineer");
    await cara.getByRole("button", { name: "Sign it" }).click();
    await cara.getByText(/Signed by Cara/).first().waitFor({ timeout: 20000 });
    await go(ben, "/feed");
    await ben.getByRole("region", { name: "New on your work" }).getByText("Cold start is down from 9 seconds to 1.6").waitFor({ timeout: 20000 });
  }, cara);
  await step("closing it is one step, with no winners to pick", async () => {
    await go(cara, url);
    const close = cara.getByRole("button", { name: "Close this problem" });
    cara.once("dialog", (d) => d.accept());
    await hydrated(close); await close.click();
    for (let i = 0; i < 40 && psql(`select status from public.challenges where id = '${url.split("/").pop()}'`) !== "closed"; i++) await cara.waitForTimeout(250);
    if (psql(`select status from public.challenges where id = '${url.split("/").pop()}'`) !== "closed") throw new Error("still open");
  }, cara);

  await step("a hire is a hire only when both sides say so", async () => {
    const [need, ask] = [crypto.randomUUID(), crypto.randomUUID()];
    const uid = (e) => psql(`select id from auth.users where email = '${e}'`);
    psql(`insert into public.hire_terms (org_id, agreed_name, agreed_role, fee_first, fee_experienced, lines) values ('${org}', 'Cara', 'Head of test', 3000, 5000, '["Meeting people is free."]') on conflict (org_id) do nothing;
      insert into public.company_needs (id, org_id, created_by, title, working_on, field, needs) values ('${need}', '${org}', '${uid("cara@forge.test")}', '${needTitle}', 'Moving forty services to one deploy pipeline.', 'software', '["Deploy pipeline"]');
      insert into public.match_asks (id, need_id, uid, asked_by, state, results, company_says) values ('${ask}', '${need}', '${uid("ben@forge.test")}', '${uid("cara@forge.test")}', 'yes', (select jsonb_build_array(id) from public.milestones where status = 'verified' limit 1), 'hired');`);
    await go(cara, "/org");
    if (await cara.getByText(`for ${needTitle}`).count()) throw new Error("one side saying so made it a hire");
    psql(`update public.match_asks set person_says = 'hired' where id = '${ask}'`);
    await go(cara, "/org");
    const row = cara.getByRole("region", { name: "Hired through Brazework" }).getByRole("listitem").filter({ hasText: needTitle });
    await row.getByRole("link", { name: "Ben Cho" }).waitFor({ timeout: 20000 });
    // Which of the two agreed amounts it is, in one press, and the founders read the same number.
    const first = row.getByRole("button", { name: /Internship or first job, \$3,000/ });
    await hydrated(first); await first.click();
    await row.getByText("$3,000. We'll send the invoice").waitFor({ timeout: 20000 });
    await cara.getByText(/Your hiring fee: \$3,000 or \$5,000, agreed by/).waitFor();
    if (psql(`select fee || ' ' || level from public.hires where ask_id = '${ask}'`) !== "3000 first") throw new Error("the fee wasn't kept");
    psql(`delete from public.hires where ask_id = '${ask}'; delete from public.company_needs where id = '${need}'; delete from public.hire_terms where agreed_role = 'Head of test'`);
  }, cara);
  if (aside) psql(`update public.challenges set status = 'open' where id in (${aside})`);
  await b.close();
  summary();
})();
