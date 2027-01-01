// Openings and asking a record (supabase/opportunities.sql):
// 1. A company's role isn't a job post (companies come to people instead: zu-matches.cjs). Ways forward link to their source.
// 2. Cara asks Ben's record something nothing signed answers. It says so, and Ben finds the question, never who asked.
const { execSync } = require("child_process");
const { step, browser, as, go, hydrated, summary } = require("./lib.cjs");

const psql = (sql) => execSync("docker exec -i forge-e2e-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA", { input: sql }).toString().trim();
const ben = psql("select id from auth.users where email = 'ben@forge.test'");
const org = psql("select o.id from public.organizations o join public.organization_admins a on a.org_id = o.id join auth.users u on u.id = a.uid where u.email = 'cara@forge.test' and o.type = 'company' and o.verification_status = 'verified' limit 1");

(async () => {
  const role = psql(`insert into public.roles (org_id, title, field, skills, created_by) select '${org}', 'Opportunity e2e tester', 'mechanical', '["Vibration test", "Titanium welding"]', id from auth.users where email = 'cara@forge.test' returning id`).split("\n")[0];
  const clean = () => psql(`delete from public.role_proofs where role_id = '${role}'; delete from public.roles where id = '${role}'; delete from public.record_questions where member_id = '${ben}'; delete from public.notifications where kind in ('proof_sent', 'proof_answered', 'record_asked')`);
  const b = await browser();
  try {
    const cara = await as(b, "cara@forge.test"), page = await as(b, "ben@forge.test");
    await step("a role isn't put up as a job post, and Openings has real ways forward with where they come from", async () => {
      // Nobody has answered it yet. It's still on the company page, so they can open it and close it.
      await go(cara, "/org");
      const mine = cara.locator(`a[href="/employers/roles/${role}"]`);
      await mine.getByText("Nobody yet").waitFor({ timeout: 20000 });
      await mine.click();
      await cara.getByRole("button", { name: /Close/ }).first().waitFor({ timeout: 20000 });
      await cara.getByRole("heading", { name: "Opportunity e2e tester" }).waitFor({ timeout: 20000 });
      if (await cara.getByRole("button", { name: "List this role" }).count()) throw new Error("a role can still be listed");
      await go(page, "/opportunities");
      await page.getByRole("heading", { name: "Opportunities", level: 1 }).waitFor({ timeout: 30000 });
      if (await page.getByText("Opportunity e2e tester").count()) throw new Error("a role shows as a job post");
      const site = page.getByRole("link", { name: /Read it on their site/ }).first();
      await site.waitFor({ timeout: 45000 });
      if (!/^https:\/\//.test(await site.getAttribute("href"))) throw new Error("it doesn't lead to its own site");
    }, page);

    await step("an opening starts a private build named for the role and the company", async () => {
      await go(page, "/opportunities");
      const start = page.getByRole("button", { name: "Build something for this" }).first();
      await start.waitFor({ timeout: 45000 }); await hydrated(start); await start.click();
      await page.waitForURL(/\/projects\/[^/]+#workspace/, { timeout: 45000 });
      const one = page.url().match(/projects\/([^#]+)/)[1];
      const [title, hidden] = psql(`select title || '|' || private from public.projects where id = '${one}'`).split("|");
      try {
        if (!/^For .+ at .+/.test(title) || !/^t/.test(hidden)) throw new Error(`the build is "${title}", private ${hidden}`);
      } finally { psql(`delete from public.projects where id = '${one}'`); }
    }, page);

    await step("a record says when nothing signed answers a question, and its owner hears what was asked, not by whom", async () => {
      await go(cara, `/u/${ben}`);
      const box = cara.getByRole("textbox", { name: "Your question" }).last();
      await hydrated(box); await box.fill("Have they welded titanium?"); await cara.keyboard.press("Enter");
      await cara.locator(".aw-a").getByText(/Nothing Ben has had signed answers that yet/).waitFor({ timeout: 45000 });
      await go(page, `/u/${ben}`);
      const asked = page.getByRole("region", { name: "Asked about your work, and not signed yet" });
      await asked.getByText("Have they welded titanium?").waitFor({ timeout: 20000 });
      if (/Cara|Acme/.test(await asked.innerText())) throw new Error("it says who asked");
      const no = asked.getByRole("button", { name: "Not for me" });
      await hydrated(no); await no.click();
      await asked.waitFor({ state: "detached", timeout: 20000 });
    }, page);

    await step("on a phone, the brain and the openings fit", async () => {
      const phone = await as(b, "ben@forge.test", { width: 390, height: 844 }, { isMobile: true, hasTouch: true });
      for (const at of [`/u/${ben}`, "/opportunities"]) {
        await go(phone, at);
        const wide = await phone.evaluate(() => document.scrollingElement.scrollWidth - innerWidth);
        if (wide > 1) throw new Error(`${at} scrolls sideways by ${wide}px`);
      }
      await phone.context().close();
    });
  } finally { clean(); await b.close(); }
  summary();
})();
