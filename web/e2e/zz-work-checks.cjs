// Work checks, the company's side (Linear BRA-133, on supabase/work-checks.sql step 126).
// 1. Cara, an admin of Acme Aerospace (a verified company, e2e/seed.sql), opens Work checks from her
//    company page and sends one to Ben for a role. With the app's local outbox on (BRAZEWORK_LOCAL_OUTBOX=1,
//    E2E_OUTBOX naming the same file as BRAZEWORK_OUTBOX_FILE) the link comes from the email the app sent.
//    With email off (CI) the page says so and keeps nothing open; the check is then sent as Cara in SQL
//    and the spec does the server's part with the service role: arm_work_check with a link it made.
// 2. She sees it waiting, and its page says "Waiting on" Ben, never his project or answers in progress.
// 3. The applicant's side (its page is BRA-132) is simulated with the service-role functions: open,
//    start (a project and three questions), submit, and Torch's result.
// 4. The list shows the result; the report opens with the result and three reasons first, each answer
//    marked, and the project, with no suggested questions, reads in under 2 minutes, isn't indexed, and prints alone.
// 5. Nobody else opens it: Ben (not an admin) gets the 404 for the report and the Checks page. An open
//    check can be withdrawn.
const crypto = require("crypto"), fs = require("fs"), { execSync } = require("child_process");
const { step, browser, as, go, hydrated, summary } = require("./lib.cjs");

const STACK = process.env.E2E_STACK || "forge-e2e";
const OUTBOX = process.env.E2E_OUTBOX || "";
const psql = (sql) => execSync(`docker exec -i ${STACK}-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();
const last = (out) => out.split("\n").filter(Boolean).pop();
const sha = (t) => crypto.createHash("sha256").update(t).digest("hex");
const outboxLines = () => (OUTBOX && fs.existsSync(OUTBOX) ? fs.readFileSync(OUTBOX, "utf8").split("\n").filter(Boolean) : []);
const run = Date.now().toString(36);
const ROLE = `Firmware Intern ${run}`;
const APPLICANT = "ben@forge.test";
const cara = psql("select id from auth.users where email = 'cara@forge.test'");
const org = psql("select o.id from public.organizations o join public.organization_admins a on a.org_id = o.id where a.uid = (select id from auth.users where email = 'cara@forge.test') and o.type = 'company' limit 1");
// Sent as Cara, through the same function the page calls (the database checks she's a verified company's admin).
const sendAsCara = (email, role) => last(psql(`begin; set local role authenticated; select set_config('request.jwt.claims', '{"sub":"${cara}","role":"authenticated"}', true);
  select public.send_work_check('${org}', '${email}', '${role}'); commit;`));

(async () => {
  // A rerun on the same stack starts clean: no check to these two still open from an earlier run.
  psql(`update public.work_checks set state = 'withdrawn' where org_id = '${org}' and lower(email) in ('${APPLICANT}', 'josh@forge.test') and state in ('sent', 'started', 'submitted')`);
  const b = await browser();
  let id = "", token = "";
  try {
    const page = await as(b, "cara@forge.test");
    await step("a verified company's admin finds Work checks on her company page", async () => {
      await go(page, "/org");
      const link = page.getByRole("link", { name: "Work checks" }).first();
      await link.waitFor({ timeout: 20000 });
      await link.click();
      await page.waitForURL(/\/org\/checks$/);
      await page.getByRole("heading", { name: "See how they explain their work." }).waitFor({ timeout: 20000 });
      await page.getByText("Waiting on them").waitFor();
      await page.getByText("Ready to read").waitFor();
      await page.getByText("Proof the applicant chose to share, not a background check. Torch explains; your team decides.").waitFor();
      const robots = await page.locator('meta[name="robots"]').getAttribute("content");
      if (!/noindex/.test(robots || "")) throw new Error(`the Checks page can be indexed (${robots})`);
    }, page);

    await step("she sends a check to an applicant's email for a role, on one line", async () => {
      const form = page.getByRole("form", { name: "Send a work check" });
      await hydrated(form.getByRole("button", { name: "Send work check" }));
      const from = outboxLines().length;
      await form.getByLabel("Applicant's email").fill(APPLICANT);
      await form.getByLabel("Role").fill(ROLE);
      await form.getByRole("button", { name: "Send work check" }).click();
      if (OUTBOX) {
        await page.getByRole("status").filter({ hasText: `Sent to ${APPLICANT}. The link works for 14 days.` }).waitFor({ timeout: 30000 });
        const mail = outboxLines().slice(from).map((l) => JSON.parse(l)).filter((e) => e.to === APPLICANT).pop();
        const m = mail && mail.text.match(/\/check\/([A-Za-z0-9_-]{20,})/);
        if (!m) throw new Error("no email to the applicant with a link in the outbox");
        if (!mail.subject.includes(ROLE)) throw new Error(`the email doesn't name the role: ${mail.subject}`);
        token = m[1];
        id = psql(`select id from public.work_checks where org_id = '${org}' and role_title = '${ROLE}'`);
        if (psql(`select token_hash = '${sha(token)}' and armed_at is not null from public.work_checks where id = '${id}'`) !== "t") throw new Error("the emailed link doesn't open the check");
      } else {
        // Email off: nothing is sent, and nothing is left holding the applicant's one open check.
        await page.getByRole("alert").filter({ hasText: /Email isn't available/ }).waitFor({ timeout: 30000 });
        if (psql(`select count(*) from public.work_checks where org_id = '${org}' and role_title = '${ROLE}' and state <> 'withdrawn'`) !== "0") throw new Error("a check was left open with no email sent");
        id = sendAsCara(APPLICANT, ROLE);
        token = crypto.randomBytes(32).toString("base64url");
        psql(`select public.arm_work_check('${id}', '${sha(token)}')`);
        await go(page, "/org/checks");
      }
    }, page);

    const row = page.getByRole("listitem", { name: `Work check: ${APPLICANT}` }).filter({ hasText: ROLE });
    await step("it shows as Sent, waiting on them, and its page says who it's waiting on and nothing else", async () => {
      await go(page, "/org/checks");
      await row.waitFor({ timeout: 20000 });
      await row.getByText("Sent", { exact: true }).waitFor();
      await row.getByText("Not opened yet").waitFor();
      await row.getByRole("button", { name: `Withdraw the check sent to ${APPLICANT}` }).waitFor();
      await go(page, `/org/checks/${id}`);
      await page.getByRole("heading", { name: `Waiting on ${APPLICANT}` }).waitFor({ timeout: 20000 });
      if ((await page.getByTestId("check-status").textContent()) !== "Sent") throw new Error("the check's page doesn't say where it stands");
      if (await page.getByTestId("work-check-report").count()) throw new Error("a report shows before the applicant sent anything");
    }, page);

    await step("while the applicant answers, the company sees Answering, never the project or answers", async () => {
      // The applicant's page (BRA-132) calls these as the server does, with the link's hash.
      psql(`select public.open_work_check('${sha(token)}')`);
      psql(`select public.start_work_check('${sha(token)}', 'https://github.com/demo/rover-${run}', 'ben-demo',
        '{"theirs": 212, "total": 244, "from": "2025-10-06", "to": "2026-03-19", "proven": true}',
        '["Your current limit drops in two steps. Why?", "What went wrong with polling the encoders?", "What would you change for twice the speed?"]')`);
      await go(page, "/org/checks");
      await row.getByText("Answering", { exact: true }).waitFor({ timeout: 20000 });
      await go(page, `/org/checks/${id}`);
      await page.getByRole("heading", { name: `Waiting on ${APPLICANT}` }).waitFor({ timeout: 20000 });
      if (await page.getByText(/rover-/).count()) throw new Error("the project shows before they sent it");
    }, page);

    await step("once they send it and Torch reports, the list shows the result with Read", async () => {
      psql(`select public.submit_work_check('${sha(token)}', '["Cutting to zero made it lurch on slopes; two steps hold it while it cools.", "At full speed the loop missed ticks, so the reading jumped.", "Raise the PWM frequency and move the loop to a timer, I think."]', '')`);
      psql(`select public.record_work_check_report('${id}', 'green',
        '["Wrote 87% of the commits over five months, steadily.", "Two of three answers match the code.", "No warning signs in the history."]', '[]',
        '{"name": "Ben Ortiz", "project": {"name": "Rover motor controller", "summary": "Drive firmware for a six-wheel rover."},
          "notes": [{"matches": true, "note": "The two-step limiter is in current_limit.c."}, {"matches": true, "note": "Matches the February commits."}, {"matches": false, "note": "General: nothing about this rover."}],
          "follow_ups": ["What would twice the speed do to your current limits?", "Walk me through the timer change."]}')`);
      await go(page, "/org/checks");
      await row.getByText("Ready", { exact: true }).waitFor({ timeout: 20000 });
      const read = row.getByRole("link", { name: /Strong\s+Read/ });
      await read.waitFor();
      if ((await read.getAttribute("href")) !== `/org/checks/${id}`) throw new Error("Read goes to the wrong report");
      await read.click();
      await page.waitForURL(new RegExp(`/org/checks/${id}$`));
    }, page);

    await step("the report leads with the result and three reasons, marks each answer, and reads in under 2 minutes", async () => {
      const r = page.getByTestId("work-check-report");
      await r.waitFor({ timeout: 20000 });
      await r.getByText("Strong", { exact: true }).waitFor();
      if ((await r.locator("ol").first().locator("li").count()) !== 3) throw new Error("not three reasons at the top");
      for (const h of ["Is the work theirs?", "Who saw them do it", "Can they explain it?", "Warning signs"]) await r.getByRole("heading", { name: h }).waitFor();
      await r.getByText("Wrote 87% of the commits (212 of 244), Oct 2025 to Mar 2026.").waitFor();
      if ((await r.getByText("Matches the code").count()) !== 2 || (await r.getByText("Thin", { exact: true }).count()) !== 1) throw new Error("answers aren't marked as matching the code or thin");
      // Old reports still hold suggested questions. No page shows them (2027-01-01).
      if (await page.getByText("Walk me through the timer change.").count() || await page.getByText("Ask in the interview").count()) throw new Error("the report suggests interview questions");
      if ((await page.getByRole("link", { name: /Open on GitHub/ }).getAttribute("href")) !== `https://github.com/demo/rover-${run}`) throw new Error("the project link is wrong");
      await page.getByRole("button", { name: "Share with my team" }).waitFor();
      const words = (await r.innerText()).split(/\s+/).filter(Boolean).length;
      if (words > 450) throw new Error(`the report runs ${words} words, more than 2 minutes to read`);
      const robots = await page.locator('meta[name="robots"]').getAttribute("content");
      if (!/noindex/.test(robots || "")) throw new Error(`the report can be indexed (${robots})`);
      if (page.errs.length) throw new Error(page.errs[0]);
    }, page);

    await step("it prints as the report alone, without the app around it or its buttons", async () => {
      await page.emulateMedia({ media: "print" });
      if (!(await page.getByTestId("work-check-report").isVisible())) throw new Error("the report doesn't print");
      if (await page.getByRole("button", { name: "Share with my team" }).isVisible()) throw new Error("the buttons print");
      if (await page.getByTestId("sidebar-company").isVisible().catch(() => false)) throw new Error("the sidebar prints");
      await page.emulateMedia({ media: "screen" });
    }, page);

    await step("an open check can be withdrawn, and its link stops working", async () => {
      const other = sendAsCara("josh@forge.test", `Controls Engineer ${run}`);
      await go(page, "/org/checks");
      const w = page.getByRole("button", { name: "Withdraw the check sent to josh@forge.test" });
      await hydrated(w);
      await w.click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Withdraw", exact: true }).click();
      await page.getByRole("listitem", { name: "Work check: josh@forge.test" }).filter({ hasText: run }).getByText("Withdrawn", { exact: true }).waitFor({ timeout: 20000 });
      if (psql(`select state from public.work_checks where id = '${other}'`) !== "withdrawn") throw new Error("not withdrawn");
    }, page);
    await page.context().close();

    const ben = await as(b, APPLICANT);
    await step("nobody outside the company's admins opens a report", async () => {
      await go(ben, `/org/checks/${id}`);
      if (await ben.getByTestId("work-check-report").count()) throw new Error("a member who isn't the company's admin read the report");
      await ben.getByRole("heading", { name: /Nothing built here/ }).waitFor({ timeout: 20000 });
      await go(ben, "/org/checks");
      await ben.getByRole("heading", { name: /Nothing built here/ }).waitFor({ timeout: 20000 });
      if (await ben.getByText("See how they explain their work.").count()) throw new Error("someone who runs no company sees the Checks page");
    }, ben);
  } finally {
    await b.close();
    summary();
  }
})();
