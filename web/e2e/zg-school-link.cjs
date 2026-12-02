// A club's link to its university (FIX-237, supabase/school-link-email.sql):
// 1. Starting a club, "This club operates under a university" sends the ask with the club; from an
//    address that isn't at the school, the club is still made and Manage → School says why.
// 2. In Manage → School, an officer signed in with a personal address is told to use their school
//    email and can't send; signed in with their confirmed school address, they can.
// 3. The reviewer (a Brazework admin, until the school has its account) sees which officers' school
//    addresses back the ask, and verifies it.
// 4. The club shows "<school> club" on its page and on its card in Clubs (BRA-7).
// 5. A student at the school finds it under Clubs in the sidebar (school-first, 2026-11-26): Your
//    school lists its verified clubs, and says the school isn't on Brazework yet.
// 6. The daily school-reminder job (BRA-7) needs its secret; a dry run only counts.
// Ben's sign-in email is switched to a school address for part of this and always put back.
const { execSync } = require("child_process");
const { BASE, step, browser, as, go, summary } = require("./lib.cjs");

// The stack this run uses (E2E_STACK, as zr-school-portal.cjs): a separately named stack must never
// change the shared one's members.
const psql = (sql) => execSync(`docker exec -i ${process.env.E2E_STACK || "forge-e2e"}-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();
const setBen = (addr) => psql(`update auth.users set email = '${addr}', email_confirmed_at = now() where id = (select id from auth.users where email in ('ben@forge.test', 'ben@hartford.edu'))`);
const SCHOOL = "University of Hartford";

(async () => {
  const b = await browser();
  const maya = await as(b, "maya@forge.test");
  let ben = await as(b, "ben@forge.test");
  try {
    await step("starting a club under a university from a personal address: the club is made, and School says why", async () => {
      const name = `Hartford Baja ${Date.now() % 100000}`;
      await go(maya, "/communities?tab=create");
      await maya.locator('input[name="name"]').fill(name);
      await maya.locator('textarea[name="about"]').fill("We build an off-road car for Baja SAE.");
      await maya.getByText("This club operates under a university").click();
      await maya.locator('input[name="schoolName"]').fill(SCHOOL);
      await maya.locator('input[name="schoolWebsite"]').fill("https://hartford.edu");
      await maya.locator('input[name="schoolEvidence"]').fill("https://hartford.edu/clubs/baja");
      await maya.getByText(/The request goes from an @hartford\.edu email/).waitFor({ timeout: 5000 });
      await maya.getByRole("button", { name: "Create community" }).click();
      await maya.waitForURL(/\/manage\?tab=school/, { timeout: 20000 });
      await maya.getByText(/Your club is created, but the school request wasn't sent\. Ask from your @hartford\.edu email/).waitFor({ timeout: 10000 });
      const left = psql(`select count(*) from public.club_school_links l join public.communities c on c.id = l.community_id where c.name = '${name}'`);
      if (left !== "0") throw new Error("a request was sent from an address that isn't at the school");
    }, maya);

    await step("Manage → School: a personal address can't send it; the officer's school address can", async () => {
      await go(ben, "/c/rkt/manage?tab=school");
      await ben.locator('input[placeholder="University of Hartford"]').fill(SCHOOL);
      await ben.getByLabel("School website").fill("https://www.hartford.edu");
      await ben.getByLabel(/Proof the club is part of the school/).fill("https://hartford.edu/clubs/rocketry");
      await ben.getByRole("note").filter({ hasText: "@hartford.edu" }).waitFor({ timeout: 5000 });
      if (!(await ben.getByRole("button", { name: "Ask to be verified" }).isDisabled())) throw new Error("the ask can be sent from a personal address");
      // A member who changes their email signs in with it; their session then carries the new address.
      setBen("ben@hartford.edu");
      await ben.context().close();
      ben = await as(b, "ben@hartford.edu");
      await go(ben, "/c/rkt/manage?tab=school");
      await ben.locator('input[placeholder="University of Hartford"]').fill(SCHOOL);
      await ben.getByLabel("School website").fill("https://www.hartford.edu");
      await ben.getByLabel(/Proof the club is part of the school/).fill("https://hartford.edu/clubs/rocketry");
      await ben.getByText(/Sent from your confirmed address, ben@hartford\.edu/).waitFor({ timeout: 5000 });
      await ben.getByRole("button", { name: "Ask to be verified" }).click();
      await ben.getByText(/Waiting for review: University of Hartford/).waitFor({ timeout: 15000 });
      const row = psql("select status || '|' || requester_email from public.club_school_links where community_id = 'rkt'");
      if (row !== "pending|ben@hartford.edu") throw new Error("the request: " + row);
    }, ben);

    await step("the reviewer sees the officers with a confirmed school address, and verifies the club", async () => {
      await go(maya, "/admin");
      const ask = maya.locator("div").filter({ hasText: "Rocketry Club" }).filter({ hasText: "1 officer with a confirmed @hartford.edu address" }).last();
      await ask.waitFor({ timeout: 15000 });
      if (!(await ask.getByText(/ben@hartford\.edu · sent the request/).isVisible())) throw new Error("the reviewer can't see who sent it");
      await maya.locator("div").filter({ hasText: "Rocketry Club" }).filter({ has: maya.getByRole("button", { name: "Verify" }) }).last().getByRole("button", { name: "Verify" }).click();
      await new Promise((r) => setTimeout(r, 1500));
      if (psql("select status from public.club_school_links where community_id = 'rkt'") !== "verified") throw new Error("the club wasn't verified");
    }, maya);

    await step("the club shows its university, on its page and its card in Clubs", async () => {
      await go(ben, "/c/rkt");
      await ben.getByText(`${SCHOOL} club`, { exact: true }).first().waitFor({ timeout: 15000 });
      await go(ben, "/communities");
      await ben.locator("article, li, div").filter({ hasText: "Rocketry Club" }).getByText(`${SCHOOL} club`, { exact: true }).first().waitFor({ timeout: 15000 });
    }, ben);

    await step("Your school: the sidebar names it under Clubs, and its page lists the verified club and what's coming", async () => {
      // The domain may already be listed with no name (a confirmed student's sign-up lists it, school-portal.sql).
      psql("insert into public.school_domains (domain, school) values ('hartford.edu', 'University of Hartford') on conflict (domain) do update set school = excluded.school");
      await go(ben, "/feed");
      const row = ben.getByTestId("sidebar-school");
      await row.getByText(SCHOOL).waitFor({ timeout: 15000 });
      await row.click();
      await ben.waitForURL(/\/school$/, { timeout: 15000 });
      await ben.getByRole("heading", { level: 1, name: SCHOOL }).waitFor({ timeout: 15000 });
      // In the verified clubs list (his own record's chart may link the club too).
      await ben.getByRole("list", { name: "Verified clubs" }).getByRole("link", { name: /Rocketry Club/ }).waitFor();
      await ben.getByText(`${SCHOOL} isn't on Brazework yet`).waitFor();
      await ben.getByRole("link", { name: /What schools get/ }).waitFor();
      await ben.getByText("Work your professor signs").waitFor();
      if (await ben.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error("the page overflows sideways");
    }, ben);

    await step("the daily school-reminder job needs its secret, and a dry run only counts (BRA-7)", async () => {
      const no = await fetch(`${BASE}/api/cron/school-reminders`);
      if (no.status !== 401) throw new Error(`without the secret: ${no.status}`);
      const r = await fetch(`${BASE}/api/cron/school-reminders?dry=1`, { headers: { Authorization: "Bearer cron_forge_e2e" } });
      const j = await r.json();
      if (!r.ok || !j.dry || typeof j.due !== "number" || j.sent !== 0) throw new Error("cron: " + JSON.stringify(j));
    });
  } finally {
    setBen("ben@forge.test");
    psql("delete from public.club_school_links where community_id = 'rkt'");
    psql("delete from public.school_domains where domain = 'hartford.edu'");
  }

  await b.close();
  summary();
})();
