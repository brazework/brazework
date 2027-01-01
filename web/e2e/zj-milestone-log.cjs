// A project's milestones. A visitor opens the piece on the wall and sees what's signed and by whom; a #milestone-… link lands
// on it on the project's page. Your own log folds to one line (FIX-240). On your own profile "Add milestone" stays in reach while it's folded, and a log
// with something waiting for a signature shows a waiting count. Ben gets a project of his own for this, with its
// own milestones, removed at the end so the other journeys see the seed as they expect.
const { execSync } = require("child_process");
const { step, browser, as, go, openEdit, hydrated, summary } = require("./lib.cjs");

const psql = (sql) => execSync("docker exec -i forge-e2e-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA", { input: sql }).toString().trim();
const ben = process.env.BEN_ID || psql("select id from auth.users where email = 'ben@forge.test'");

(async () => {
  const b = await browser();
  psql(`alter table public.milestones disable trigger user;
    insert into public.projects (id, owner_id, title, summary, status, tags) values ('plog', '${ben}', 'Log e2e test stand', 'A project for the milestone log journey.', 'in_progress', '{Rocketry}') on conflict (id) do nothing;
    insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, detail, achieved_on, status, reviewer_name, reviewed_at, private) values
      ('log0', 'plog', '${ben}', 'rkt', 'Rocketry Club', 'Log e2e: hot fire at 900 N', '', current_date, 'verified', 'Maya Patel', now() - interval '9 days', false),
      ('log1', 'plog', '${ben}', 'rkt', 'Rocketry Club', 'Log e2e: igniter test passed', '', current_date - 30, 'verified', 'Maya Patel', now() - interval '29 days', false),
      ('log2', 'plog', '${ben}', 'rkt', 'Rocketry Club', 'Log e2e: nozzle reprinted', '', current_date - 60, 'verified', 'Maya Patel', now() - interval '59 days', false)
    on conflict (id) do nothing;
    alter table public.milestones enable trigger user;`);
  const log = (page) => page.locator("article").filter({ hasText: "Log e2e test stand" }).locator("[data-milestone-log]");

  const maya = await as(b, "maya@forge.test");
  await step("a visitor opens the piece in place: its signed results, and who signed them", async () => {
    await go(maya, `/u/${ben}`);
    const tile = maya.getByRole("button", { name: "Open Log e2e test stand" });
    await hydrated(tile);
    await tile.click();
    // The card itself shows the latest signed result too (gallery.tsx), so read the opened piece.
    const opened = maya.locator("dialog[open]");
    await opened.getByText("Log e2e: hot fire at 900 N").first().waitFor({ timeout: 20000 });
    await opened.getByText(/Maya Patel/).first().waitFor();
    if (await maya.locator("#edit-work").count()) throw new Error("a visitor gets the owner's tools");
  }, maya);

  await step("a link to a milestone lands on it, on the project's page", async () => {
    await go(maya, "/projects/plog#milestone-log2");
    await maya.locator("#milestone-log2").waitFor({ state: "visible", timeout: 15000 });
    await maya.waitForFunction(() => { const r = document.getElementById("milestone-log2").getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }, null, { timeout: 8000 });
  }, maya);

  await step("on a phone the piece opens the same way, and nothing scrolls sideways", async () => {
    await maya.setViewportSize({ width: 390, height: 844 });
    await go(maya, `/u/${ben}`);
    const tile = maya.getByRole("button", { name: "Open Log e2e test stand" });
    await hydrated(tile);
    await tile.click();
    await maya.locator("dialog[open]").getByText("Log e2e: hot fire at 900 N").first().waitFor({ timeout: 20000 });
    if (await maya.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) throw new Error("the page scrolls sideways on a phone");
  }, maya);
  await maya.context().close();

  const page = await as(b, "ben@forge.test");
  await step("your own folded log keeps Add milestone in reach", async () => {
    await go(page, `/u/${ben}`);
    await openEdit(page);
    const card = page.locator("article").filter({ hasText: "Log e2e test stand" });
    if ((await log(page).getByRole("button", { name: /3 milestones/ }).getAttribute("aria-expanded")) !== "false") throw new Error("nothing waits, so it should start folded");
    await card.getByRole("button", { name: "Add milestone" }).waitFor({ timeout: 10000 });
  }, page);

  await step("your own folded log shows how many milestones are waiting", async () => {
    psql(`alter table public.milestones disable trigger user;
      insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, detail, achieved_on, status, private) values
        ('log3', 'plog', '${ben}', 'rkt', 'Rocketry Club', 'Log e2e: waiting for the club', '', current_date - 1, 'pending', false) on conflict (id) do nothing;
      alter table public.milestones enable trigger user;`);
    await go(page, `/u/${ben}`);
    await openEdit(page);
    const toggle = log(page).getByRole("button", { name: /4 milestones · 3 signed · 1 waiting/ });
    await toggle.waitFor({ timeout: 15000 });
    if ((await toggle.getAttribute("aria-expanded")) !== "false") throw new Error("a long log should start folded for its owner");
    await toggle.click();
    await log(page).getByText("Log e2e: waiting for the club").waitFor({ state: "visible" });
  }, page);

  // The guided flow (BRA-82): three parts that tick off as they're filled, beside a live preview of
  // the card the signer will see. Nothing is sent here; Escape closes it.
  const owner = await as(b, "ben@forge.test");
  await step("adding a milestone: the parts tick off and the preview follows what you type", async () => {
    await go(owner, "/projects/plog");
    await owner.getByRole("button", { name: "Add milestone" }).first().click();
    const d = owner.locator("dialog[open]");
    const preview = d.getByRole("complementary", { name: "Preview" });
    await preview.getByText("What happened, in one line").waitFor({ timeout: 10000 });
    const part = (name) => d.getByRole("region", { name, exact: true });
    if (await part("What happened").getAttribute("data-done")) throw new Error("an empty title is already ticked");
    await d.locator("input[name=title]").fill("Log e2e: chamber held 40 bar");
    await preview.getByText("Log e2e: chamber held 40 bar").waitFor({ timeout: 5000 });
    await owner.waitForFunction(() => document.querySelector('dialog[open] section[aria-label="What happened"]')?.hasAttribute("data-done"), null, { timeout: 5000 });
    const ev = d.locator("input[placeholder*=Paste]");
    await ev.fill("https://docs.google.com/document/d/e2e-chamber");
    await ev.press("Enter");
    await preview.getByRole("list", { name: "Proof in the preview" }).getByText("docs.google.com").waitFor({ timeout: 5000 });
    await owner.waitForFunction(() => document.querySelector('dialog[open] section[aria-label="The proof"]')?.hasAttribute("data-done"), null, { timeout: 5000 });
    await owner.keyboard.press("Escape");
    await d.waitFor({ state: "detached", timeout: 5000 });
  }, owner);

  psql("alter table public.milestones disable trigger user; delete from public.milestones where id in ('log0', 'log1', 'log2', 'log3'); delete from public.projects where id = 'plog'; alter table public.milestones enable trigger user;");
  await b.close();
  summary();
})();
