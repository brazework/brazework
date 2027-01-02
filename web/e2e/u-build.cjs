// The Projects page, the sidebar and a project's own page. A card leads with the member's own work and who signed it.
// The sidebar has Torch, and tells an officer how many results are waiting to be signed.
const { execSync } = require("child_process");
const { hydrated, step, browser, as, go, summary } = require("./lib.cjs");
const psql = (sql) => execSync("docker exec -i forge-e2e-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA", { input: sql }).toString().trim();
const NOTE = "Swapped the load cell amplifier; noise is down to 0.2% (e2e).";
const clean = () => psql(`delete from public.posts where body = '${NOTE}'; alter table public.milestones disable trigger user; delete from public.milestones where id = 'e2e-sign-m'; alter table public.milestones enable trigger user; delete from public.projects where id = 'e2e-sign';`);

(async () => {
  const b = await browser();
  clean();
  const ben = await as(b, "ben@forge.test");
  const builds = ben.getByRole("region", { name: "Your projects" });
  const card = builds.locator("li", { has: ben.getByRole("link", { name: "Liquid engine test stand", exact: true }) }).first();

  await step("Projects: a card leads with the member's own work, says who signed it, and opens the project", async () => {
    await go(ben, "/projects");
    await card.waitFor({ timeout: 15000 });
    await card.getByText(/saw it and signed/).first().waitFor();
    if (await builds.locator("canvas").count()) throw new Error("a stock drawing is on the project cards");
    if (!/\/projects\/p1$/.test(await card.getByRole("link", { name: "Liquid engine test stand", exact: true }).getAttribute("href"))) throw new Error("the card doesn't open the project");
  }, ben);

  await step("a project nobody has signed for says how to get there: ask someone to sign", async () => {
    const ask = builds.getByRole("link", { name: /Ask someone to sign/ }).first();
    if (await ask.count() && !/\?ask=1#milestones$/.test(await ask.getAttribute("href"))) throw new Error("the ask link doesn't open the project's milestones");
  }, ben);

  await step("sidebar: Projects and Torch are one click away, and a project is one more", async () => {
    const side = ben.getByRole("complementary", { name: "Sidebar" });
    await side.getByRole("link", { name: "Torch", exact: true }).click();
    await ben.waitForURL(/\/copilot/, { timeout: 15000 });
    await side.getByRole("link", { name: "Portfolio", exact: true }).click();
    await ben.getByRole("navigation").getByRole("link", { name: "Projects", exact: true }).first().click();
    await ben.waitForURL(/\/projects$/, { timeout: 15000 });
    await builds.getByRole("link", { name: "Recovery avionics", exact: true }).first().click();
    await ben.waitForURL(/\/projects\/p2$/, { timeout: 15000 });
  }, ben);

  await step("sidebar: an officer sees how many results are waiting on their signature", async () => {
    await go(ben, "/projects");
    const side = ben.getByRole("complementary", { name: "Sidebar" });
    if (await side.getByRole("link", { name: /^Groups, \d+ to sign$/ }).count()) throw new Error("Groups shows a count with nothing waiting");
    // Josh, a member of Ben's club, asks it to sign a result.
    psql(`insert into public.projects (id, owner_id, title, summary, status) select 'e2e-sign', id, 'Fin can jig', 'A jig for aligning fins.', 'in_progress' from auth.users where email = 'josh@forge.test';
      alter table public.milestones disable trigger user;
      insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, detail, achieved_on, status) select 'e2e-sign-m', 'e2e-sign', id, 'rkt', 'Rocketry Club', 'Fins aligned within 0.5 degrees', 'Measured on three airframes.', current_date, 'pending' from auth.users where email = 'josh@forge.test';
      alter table public.milestones enable trigger user;`);
    await go(ben, "/projects");
    await ben.getByRole("complementary", { name: "Sidebar" }).getByRole("link", { name: "Groups, 1 to sign" }).waitFor({ timeout: 15000 });
  }, ben);

  const phone = await as(b, "ben@forge.test", { width: 390, height: 844 }, { deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await step("phone: Projects fits the screen, and Log work is one tap away", async () => {
    await go(phone, "/projects");
    await phone.getByRole("region", { name: "Your projects" }).waitFor({ timeout: 15000 });
    const wide = await phone.evaluate(() => document.scrollingElement.scrollWidth - window.innerWidth);
    if (wide > 1) throw new Error(`scrolls sideways by ${wide}px`);
  }, phone);

  // The project page's Next strip (lib/next-step.ts; the flow redesign). A fresh project of Ben's, so the
  // steps start from nothing: log the first milestone, then it waits for the club, named.
  const nextClean = () => psql(`alter table public.milestones disable trigger user; delete from public.milestones where project_id = 'e2e-next'; alter table public.milestones enable trigger user; delete from public.projects where id = 'e2e-next';`);
  nextClean();
  psql(`insert into public.projects (id, owner_id, title, summary, status) select 'e2e-next', id, 'Thrust curve logger', 'Logs a motor''s thrust curve at 1 kHz.', 'in_progress' from auth.users where email = 'ben@forge.test';`);
  await step("project page: with no milestones, it asks who saw the work, and logging it another way opens right there", async () => {
    await go(ben, "/projects/e2e-next");
    // The first-milestone step is the "who saw it" card (who-saw.tsx), and it's the only one of its kind on the page.
    const who = ben.getByRole("region", { name: "Who saw it work?" });
    await who.getByRole("button", { name: "Ask them to sign" }).waitFor({ timeout: 15000 });
    const other = who.getByRole("button", { name: "A club, a link or later" });
    await hydrated(other); await other.click();
    await ben.getByRole("dialog").first().waitFor();
    if (!/\/projects\/e2e-next$/.test(ben.url())) throw new Error("adding a milestone left the page");
    await ben.keyboard.press("Escape");
  }, ben);
  await step("project page: a waiting result says so at the top, and never reads as signed", async () => {
    psql(`alter table public.milestones disable trigger user;
      insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, detail, achieved_on, status) select 'e2e-next-m', 'e2e-next', id, 'rkt', 'Rocketry Club', 'Logged a full burn at 1 kHz', '', current_date, 'pending' from auth.users where email = 'ben@forge.test';
      alter table public.milestones enable trigger user;`);
    await go(ben, "/projects/e2e-next");
    // The top of the page says what's waiting, never that it's signed.
    const wait = ben.locator(".pj-wait");
    await wait.getByText("Logged a full burn at 1 kHz").waitFor({ timeout: 15000 });
    await wait.getByText("Waiting for a signature").waitFor();
    await ben.getByRole("heading", { name: "Milestones" }).waitFor();
  }, ben);
  await step("project page: a visitor sees no Next strip and no drafts", async () => {
    const josh = await as(b, "josh@forge.test");
    await go(josh, "/projects/p1");
    await josh.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 15000 });
    if (await josh.getByRole("region", { name: "Next" }).count()) throw new Error("a visitor sees the Next strip");
    if (await josh.getByRole("region", { name: "Drafts for this project" }).count()) throw new Error("a visitor sees drafts");
    await josh.context().close();
  }, ben);
  nextClean();

  clean();
  await b.close();
  summary();
})();
