// Opportunities and asking a record (supabase/opportunities.sql), start to end:
// 1. Cara (Acme Aerospace) lists a role. Ben sees it with his signed result beside the need it shows and a
//    gap beside the other; nothing is sent until he presses Send.
// 2. Cara hears, reads his note and the signed result, and asks to talk; Ben's Home says so.
// 3. She asks his record something nothing signed answers. It says so, and Ben finds the question, never who asked.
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
    await step("the company lists a role from its own page", async () => {
      await go(cara, `/employers/roles/${role}`);
      const list = cara.getByRole("button", { name: "List this role" });
      await hydrated(list); await list.click();
      const form = cara.getByRole("form", { name: "List this role" });
      await form.getByLabel("What they'd work on").fill("Shake parts until they break, then say why.");
      await form.getByLabel("Where").fill("Austin");
      await form.getByRole("button", { name: "Show it to builders" }).click();
      await cara.getByRole("heading", { name: "Builders can see this role" }).waitFor({ timeout: 20000 });
    }, cara);

    const card = page.locator(`#role-${role}`);
    await step("the member sees which signed result shows which need, and what's still missing", async () => {
      await go(page, "/opportunities");
      await card.locator('[data-need="shown"]').filter({ hasText: "Vibration test" }).getByRole("link", { name: "Flight computer passed vibration test" }).waitFor({ timeout: 20000 });
      await card.locator('[data-need="gap"]').filter({ hasText: "Titanium welding" }).getByText("Nothing signed shows this yet").waitFor();
      if (!/^\/copilot\?q=/.test(await card.getByRole("link", { name: "Get it signed" }).getAttribute("href"))) throw new Error("the gap doesn't lead to Torch");
    }, page);
    await step("nothing is sent until they press Send", async () => {
      const open = card.getByRole("button", { name: "Send my proof" });
      await hydrated(open); await open.click();
      if (psql(`select count(*) from public.role_proofs where role_id = '${role}'`) !== "0") throw new Error("sent before the member said yes");
      await card.getByLabel(/^Your note to /).fill("My flight computer passed its vibration test.");
      await card.getByRole("button", { name: /^Send to / }).click();
      await card.getByRole("status").getByText("Your proof is with them").waitFor({ timeout: 20000 });
      if (psql(`select note || '|' || jsonb_array_length(milestones) from public.role_proofs where role_id = '${role}'`) !== "My flight computer passed its vibration test.|1") throw new Error("not what they agreed to send");
    }, page);

    await step("the company hears, reads the note and the signed result, and asks to talk", async () => {
      await go(cara, "/notifications");
      await cara.getByRole("link", { name: /sent you signed work for Opportunity e2e tester/ }).first().click();
      const from = cara.locator('[data-proof-from="Ben"]');
      await from.getByText("My flight computer passed its vibration test.").waitFor({ timeout: 20000 });
      await from.getByRole("link", { name: /Flight computer passed vibration test/ }).waitFor();
      const talk = from.getByRole("button", { name: "Talk to Ben" });
      await hydrated(talk); await talk.click();
      await cara.waitForURL(/\/messages\/[^/]+$/, { timeout: 30000 });
      await cara.getByText("This part didn't load.").waitFor({ state: "detached", timeout: 5000 });
    }, cara);
    await step("the member's Home says who wants to talk", async () => {
      await go(page, "/feed");
      await page.locator("[data-next-move]").getByRole("heading", { name: /wants to talk$/ }).waitFor({ timeout: 20000 });
      await go(page, "/opportunities");
      await card.getByRole("status").getByText("They want to talk").waitFor({ timeout: 20000 });
    }, page);

    await step("a record says when nothing signed answers a question, and its owner hears what was asked, not by whom", async () => {
      await go(cara, `/u/${ben}`);
      const box = cara.getByRole("textbox", { name: /^Ask Ben's record/ });
      await hydrated(box); await box.fill("Have they welded titanium?"); await cara.keyboard.press("Enter");
      await cara.locator("[data-brain-answer]").getByText(/Nothing Ben has had signed answers that yet/).waitFor({ timeout: 45000 });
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
