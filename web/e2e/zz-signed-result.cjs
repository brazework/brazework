// One signed result from School to Record to Talent (BRA-100), on Demo University's capstone cohort
// (e2e/demo-university.sh: ME 410, two teams, made-up people on demo.example.edu).
// 1. A school still setting up leads with Add faculty; an active one shows results awaiting signatures
//    by class, from totals only, with the evidence export beside them.
// 2. Dev's stair-climb result waits for Prof. Ruiz. It's class work, so it starts private, and it carries
//    a video only the signer sees. Before he shares it, a verified recruiter can't find it or open it.
// 3. The professor sees it under Results awaiting your signature and signs it on the class page.
// 4. Dev sees it on School (his latest class result, only him) and on his Record, signed by her, with her
//    role; he shows it on his Record.
// 5. Cara (Acme Aerospace, a verified company) finds it in /talent with signer, role and date; View
//    evidence opens that exact result, with the link but not the video. Eli's private result never shows.
// The setup school is removed at the end; Demo University is rebuilt by its script on every run.
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { step, browser, as, go, hydrated, summary } = require("./lib.cjs");

const STACK = process.env.E2E_STACK || "forge-e2e";
const GW = process.env.E2E_GATEWAY_PORT || "54321";
const psql = (sql) => execSync(`docker exec -i ${STACK}-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();
const D = "demo.example.edu";
const SETUP = "setup-bra100.example.edu";
const STAIRS = "Climbed 12 stairs with an 80 kg load";
const HUBS = "Machined and fitted the tri-star wheel hubs";

(async () => {
  // Demo University, local: the school, its people and the capstone (never a hosted project here, so
  // GITHUB_ACTIONS is cleared: the script reads it as a hosted run).
  execSync("e2e/demo-university.sh", { cwd: path.join(__dirname, ".."), env: { ...process.env, GITHUB_ACTIONS: "", E2E_STACK: STACK, E2E_GATEWAY_PORT: GW }, stdio: "ignore" });
  const dev = psql(`select id from auth.users where email = 'dev@${D}'`);
  const M = psql(`select id from public.milestones where owner_id = '${dev}' and title = '${STAIRS}'`);
  const ELI = psql(`select m.id from public.milestones m join auth.users u on u.id = m.owner_id where u.email = 'eli@${D}' and m.title = '${HUBS}'`);
  // Class work starts private; and a video the signer saw, which no recruiter ever gets.
  psql(`update public.milestones set private = true, evidence_items = jsonb_build_array(jsonb_build_object('type', 'video', 'path', '${dev}/stair-current.mp4')) where id = '${M}'`);
  // A school that has just joined: its provost's office, and nobody on the faculty list yet.
  const anon = fs.readFileSync(path.join(__dirname, ".anon-key"), "utf8").trim();
  psql(`insert into public.school_domains (domain, school) values ('${SETUP}', 'Setup State College') on conflict do nothing`);
  execSync(`curl -s -o /dev/null -X POST http://localhost:${GW}/auth/v1/signup -H "apikey: ${anon}" -H "Content-Type: application/json" -d '{"email":"campus@${SETUP}","password":"forge-test-pass-1","data":{"accountType":"student","firstName":"Riley","lastName":"Park","birthday":"1990-04-04"}}'`);
  psql(`do $$ declare u uuid := (select id from auth.users where email = 'campus@${SETUP}'); o uuid; begin
    update public.profiles set onboarded = true where id = u;
    delete from public.organizations where domain = '${SETUP}';
    insert into public.organizations (type, name, domain, official, verification_status, created_by) values ('school', 'Setup State College', '${SETUP}', true, 'verified', u) returning id into o;
    insert into public.organization_admins (org_id, uid) values (o, u); end $$;`);

  const b = await browser();
  try {
    const setup = await as(b, `campus@${SETUP}`);
    await step("a school still setting up leads with Add faculty", async () => {
      await go(setup, "/school");
      const next = setup.getByRole("region", { name: "Next" });
      await next.getByText(/Start with your faculty list/).waitFor({ timeout: 20000 });
      if ((await next.getByRole("link", { name: "Add faculty" }).getAttribute("href")) !== "/school?tab=admin#school-faculty") throw new Error("Add faculty goes to the wrong place");
      if (await setup.getByRole("heading", { name: "Results awaiting signatures" }).count()) throw new Error("a school with no faculty shows results awaiting signatures");
    }, setup);
    await setup.context().close();

    const campus = await as(b, `campus@${D}`);
    await step("an active school sees which classes need attention, from totals, with the export beside them", async () => {
      await go(campus, "/school");
      const s = campus.locator("#awaiting-classes");
      await s.getByRole("heading", { name: "Results awaiting signatures" }).waitFor({ timeout: 20000 });
      await s.getByRole("list", { name: "Classes that need attention" }).getByText(/2 team results not signed at the end yet/).waitFor();
      if ((await s.getByRole("link", { name: "Export evidence" }).getAttribute("href")) !== "/school/evidence") throw new Error("no evidence export beside it");
      if (await s.getByText(STAIRS).count()) throw new Error("the school sees a student's work, not totals");
      await campus.getByRole("region", { name: "Next" }).getByRole("link", { name: "See which classes" }).waitFor();
      if (await campus.getByRole("link", { name: "Add faculty" }).count()) throw new Error("an active school still leads with Add faculty");
    }, campus);
    await campus.context().close();

    const cara = await as(b, "cara@forge.test");
    await step("before it's signed and shared, a verified recruiter can't find it or open it", async () => {
      await go(cara, "/talent?q=stairs");
      await cara.getByText(/people? with signed work matching "stairs"/).waitFor({ timeout: 15000 });
      if (await cara.getByText(STAIRS).count()) throw new Error("an unsigned, private result is in search");
      await go(cara, `/v/${M}`);
      await cara.getByRole("heading", { name: "No public record at this link" }).waitFor({ timeout: 15000 });
    }, cara);

    const prof = await as(b, `prof@${D}`);
    await step("the professor sees it waiting for her signature and signs it in the class", async () => {
      await go(prof, "/school");
      const s = prof.locator("#awaiting");
      await s.getByRole("heading", { name: "Results awaiting your signature" }).waitFor({ timeout: 20000 });
      await s.getByRole("article", { name: `Waiting for a signature: ${STAIRS}` }).waitFor();
      await s.getByRole("link", { name: /Review and sign in ME 410/ }).click();
      await prof.waitForURL(/\/c\/[^/]+#to-sign/);
      const item = prof.locator("#to-sign article").filter({ hasText: STAIRS });
      await hydrated(item.getByRole("button", { name: "Verify" }));
      await item.getByRole("button", { name: "Verify" }).click();
      for (let i = 0; i < 40 && psql(`select status from public.milestones where id = '${M}'`) !== "verified"; i++) await prof.waitForTimeout(500);
      if (psql(`select status || ' ' || private from public.milestones where id = '${M}'`) !== "verified true") throw new Error("not signed, or no longer private");
    }, prof);
    await prof.context().close();

    const student = await as(b, `dev@${D}`);
    await step("the student sees it on School and on his Record, signed by her, still only his", async () => {
      await go(student, "/school");
      const path_ = student.locator("#class-to-record");
      const card = path_.getByRole("article", { name: `Signed result: ${STAIRS}` });
      await card.waitFor({ timeout: 20000 });
      // Her signature in the class carries her class role, which reads as Faculty (not "Club president").
      await card.getByText(/Signed by Elena R(uiz|\.), Faculty/).waitFor();
      await card.getByText("Only you can see this").waitFor();
      if (await card.getByRole("link", { name: /View evidence/ }).count()) throw new Error("a private result offers View evidence");
      await go(student, "/profile");
      const row = student.locator("#proof").getByRole("article", { name: `Signed result: ${STAIRS}` });
      await row.waitFor({ timeout: 20000 });
      await row.getByText(/Signed by Elena R(uiz|\.), Faculty/).waitFor();
      await row.getByText("Only you can see this").waitFor();
    }, student);
    await step("he shows it on his Record, with the sharing control he already had", async () => {
      await go(student, `/u/${dev}#milestone-${M}`);
      const log = student.locator(`#milestone-${M}`);
      const show = log.getByRole("button", { name: /Show on profile/ });
      await show.waitFor({ timeout: 20000 });
      await hydrated(show);
      await show.click();
      await log.getByRole("button", { name: /On your profile · Hide/ }).waitFor({ timeout: 30000 });
      if (psql(`select private from public.milestones where id = '${M}'`) !== "f") throw new Error("not shown on his Record");
      await go(student, "/school");
      await student.locator("#class-to-record").getByText("On your Record for verified employers").waitFor({ timeout: 20000 });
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
    psql(`delete from public.organizations where domain = '${SETUP}'; delete from auth.users where email = 'campus@${SETUP}'; delete from public.school_domains where domain = '${SETUP}';`);
  }
  summary();
  await b.close();
})();
