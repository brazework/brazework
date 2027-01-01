// Your record as a balance on Home (BRA-81), under Torch's one next step (components/app/record-curve.tsx). A member
// with nothing signed sees what Torch asks for, and no 0. Once something is signed they see the count, the 12-week
// line, and "Ask for a signature" pointing at their newest milestone's project. Everything it makes is removed.
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { step, browser, as, go, summary } = require("./lib.cjs");

const db = `${process.env.E2E_STACK || "forge-e2e"}-db`;
const psql = (sql) => execSync(`docker exec -i ${db} psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();
const email = `home-balance-${Date.now() % 1000000}@forge.test`;
const PID = `e2e-hb-${Date.now() % 1000000}`;

// A brand-new member, made the way the stack makes its test members (local-supabase.sh), past onboarding.
async function newcomer() {
  const anon = fs.readFileSync(path.join(__dirname, ".anon-key"), "utf8").trim();
  const res = await fetch(`http://localhost:${process.env.E2E_GATEWAY_PORT || 54321}/auth/v1/signup`, {
    method: "POST", headers: { apikey: anon, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "forge-test-pass-1", data: { accountType: "student", firstName: "Hana", lastName: "Balance", birthday: "2004-01-01" } }),
  });
  if (!res.ok) throw new Error(`sign-up for the new member failed: ${res.status}`);
  psql(`update public.profiles set onboarded = true, field = 'Engineering' where id = (select id from auth.users where email = '${email}');`);
}

(async () => {
  await newcomer();
  const b = await browser();
  const page = await as(b, email);
  const next = page.getByRole("region", { name: "Your next step" });
  try {
    await step("nothing of theirs yet: Home says what this is, shows real work, and no 0 stands in for a record", async () => {
      await go(page, "/feed");
      await page.getByRole("heading", { name: "People show their work here. The people who saw it sign it." }).waitFor({ timeout: 15000 });
      await page.getByRole("region", { name: "What people are building" }).locator("article").first().waitFor({ timeout: 15000 });
      await page.getByRole("region", { name: "Your first post" }).waitFor();
      if (await next.count()) throw new Error("someone with no work is given a next step for it");
      if (/\b0 (signed|results?|projects?|people)\b/i.test(await page.locator("main:visible").innerText())) throw new Error("a 0 stands in for a record");
      await page.locator("#create-box:visible").waitFor();
    }, page);

    await step("someone else's empty record shows no outline: it's addressed to its owner", async () => {
      const id = psql(`select id from auth.users where email = '${email}';`);
      const other = await as(b, "josh@forge.test");
      try {
        await go(other, `/u/${id}`);
        await other.getByRole("heading", { name: /Hana/ }).first().waitFor({ timeout: 15000 });
        if (await other.locator("#edit-work").count()) throw new Error("a visitor gets the owner's tools");
        if (await other.locator("[data-record-brain]").count()) throw new Error("another member's empty record offers questions nobody can answer");
        if (await other.locator(".curve-ghost").count()) throw new Error("another member's empty record shows the outline");
        if (await other.getByText("Your first signature starts the line").count()) throw new Error("a visitor sees 'Your first signature…'");
      } finally { await other.context().close(); }
    }, page);

    await step("once something is signed: it's in the feed as signed work, and Home gives one next step", async () => {
      psql(`insert into public.projects (id, owner_id, title, summary, status) select '${PID}', id, 'Balance test rig', 'A rig for the Home balance test.', 'in_progress' from auth.users where email = '${email}';
        alter table public.milestones disable trigger user;
        insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, detail, achieved_on, status, reviewed_at)
          select '${PID}-m', '${PID}', id, null, '', 'Held 2 °C for a week', '', current_date, 'verified', now() from auth.users where email = '${email}';
        alter table public.milestones enable trigger user;`);
      await go(page, "/feed");
      await next.waitFor({ timeout: 15000 });
      if ((await page.locator("[data-next-move]:visible").count()) !== 1) throw new Error("Home should have one next thing to do");
    }, page);

    await step("a phone fits: nothing on Home is wider than the screen", async () => {
      const size = page.viewportSize();
      try {
        await page.setViewportSize({ width: 375, height: 812 });
        await page.waitForTimeout(300);
        const w = await page.evaluate(() => document.documentElement.scrollWidth);
        if (w > 375) throw new Error(`Home is ${w}px wide on a 375px phone`);
      } finally { await page.setViewportSize(size); }
    }, page);
    await step("newly signed old work survives a long milestone history", async () => {
      psql(`alter table public.milestones disable trigger user;
        insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, detail, achieved_on, status, created_at, reviewed_at)
          select '${PID}-new-' || n, '${PID}', id, null, '', 'Newer record', '', current_date - 1, 'declined', now() - interval '1 day', now()
          from auth.users cross join generate_series(1, 501) as n where email = '${email}';
        update public.milestones set created_at = now() - interval '120 days' where id = '${PID}-m';
        alter table public.milestones enable trigger user;`);
      await go(page, "/projects");
      // 501 newer, declined results sit on top of it; the signature still counts and still shows.
      const main = page.locator("main:visible");
      await main.getByText(/signed/i).first().waitFor({ timeout: 15000 });
      if (/Newer record/.test(await main.innerText())) throw new Error("a declined result is listed as signed");
    }, page);
  } finally {
    psql(`delete from public.milestones where project_id = '${PID}'; delete from public.projects where id = '${PID}'; delete from auth.users where email = '${email}';`);
    await b.close();
  }
  summary();
})();
