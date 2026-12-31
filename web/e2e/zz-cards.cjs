// Cards and logging anything. Ben drops a note into Log work and it becomes a project; he sends one piece of signed work to
// one person on a card; the link opens signed out, shows only what's public, and stops when he turns it off.
const { execSync } = require("child_process");
const { BASE, step, browser, as, go, hydrated, summary } = require("./lib.cjs");
const psql = (sql) => execSync("docker exec -i forge-e2e-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA", { input: sql }).toString().trim();
const ben = psql("select id from auth.users where email = 'ben@forge.test'");
const TITLE = "Cards e2e: spring rate rig";
const clean = () => psql(`delete from public.work_cards where owner_id = '${ben}'; delete from public.posts where body like '%${TITLE}%'; delete from public.projects where owner_id = '${ben}' and title like '${TITLE}%';`);

(async () => {
  clean();
  const b = await browser();
  try {
    const page = await as(b, "ben@forge.test", { width: 1400, height: 950 });
    await step("Log work takes a note and a file from any page, and saves both", async () => {
      await go(page, "/explore");
      const open = page.getByRole("button", { name: "Log work" }).first();
      await hydrated(open); await open.click();
      const form = page.locator(".la form.ab");
      await form.locator("textarea").first().fill(`${TITLE}\nMeasured 4.1 N/mm against a 5 kg weight.`);
      await form.locator('input[type="file"]').setInputFiles({ name: "rates.csv", mimeType: "text/csv", buffer: Buffer.from("mm,N\n1,4.1\n2,8.2\n") });
      await form.getByText("rates.csv").first().waitFor({ timeout: 15000 });
      // With several projects it asks instead of guessing.
      await form.locator('button[type="submit"]').click();
      await form.getByText("Pick the project this goes on", { exact: false }).waitFor();
      await form.getByLabel("Goes on").selectOption("new");
      await form.locator('button[type="submit"]').click();
      for (let i = 0; i < 60 && psql(`select count(*) from public.projects where owner_id = '${ben}' and title like '${TITLE}%'`) !== "1"; i++) await page.waitForTimeout(500);
      const id = psql(`select id from public.projects where owner_id = '${ben}' and title like '${TITLE}%'`);
      if (!id) throw new Error("no project was made");
      for (let i = 0; i < 40 && psql(`select count(*) from public.project_files where project_id = '${id}'`) !== "1"; i++) await page.waitForTimeout(500);
      if (psql(`select name from public.project_files where project_id = '${id}'`) !== "rates.csv") throw new Error("the file wasn't kept with it");
    }, page);

    let url = "";
    await step("a card: pick the work, write a line for one person, and get a link", async () => {
      await go(page, "/work/receipts");
      const pick = page.getByRole("button", { name: "Send Liquid engine test stand" });
      await hydrated(pick); await pick.click();
      await page.locator(".wx input:not([type=checkbox])").first().fill("Priya");
      await page.locator(".wx textarea").fill("You mentioned your test cell. This is the stand we fired.");
      await page.locator(".wx-make").click();
      const link = page.locator(".wx-link input");
      await link.waitFor({ timeout: 20000 });
      url = new URL(await link.inputValue()).pathname;
      if (!/^\/w\/[0-9a-f]{32}$/.test(url)) throw new Error("the link can be guessed: " + url);
    }, page);

    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), out = await ctx.newPage();
    await step("signed out on a phone: the work, who signed it and the line, and nothing private", async () => {
      await out.goto(BASE + url, { waitUntil: "networkidle" });
      await out.getByText("You mentioned your test cell.", { exact: false }).first().waitFor({ timeout: 15000 });
      await out.getByText(/saw it and signed/).first().waitFor();
      if ((await out.content()).includes("Private milestone")) throw new Error("private work is on the card's page");
      if (await out.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error("it scrolls sideways");
      if (!/noindex/.test(await out.evaluate(() => document.querySelector('meta[name="robots"]')?.content ?? ""))) throw new Error("a card for one person can be found by search engines");
    }, out);
    await step("turned off, the link shows nothing", async () => {
      psql(`select set_config('request.jwt.claim.sub', '${ben}', false); select public.turn_card('${url.slice(3)}', false);`);
      await out.goto(BASE + url, { waitUntil: "networkidle" });
      if (await out.getByText("You mentioned your test cell.", { exact: false }).count()) throw new Error("the card still opens");
    }, out);
    await step("no page errors", async () => { if (page.errs.length) throw new Error(page.errs[0]); });
  } finally { clean(); await b.close(); }
  summary();
})();
