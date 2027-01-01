// Someone who already works (Linear FIX-120). Brazework is for anyone who builds, so a professional
// with no club isn't sent to "Find your club" or told to "Join your club": after onboarding they
// land on Today, start with what they're building, and the next steps send them to a person who saw
// it. Home asks
// what they're working on (no semester), and Settings lets anyone switch Studying ↔ Working.
// The LinkedIn profile link (Linear FIX-214) is optional (supabase/linkedin-optional.sql, step 87):
// offered in About you and Settings, never asked for where they ask, removable, kept private.
const { execSync } = require("child_process");
const { step, browser, go, closeTour, hydrated, summary, toSignup, openEdit, saved } = require("./lib.cjs");
// stderr is kept out of the run's output: one step expects the database to refuse, and reads why.
const psql = (sql) => execSync(`docker exec -i ${process.env.E2E_STACK || "forge-e2e"}-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql, stdio: ["pipe", "pipe", "pipe"] }).toString().trim();

(async () => {
  const b = await browser();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 950 } });
  const page = await ctx.newPage(); page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message));
  const email = `pat${Date.now() % 100000}@voltline.test`;

  await step("sign up as a professional with a work email", async () => {
    await toSignup(page);
    await page.fill('input[name="email"]', email); await page.fill('input[name="password"]', "forge-test-pass-1");
    await page.locator('button[type="submit"]').click();
    await page.getByText("Check your inbox").first().waitFor({ timeout: 20000 });
  }, page);

  await step("About you: the way in is five steps for everyone; setting up a profile instead is three (no club step)", async () => {
    await go(page, "/feed");
    await page.waitForURL(/onboarding/, { timeout: 15000 });
    await page.getByRole("heading", { name: "About you" }).waitFor({ timeout: 15000 });
    await page.getByText(/^About you\. (Next:|The last step)/).waitFor();
    await hydrated(page.getByRole("button", { name: /professional/i }));
    if (await page.locator('input[name="linkedin"]').count()) throw new Error("LinkedIn is asked before Professional is picked");
    await page.getByRole("button", { name: /professional/i }).click();
    await page.getByText("Work, freelance, or independent projects.").waitFor();
    await page.getByText(/^About you\. (Next:|The last step)/).waitFor();
    await page.fill('input[name="firstName"]', "Pat"); await page.fill('input[name="lastName"]', "Okoro");
    await page.fill('input[name="birthday"]', "1996-03-12");
    if (await page.locator('input[name="linkedin"]').count()) throw new Error("About you asks for a LinkedIn link");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByText(/^Your build\. (Next:|The last step)/).waitFor({ timeout: 20000 });
    await hydrated(page.getByRole("link", { name: /Set up your profile instead/ }));
    await page.getByRole("link", { name: /Set up your profile instead/ }).click();
    await page.getByText(/^Your work\. (Next:|The last step)/).waitFor({ timeout: 20000 });
  }, page);

  await step("onboarding asks for a profession, then goes straight to Today (no 'Find your club')", async () => {
    await page.waitForFunction(() => { const el = document.querySelector('input[name="headline"]'); return el && Object.keys(el).some((k) => k.startsWith("__reactProps")); }, null, { timeout: 15000 });
    await page.getByText("Your profession").waitFor();
    await page.fill('input[name="headline"]', "Controls engineer at Voltline");
    const fieldBtn = page.getByRole("button", { name: /Mechanical|Aerospace/ }).first();
    if (await fieldBtn.isVisible().catch(() => false)) await fieldBtn.click();
    let need = await page.getByText(/Pick \d more interest/).count();
    for (let i = 0; need && i < 12; i++) { await page.locator('button[aria-pressed="false"]').nth(i).click().catch(() => {}); need = await page.getByText(/Pick \d more interest/).count(); }
    await page.locator('button[type="submit"]').click();
    await page.waitForURL(/\/feed/, { timeout: 20000 });
    if (/onboarding\/club/.test(page.url())) throw new Error("a professional was sent to Find your club");
  }, page);
  await closeTour(page);

  await step("Home starts with work, and nothing says to join a club first", async () => {
    await hydrated(page.locator("#create-box"));
    await page.getByRole("heading", { name: "People show their work here. The people who saw it sign it." }).waitFor();
    if (/Join your club/.test(await page.locator("main:visible").innerText())) throw new Error("Home told a professional to join a club first");
    const spot = await page.getByRole("region", { name: "Your first post" }).innerText();
    if (/semester|club/i.test(spot)) throw new Error("the place for a first post talks about a semester or a club: " + spot);
  }, page);

  // The first session (Linear BRA-34): after the build, its first milestone and a person who saw it,
  // with no club in it. The test stack sends no email, so the ask says so and leaves nothing behind;
  // "Not yet" keeps it as a draft.
  await step("after the first build: its first milestone, then a coworker by email, no club", async () => {
    await go(page, "/copilot");
    await hydrated(page.locator("#torch-box"));
    await page.fill("#torch-box", "I built a pick-and-place cell for the battery line");
    await page.keyboard.press("Enter");
    // Torch saves it as a project first, then offers to talk about it (this stack has no AI key).
    await page.getByText(/is saved in your projects/).first().waitFor({ timeout: 30000 });
    await page.getByRole("button", { name: "Ask me", exact: true }).click();
    await page.getByText("What problem were you solving here, and what did you do?").waitFor({ timeout: 30000 });
    await page.getByRole("button", { name: "Skip the questions" }).click();
    await page.getByRole("button", { name: "Get it signed" }).first().click();
    await page.getByLabel("What happened", { exact: true }).fill("Cell picked its first 100 parts");
    await page.keyboard.press("Enter");
    await page.getByLabel("A link that shows it", { exact: true }).fill("https://github.com/voltline/cell/pull/3");
    await page.keyboard.press("Enter");
    await page.getByLabel("Their email", { exact: true }).fill("sam.rivera@northwind-payments.io");
    const said = await page.getByRole("log", { name: "Conversation with Torch" }).innerText();
    if (/club/i.test(said)) throw new Error("a professional with no club was offered a club: " + said.slice(-240));
    await page.keyboard.press("Enter");
    await page.getByRole("group", { name: "How they know your work" }).getByRole("button", { name: /manager|coworker/i }).click();
    const ask = page.getByRole("form", { name: "Ask someone to sign" });
    await ask.getByText("sam.rivera@northwind-payments.io").waitFor({ timeout: 10000 });
    await ask.getByRole("button", { name: "Ask them to sign" }).click();
    const alert = page.getByRole("region", { name: "Getting it signed" }).getByRole("alert");
    const outcome = await Promise.race([
      page.getByText("I'll tell you when they answer.").waitFor({ timeout: 25000 }).then(() => "asked"),
      alert.waitFor({ timeout: 25000 }).then(() => "error"),
    ]);
    if (outcome === "error") {
      const msg = await alert.innerText();
      if (!/isn't available|couldn't send/.test(msg)) throw new Error("unexpected message: " + msg);
      const left = psql(`select count(*) from public.milestones m join auth.users u on u.id = m.owner_id where u.email = '${email}'`);
      if (left !== "0") throw new Error(`a milestone was left waiting on an ask that never went out (${left})`);
      await ask.getByRole("button", { name: "Not yet" }).click();
      await page.getByText("Saved as a draft. Nobody has been asked.").waitFor({ timeout: 20000 });
      const row = psql(`select m.status || '|' || m.evidence from public.milestones m join auth.users u on u.id = m.owner_id where u.email = '${email}'`);
      if (row !== "draft|https://github.com/voltline/cell/pull/3") throw new Error("draft: " + row);
    }
  }, page);

  await step("then Torch asks where they're headed, and never sends them to a club", async () => {
    await page.getByText("Where do you want this to take you?").waitFor({ timeout: 20000 });
    const said = await page.getByRole("region", { name: "Torch", exact: true }).innerText();
    if (/club/i.test(said)) throw new Error("Torch mentions a club: " + said.replace(/\s+/g, " ").slice(0, 240));
  }, page);

  await step("Settings: switching to Studying accepts a work address", async () => {
    await go(page, "/settings#profile");
    const working = page.getByRole("radio", { name: "Working" });
    await working.waitFor({ timeout: 15000 });
    if (!(await working.isChecked())) throw new Error("Working isn't picked for a professional");
    await page.getByRole("radio", { name: "Studying" }).check();
    await saved(page);
    await go(page, "/settings#profile");
    if (!(await page.getByRole("radio", { name: "Studying" }).isChecked())) throw new Error("the account did not switch");
    await page.getByRole("radio", { name: "Working" }).check();
    await saved(page);
  }, page);

  const id = psql(`select id from auth.users where email = '${email}'`);
  const title = "Pick-and-place cell hit 42 parts a minute";
  await step("nobody is stopped for LinkedIn: without a link they use the app, and Settings shows the field empty", async () => {
    await go(page, "/feed");
    if (!/\/feed/.test(page.url())) throw new Error("a professional with no link was sent to " + page.url());
    await go(page, "/settings#profile");
    if ((await page.getByLabel(/LinkedIn profile/).inputValue()) !== "") throw new Error("Settings shows a link nobody gave");
  }, page);

  // The database's own ask, as the signed-in member (the test stack sends no email, so the app's ask
  // stops at "email isn't available"; this is the same function the app and AI tools call).
  const askAs = (token) => psql(`begin; select set_config('request.jwt.claim.sub', '${id}', true); set local role authenticated;
    insert into public.milestones (project_id, community_id, title, detail, evidence) select id, null, '${title}', '', 'https://github.com/voltline/cell/pull/7' from public.projects where owner_id = '${id}' limit 1;
    select public.request_vouch((select id from public.milestones where owner_id = '${id}' and title = '${title}' limit 1), 'sam.rivera@northwind-payments.io', 'manager', repeat('${token}', 64)); commit;`);

  await step("asking someone to sign doesn't need a LinkedIn link: the database lets them, and the dialog never asks for one", async () => {
    askAs("a");
    if (psql(`select count(*) from public.milestone_vouches where requested_by = '${id}' and state = 'asked'`) !== "1") throw new Error("a working account with no link couldn't ask");
    psql(`delete from public.milestones where owner_id = '${id}' and title = '${title}'`);
    await go(page, "/u/" + id);
    await openEdit(page);
    await hydrated(page.getByRole("button", { name: "Add milestone" }).first());
    await page.getByRole("button", { name: "Add milestone" }).first().click();
    const dialog = page.locator("dialog[open]");
    const who = dialog.getByRole("radio", { name: /Someone who saw it/ });
    if (await who.count()) await who.click();
    await dialog.locator('input[name="title"]').fill(title);
    await dialog.locator('input[name="evidence"]').fill("https://github.com/voltline/cell/pull/7");
    await dialog.locator('input[name="vouchEmail"]').fill("sam.rivera@northwind-payments.io");
    await dialog.getByRole("button", { name: "Ask them to sign" }).click();
    // The ask goes (the dialog closes) or, on a stack that sends no email, the app says so. Never a LinkedIn stop.
    await Promise.race([
      page.locator("dialog[open]").waitFor({ state: "detached", timeout: 20000 }),
      dialog.getByText(/Email isn't available right now/).waitFor({ timeout: 20000 }),
    ]);
    if (await page.getByText(/Add your LinkedIn profile link/).count()) throw new Error("the dialog asked for a LinkedIn link");
    if (await page.locator('dialog[open] input[name="linkedin"]').count()) throw new Error("the dialog shows a LinkedIn field");
    if (psql(`select coalesce(linkedin_url, '') from public.profiles where id = '${id}'`) !== "") throw new Error("a link was saved nobody gave");
  }, page);

  await step("Settings: the link is optional, saved cleaned, and can be removed even after asking someone to sign", async () => {
    await go(page, "/settings#profile");
    const link = page.getByLabel(/LinkedIn profile/);
    await link.waitFor({ timeout: 15000 });
    await link.fill("https://uk.linkedin.com/in/pat-okoro/?utm_source=share");
    await saved(page);
    await page.reload({ waitUntil: "networkidle" }); // the same address with a #part never reloads by itself
    if ((await page.getByLabel(/LinkedIn profile/).inputValue()) !== "https://www.linkedin.com/in/pat-okoro") throw new Error("the saved link is " + (await page.getByLabel(/LinkedIn profile/).inputValue()));
    await page.getByLabel(/LinkedIn profile/).fill("");
    await saved(page);
    if (psql(`select coalesce(linkedin_url, '') from public.profiles where id = '${id}'`) !== "") throw new Error("the link couldn't be removed");
    // Back on, for the privacy check below.
    await page.getByLabel(/LinkedIn profile/).fill("linkedin.com/in/pat-okoro");
    await saved(page);
  }, page);

  await step("the link is private: it isn't on their record, and another member can't read it", async () => {
    await go(page, "/u/" + id);
    await page.getByRole("heading", { name: /Pat Okoro/ }).first().waitFor({ timeout: 15000 });
    if (/linkedin\.com\/in\/pat-okoro/i.test(await page.content())) throw new Error("the LinkedIn link is in the profile page");
    const other = psql(`begin; select set_config('request.jwt.claim.sub', (select id::text from auth.users where email = 'josh@forge.test'), true); set local role authenticated; select coalesce(public.my_linkedin(), 'none'); rollback;`);
    if (/pat-okoro/.test(other)) throw new Error("another member read the link: " + other);
  }, page);

  // The way in for most new people is the first build. A working account with no LinkedIn link asks
  // a person on the last screen without being asked for one.
  const ctx2 = await b.newContext({ viewport: { width: 1440, height: 950 } });
  const p2 = await ctx2.newPage(); p2.errs = []; p2.on("pageerror", (e) => p2.errs.push(e.message));
  const email2 = `sky${Date.now() % 100000}@voltline.test`;
  await step("first build as a professional with no link: the last screen never asks for one, and the ask goes", async () => {
    await toSignup(p2);
    await p2.fill('input[name="email"]', email2); await p2.fill('input[name="password"]', "forge-test-pass-1");
    await p2.locator('button[type="submit"]').click();
    await p2.getByText("Check your inbox").first().waitFor({ timeout: 20000 });
    await go(p2, "/feed");
    await p2.getByRole("heading", { name: "About you" }).waitFor({ timeout: 15000 });
    await hydrated(p2.getByRole("button", { name: /professional/i }));
    await p2.getByRole("button", { name: /professional/i }).click();
    await p2.fill('input[name="firstName"]', "Sky"); await p2.fill('input[name="lastName"]', "Adu");
    await p2.fill('input[name="birthday"]', "1993-07-01");
    await p2.getByRole("button", { name: "Continue" }).click();
    await p2.getByText(/^Your build\. (Next:|The last step)/).waitFor({ timeout: 20000 });
    const id2 = psql(`select id from auth.users where email = '${email2}'`);
    await hydrated(p2.locator("#first-build-text"));
    await p2.locator("#first-build-text").fill("Cut the pick-and-place cycle from 3.1 to 2.4 seconds");
    await p2.getByRole("button", { name: /Next: proof/ }).click();
    await p2.getByText(/^Proof\. (Next:|The last step)/).waitFor({ timeout: 10000 });
    await p2.getByRole("radio", { name: /A link/ }).click();
    await p2.getByLabel("Link to your proof").fill("https://github.com/voltline/cell/pull/12");
    await p2.getByRole("button", { name: /Next: who saw it/ }).click();
    await p2.getByText(/^Who saw it\. (Next:|The last step)/).waitFor({ timeout: 10000 });
    await p2.getByRole("radio", { name: /A coworker or mentor/ }).click();
    await p2.locator('input[name="signerEmail"]').fill("sam.rivera@northwind-payments.io");
    if (await p2.getByLabel("Your LinkedIn profile").count()) throw new Error("the last screen asks for a LinkedIn link");
    await p2.getByRole("button", { name: "Ask for a signature" }).click();
    await Promise.race([
      p2.waitForURL(/\/u\//, { timeout: 25000 }),
      p2.getByText(/Email isn't available right now/).waitFor({ timeout: 25000 }),
    ]);
    if (await p2.getByText(/Add your LinkedIn profile link/).count()) throw new Error("the ask stopped for a LinkedIn link");
    if (psql(`select count(*) from public.projects where owner_id = '${id2}'`) === "0") throw new Error("the first build wasn't saved");
  }, p2);

  summary();
  await b.close();
})();
