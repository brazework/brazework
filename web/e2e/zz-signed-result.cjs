// One signed result from the group to Record to Talent (BRA-100), on Demo University's capstone cohort
// (e2e/demo-university.sh: ME 410, two teams, made-up people on demo.example.edu).
// 1. Dev's stair-climb result waits for Prof. Ruiz. It's class work, so it starts private, and it carries
//    a video only the signer sees. Before he shares it, a verified recruiter can't find it or open it.
// 2. The professor signs it in the group's Verify tab.
// 3. Dev sees it on his Record, signed by her, with her role; he shows it on his Record.
// 4. Cara (Acme Aerospace, a verified company) finds it in /talent with signer, role and date; View
//    evidence opens that exact result, with the link but not the video. Eli's private result never shows.
// The school portal and class pages this used to walk are gone (BRA-164). Demo University is rebuilt by
// its script on every run.
const { execSync } = require("child_process");
const path = require("path");
const { step, browser, as, go, hydrated, summary, openTools, openEdit } = require("./lib.cjs");

const STACK = process.env.E2E_STACK || "forge-e2e";
const GW = process.env.E2E_GATEWAY_PORT || "54321";
const psql = (sql) => execSync(`docker exec -i ${STACK}-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();
const D = "demo.example.edu";
const STAIRS = "Climbed 12 stairs with an 80 kg load";
const HUBS = "Machined and fitted the tri-star wheel hubs";

(async () => {
  // Demo University, local: the school, its people and the capstone (never a hosted project here, so
  // GITHUB_ACTIONS is cleared: the script reads it as a hosted run).
  execSync("e2e/demo-university.sh", { cwd: path.join(__dirname, ".."), env: { ...process.env, GITHUB_ACTIONS: "", E2E_STACK: STACK, E2E_GATEWAY_PORT: GW }, stdio: "ignore" });
  const dev = psql(`select id from auth.users where email = 'dev@${D}'`);
  const M = psql(`select id from public.milestones where owner_id = '${dev}' and title = '${STAIRS}'`);
  const CLS = psql(`select community_id from public.milestones where id = '${M}'`);
  const ELI = psql(`select m.id from public.milestones m join auth.users u on u.id = m.owner_id where u.email = 'eli@${D}' and m.title = '${HUBS}'`);
  // Class work starts private; and a video the signer saw, which no recruiter ever gets.
  psql(`update public.milestones set private = true, evidence_items = jsonb_build_array(jsonb_build_object('type', 'video', 'path', '${dev}/stair-current.mp4')) where id = '${M}'`);
  const b = await browser();
  try {
    const cara = await as(b, "cara@forge.test");
    await step("before it's signed and shared, a verified recruiter can't find it or open it", async () => {
      await go(cara, "/talent?q=stairs");
      await cara.getByText(/people? with signed work matching "stairs"/).waitFor({ timeout: 15000 });
      if (await cara.getByText(STAIRS).count()) throw new Error("an unsigned, private result is in search");
      await go(cara, `/v/${M}`);
      await cara.getByRole("heading", { name: "No public record at this link" }).waitFor({ timeout: 15000 });
    }, cara);

    const prof = await as(b, `prof@${D}`);
    await step("the professor sees it waiting in the group's Verify tab and signs it", async () => {
      await go(prof, `/c/${CLS}/manage?tab=verify`);
      const item = prof.locator("main li, main article").filter({ hasText: STAIRS }).last();
      await item.waitFor({ timeout: 20000 });
      await hydrated(item.getByRole("button", { name: "Verify" }));
      await item.getByRole("button", { name: "Verify" }).click();
      for (let i = 0; i < 40 && psql(`select status from public.milestones where id = '${M}'`) !== "verified"; i++) await prof.waitForTimeout(500);
      if (psql(`select status || ' ' || private from public.milestones where id = '${M}'`) !== "verified true") throw new Error("not signed, or no longer private");
    }, prof);
    await prof.context().close();

    const student = await as(b, `dev@${D}`);
    await step("the student sees it on his Record, signed by her, still only his", async () => {
      await go(student, "/profile#proof");
      const row = student.locator("#proof li").filter({ hasText: STAIRS }).first();
      await row.waitFor({ timeout: 20000 });
      await row.getByText(/Elena R(uiz|\.)/).first().waitFor();
      await row.getByText(/^Faculty, .*saw it and signed/).waitFor(); // a professor, never "Club president"
      await row.getByText("Only you can see this").waitFor();
    }, student);
    await step("he shows it on his Record, with the sharing control he already had", async () => {
      await go(student, `/u/${dev}#milestone-${M}`);
      const log = student.locator(`#milestone-${M}`);
      await log.waitFor({ timeout: 20000 });
      await openTools(log);
      const show = log.getByRole("button", { name: /Show on profile/ });
      await show.waitFor({ timeout: 20000 });
      await hydrated(show);
      await show.click();
      await log.getByText("Only you can see this").waitFor({ state: "detached", timeout: 30000 });
      await openTools(log);
      await log.getByRole("button", { name: /On your profile · Hide/ }).waitFor({ timeout: 30000 });
      if (psql(`select private from public.milestones where id = '${M}'`) !== "f") throw new Error("not shown on his Record");
      // Saving refreshes the page, and he stays on the result he opened (it used to jump back to Signed).
      if (!student.url().endsWith(`#milestone-${M}`)) throw new Error("saving moved him off the result: " + student.url());
    }, student);
    await student.context().close();

    await step("the verified recruiter finds it with signer, role and date; View evidence opens that exact result", async () => {
      await go(cara, "/talent?q=stairs");
      const person = cara.locator("main article").filter({ hasText: "Dev Shah" }).first();
      const result = person.getByRole("article", { name: `Signed result: ${STAIRS}` });
      await result.waitFor({ timeout: 20000 });
      await result.getByText(/Signed by Elena R(uiz|\.), Faculty · \w{3} \d{1,2}, \d{4}/).waitFor();
      if ((await person.getByRole("link", { name: /Message/ }).getAttribute("href")) !== `/messages/new?to=${dev}`) throw new Error("Message goes to the wrong place");
      // Keyboard: View evidence is reachable with Tab from the search box.
      await cara.getByLabel("Search verified work").focus();
      let reached = false;
      for (let i = 0; i < 60 && !reached; i++) { await cara.keyboard.press("Tab"); reached = await cara.evaluate((t) => (document.activeElement?.textContent ?? "").includes("View evidence") && (document.activeElement?.textContent ?? "").includes(t), STAIRS); }
      if (!reached) throw new Error("View evidence isn't reachable by keyboard");
      await cara.keyboard.press("Enter");
      await cara.waitForURL(new RegExp(`/v/${M}$`), { timeout: 20000 });
      await cara.getByRole("heading", { name: STAIRS }).waitFor({ timeout: 15000 });
      await cara.getByText(/Elena R(uiz|\.)/).first().waitFor();
      await cara.getByText(/1 more item \(files, videos or club events\) seen by the signer, not shown publicly/).waitFor();
      if (await cara.locator(`[href*="stair-current"], [src*="stair-current"]`).count()) throw new Error("the restricted video is on the public page");
    }, cara);
    await step("a result the student keeps private never reaches the recruiter", async () => {
      await go(cara, "/talent?q=hubs");
      await cara.getByText(/people? with signed work matching "hubs"/).waitFor({ timeout: 15000 });
      if (await cara.getByText(HUBS).count()) throw new Error("Eli's private result is in search");
      await go(cara, `/v/${ELI}`);
      await cara.getByRole("heading", { name: "No public record at this link" }).waitFor({ timeout: 15000 });
    }, cara);
    await cara.context().close();
  } finally {
    await b.close();
  }
  summary();
})();
