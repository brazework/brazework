// Company matching (supabase/matches.sql), start to end:
// 1. Ben can't be found until he turns it on. Then Acme says what it's working on and sees him, with the signed result
//    that shows the need, and what nothing signed shows.
// 2. Acme asks to talk. Ben's Home says so; he says yes on Openings. His yes is the first message of a chat they both have.
// 3. Acme can then send Torch's questions. Nobody is ever given a number.
const { execSync } = require("child_process");
const { step, browser, as, go, hydrated, summary } = require("./lib.cjs");
const psql = (sql) => execSync(`docker exec -i ${process.env.E2E_STACK || "forge-e2e"}-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();

(async () => {
  psql("delete from public.company_needs; delete from public.match_settings;");
  const b = await browser(), cara = await as(b, "cara@forge.test"), ben = await as(b, "ben@forge.test");
  const row = cara.locator(".mt-row", { hasText: "Ben Cho" });
  await step("nobody is found before they ask to be", async () => {
    await go(cara, "/employers/matches");
    const box = cara.getByLabel("What are you working on?");
    await hydrated(box); await box.fill("We shake flight computers until they break. Looking for vibration testing.");
    await cara.getByRole("button", { name: "Continue" }).click();
    await cara.getByLabel("Call it").fill("Shake table");
    await cara.getByLabel(/Past work to look for/).fill("Vibration test\nTitanium welding");
    await cara.getByLabel("Field").selectOption({ index: 1 });
    await cara.getByRole("button", { name: "Find people" }).click();
    await cara.getByText("Nobody has asked to be found yet").waitFor({ timeout: 30000 });
  }, cara);
  await step("he turns it on, and they see the signed result behind the need", async () => {
    await go(ben, "/opportunities");
    const on = ben.getByRole("switch", { name: /Let companies/ }); // "Let companies' agents find you" since Torch became the agent (2026-12-31)
    await hydrated(on); await on.click();
    await ben.getByText("Torch is carrying your signed work").waitFor({ timeout: 15000 });
    for (let i = 0; i < 20 && psql("select count(*) from public.match_settings where findable") !== "1"; i++) await ben.waitForTimeout(250);
    await go(cara, "/employers/matches");
    await row.getByRole("link", { name: "Flight computer passed vibration test" }).waitFor({ timeout: 30000 });
    await row.getByText("Titanium welding").waitFor();
    if (/\d+ ?%|score/i.test(await row.innerText())) throw new Error("a match carries a number");
  }, cara);
  await step("they ask, Home says so, and his yes opens a chat", async () => {
    const ask = row.getByRole("button", { name: "Ask to talk" });
    await hydrated(ask); await ask.click();
    await row.getByRole("button", { name: "Send" }).click();
    await row.getByText(/^Asked\./).waitFor({ timeout: 15000 });
    await go(ben, "/feed");
    await ben.getByRole("region", { name: "Your next step" }).getByText("Acme Aerospace wants to talk").waitFor({ timeout: 20000 });
    await go(ben, "/opportunities");
    const yes = ben.getByRole("button", { name: "Yes, introduce us" });
    await hydrated(yes); await yes.click();
    await ben.getByRole("link", { name: /Open the chat/ }).first().click();
    await ben.waitForURL(/\/messages\/[^/]+$/, { timeout: 30000 });
    await ben.getByText(/Shake table/).first().waitFor({ timeout: 20000 });
  }, ben);
  await step("they hear his yes, and can send Torch's questions", async () => {
    await go(cara, "/notifications");
    await cara.getByRole("link", { name: /said yes to talking about Shake table/ }).first().click();
    await cara.waitForURL(/\/employers\/matches/, { timeout: 20000 });
    await row.getByRole("button", { name: "Send Torch's questions" }).waitFor({ timeout: 20000 });
  }, cara);
  psql("delete from public.company_needs; delete from public.match_settings;");
  await b.close();
  summary();
})();
