// A work check, the applicant's side (Linear BRA-132; supabase/work-checks.sql). A verified company,
// Demo Robotics, has an armed check for an applicant (armed here with service-role SQL, as the server
// does; sending is BRA-133). On a phone: the link names the company and the role and says what the
// applicant controls; they type their GitHub username, pick a project and see their share of its commits
// at once; three questions from that project, one at a time, each naming its file or commit; what
// the company will get, Torch's result included, with someone who saw the work; send. The check then holds the questions,
// the answers and a result with three reasons (from Torch's rules: the e2e server has no Claude key).
// GitHub is a stand-in on the port GITHUB_API_URL names (e2e/serve.sh: :3999), so CI never reaches it.
const crypto = require("crypto"), http = require("http"), { execSync } = require("child_process");
const { step, browser, summary } = require("./lib.cjs");

const STACK = process.env.E2E_STACK || "forge-e2e";
const BASE = process.env.E2E_BASE || process.env.BASE || "http://localhost:3200";
const GH = new URL(process.env.GITHUB_API_URL || "http://localhost:3999");
const OUT = require("path").join(__dirname, ".results");
const psql = (sql) => execSync(`docker exec -i ${STACK}-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();
const run = Date.now().toString(36);
const ORG = `wc-e2e-${run}`, COMPANY = "Demo Robotics", ROLE = "Embedded Software Engineer";
const LOGIN = "ava-demo", REPO = `${LOGIN}/rover-firmware`;
const token = crypto.randomBytes(32).toString("base64url");
const hash = crypto.createHash("sha256").update(token).digest("hex");

// Ten commits by the applicant over five months, ending a month ago; two by others. The project is old.
const daysAgo = (n) => new Date(Date.now() - n * 86400e3).toISOString();
const COMMITS = [
  ["a1a1a1a", LOGIN, 30, "Move encoder reads from polling to an interrupt"],
  ["a2a2a2a", LOGIN, 45, "Tune the speed loop gains"],
  ["a3a3a3a", LOGIN, 60, "Add a two-step current limit"],
  ["a4a4a4a", LOGIN, 75, "CAN heartbeat to the main computer"],
  ["a5a5a5a", LOGIN, 90, "Read wheel encoders"],
  ["a6a6a6a", LOGIN, 105, "PWM driver for the six motors"],
  ["a7a7a7a", LOGIN, 120, "Board bring-up"],
  ["a8a8a8a", LOGIN, 135, "Clock setup"],
  ["a9a9a9a", LOGIN, 150, "Blink"],
  ["b1b1b1b", "classmate", 155, "Add the wiring diagram"],
  ["b2b2b2b", null, 158, "Fix a typo"],
  ["aaaaaaa", LOGIN, 160, "Initial commit"],
].map(([sha, login, d, message]) => ({ sha: sha.padEnd(40, "0"), author: login ? { login } : null, commit: { message, author: { date: daysAgo(d) } } }));

function startGitHub() {
  const server = http.createServer(async (req, res) => {
    for await (const _ of req); // drain
    const url = new URL(req.url, GH.origin);
    const json = (code, body) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    const raw = (text) => { res.writeHead(200, { "content-type": "text/plain" }); res.end(text); };
    const r = `/repos/${REPO}`;
    if (url.pathname === `/users/${LOGIN}/repos`) return json(200, [
      { name: "rover-firmware", full_name: REPO, html_url: `https://github.com/${REPO}`, description: "Drive firmware for a six-wheel rover.", language: "C", fork: false, archived: false, pushed_at: daysAgo(30) },
      { name: "plant-sensor", full_name: `${LOGIN}/plant-sensor`, html_url: `https://github.com/${LOGIN}/plant-sensor`, description: "Soil sensor that reports over Bluetooth.", language: "C++", fork: false, archived: false, pushed_at: daysAgo(90) },
      { name: "old-thing", full_name: `${LOGIN}/old-thing`, html_url: `https://github.com/${LOGIN}/old-thing`, description: "", language: null, fork: false, archived: true, pushed_at: daysAgo(900) },
    ]);
    if (url.pathname.startsWith("/users/")) return json(404, { message: "Not Found" });
    if (url.pathname === r) return json(200, { name: "rover-firmware", full_name: REPO, html_url: `https://github.com/${REPO}`, description: "Drive firmware for a six-wheel rover.", default_branch: "main", private: false });
    if (url.pathname === `${r}/commits`) return json(200, url.searchParams.get("page") === "1" ? COMMITS : []);
    if (url.pathname === `${r}/readme`) return raw("# Rover firmware\n\nClosed-loop drive control for a six-wheel rover with current limits and a CAN link to the main computer.\n");
    if (url.pathname === `${r}/git/trees/main`) return json(200, { tree: [
      { path: "src", type: "tree" },
      { path: "src/control/loop.c", type: "blob", size: 9000 },
      { path: "src/control/pid.c", type: "blob", size: 4000 },
      { path: "src/can/bus.c", type: "blob", size: 6000 },
      { path: "tests/loop_test.c", type: "blob", size: 20000 },
      { path: "README.md", type: "blob", size: 120 },
    ] });
    if (url.pathname.startsWith(`${r}/contents/`)) return raw("/* the file */\nvoid loop(void) {}\n");
    return json(404, { message: "Not Found" });
  });
  return new Promise((ok) => server.listen(Number(GH.port || 80), () => ok(server)));
}

(async () => {
  const gh = await startGitHub();
  const check = psql(`insert into public.organizations (id, type, name, domain, verification_status) values ('${ORG}', 'company', '${COMPANY}', '${ORG}.test', 'verified');
    insert into public.work_checks (org_id, email, role_title, token_hash, armed_at) values ('${ORG}', 'applicant-${run}@forge.test', '${ROLE}', '${hash}', now()) returning id;`);
  const b = await browser();
  // A phone, held upright.
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message));
  const open = async (t) => { await page.goto(`${BASE}/check/${t}`, { waitUntil: "networkidle" }); };
  const shot = (n) => page.screenshot({ path: `${OUT}/work-check-${n}.png`, fullPage: true }).catch(() => {});
  const col = (c) => psql(`select ${c} from public.work_checks where id = '${check}'`);
  const t0 = Date.now();

  try {
    await step("a link that isn't armed opens nothing", async () => {
      await open(crypto.randomBytes(32).toString("base64url"));
      await page.getByRole("heading", { name: "This link isn't open." }).waitFor({ timeout: 15000 });
    }, page);

    await step("on a phone the link names the company and the role, and says what the applicant controls", async () => {
      await open(token);
      await page.getByRole("heading", { name: `${COMPANY} wants to see your work.` }).waitFor({ timeout: 15000 });
      const text = await page.locator("main").innerText();
      for (const s of [`For the ${ROLE} role.`, "about five minutes", "don't need an account", "You stay in control", "You pick the project.", `You see what ${COMPANY} gets before you send.`, "Free for you, always."]) {
        if (!text.includes(s)) throw new Error(`missing "${s}"`);
      }
      if (/background check|screening/i.test(text)) throw new Error("the page calls it a background check or screening");
      const wide = await page.evaluate(() => document.scrollingElement.scrollWidth);
      if (wide > 390) throw new Error(`the page is ${wide}px wide on a 390px phone`);
      if (col("opened_at is not null") !== "t") throw new Error("the link wasn't marked opened");
      await shot("1-welcome");
    }, page);

    await step("they type their GitHub username, pick a project, and see their share of the commits at once", async () => {
      await page.getByRole("button", { name: "Start" }).click();
      await page.getByRole("heading", { name: "Pick a project" }).waitFor();
      await page.locator("#wc-login").fill("nobody-here");
      await page.getByRole("button", { name: "Show" }).click();
      await page.getByRole("alert").filter({ hasText: "no GitHub account with that username" }).waitFor({ timeout: 15000 });
      await page.locator("#wc-login").fill(LOGIN);
      await page.getByRole("button", { name: "Show" }).click();
      const list = page.getByRole("list", { name: "Your public projects" });
      await list.waitFor({ timeout: 15000 });
      if (await list.getByText("old-thing").count()) throw new Error("an archived project is offered");
      await list.getByRole("button", { name: /rover-firmware/ }).click();
      await page.getByTestId("share").filter({ hasText: "You wrote 83% of the commits (10 of 12)" }).waitFor({ timeout: 15000 });
      await shot("2-pick");
    }, page);

    await step("Torch reads it: three questions from this project, each naming its file or commit, one at a time", async () => {
      await page.getByRole("button", { name: "Use this project" }).click();
      await page.getByTestId("question").waitFor({ timeout: 30000 });
      // No Claude key here, so the questions come from the rules and don't claim to be Torch's.
      await page.getByText("Question 1 of 3 · about your code").waitFor();
      if ((await page.getByTestId("where").innerText()).trim() !== "src/control/loop.c") throw new Error("the first question isn't about the project's main file");
      if (col("state") !== "started") throw new Error("the check isn't started");
      if (col("jsonb_array_length(questions)") !== "3") throw new Error("three questions weren't kept");
      if (col("repo_url || ' ' || github_login") !== `https://github.com/${REPO} ${LOGIN}`) throw new Error("the project wasn't kept");
      if (col("(authorship->>'theirs') || '/' || (authorship->>'total') || ' ' || (authorship->>'proven')") !== "10/12 false") throw new Error("authorship: " + col("authorship"));
      const wheres = JSON.parse(col("questions")).map((q) => q.where);
      if (!wheres.some((w) => /^commit a1a1a1a/.test(w))) throw new Error("no question about their commit: " + wheres.join(" | "));
      await shot("3-question");
    }, page);

    await step("they answer each question, see what the company will get, including Torch's result, name who saw it, and send", async () => {
      const answers = [
        "The loop runs in two stages so the current steps down instead of cutting out, which kept the rover from rolling back on slopes.",
        "Polling missed encoder ticks at full speed so the speed reading jumped around; the interrupt catches every tick.",
        "I'd move the CAN handling onto its own queue so a burst of messages can't starve the control loop.",
      ];
      for (let i = 0; i < 3; i++) {
        await page.getByText(`Question ${i + 1} of 3`).waitFor();
        await page.locator("#wc-answer").fill(answers[i]);
        await page.getByRole("button", { name: i < 2 ? "Next question" : "Review what you'll send" }).click();
      }
      await page.getByRole("heading", { name: `This is what ${COMPANY} will see` }).waitFor();
      await page.getByTestId("review-share").filter({ hasText: "83% (10 of 12)" }).waitFor({ timeout: 15000 });
      if (!(await page.locator("dl").innerText()).includes("3 of 3")) throw new Error("the review doesn't count three answers");
      // The review doesn't hide what else the company gets: Torch's result, its reasons and warning signs.
      if (!/a short result \(green, yellow or red\) with its reasons and any warning signs/.test(await page.getByTestId("also-shown").innerText())) throw new Error("the review doesn't say the company gets Torch's result");
      if (/exactly what/i.test(await page.locator("main").innerText())) throw new Error("the page still promises exactly what the company sees");
      if (!(await page.locator("main").innerText()).includes("We keep this with your check. Nobody is emailed yet.")) throw new Error("the voucher line doesn't say what happens");
      await page.locator("#wc-voucher").fill("mentor@demo.edu");
      await shot("4-review");
      await page.getByRole("button", { name: `Send to ${COMPANY}` }).click();
      await page.getByRole("heading", { name: "Sent. Nice work." }).waitFor({ timeout: 30000 });
      if (!(await page.getByRole("link", { name: /Save it to my record/ }).getAttribute("href")).startsWith("/signup")) throw new Error("no way to save it to a record");
      await shot("5-done");
    }, page);

    await step("the check holds the questions, the answers and a result with three plain reasons", async () => {
      const [state, qs, as, result, reasons, reader, follow, voucher] = col(
        "state || '|' || jsonb_array_length(questions) || '|' || jsonb_array_length(answers) || '|' || coalesce(result, '') || '|' || jsonb_array_length(reasons) || '|' || coalesce(report->>'reader', '') || '|' || coalesce(jsonb_array_length(report->'follow_ups'), 0) || '|' || voucher_email",
      ).split("|");
      if (state !== "reported") throw new Error(`state ${state}`);
      if (qs !== "3" || as !== "3") throw new Error(`${qs} questions, ${as} answers`);
      if (result !== "green") throw new Error(`result ${result}: ${col("reasons")}`);
      if (reasons !== "3") throw new Error(`${reasons} reasons`);
      if (reader !== "rules") throw new Error(`read by ${reader}: without Claude the report must say the rules read it`);
      if (Number(follow) !== 0) throw new Error("the report still suggests interview questions"); // removed 2027-01-01
      if (voucher !== "mentor@demo.edu") throw new Error(`voucher ${voucher}`);
      const report = JSON.parse(col("report"));
      // The keys the company's page reads (BRA-133): the project and one note per question.
      if (report.project?.name !== "rover-firmware") throw new Error("report project: " + JSON.stringify(report.project));
      if (report.notes?.length !== 3 || !report.notes.every((n) => n.matches === null && n.note)) throw new Error("report notes: " + JSON.stringify(report.notes));
      if (!JSON.parse(col("answers")).every((x) => x.length >= 10)) throw new Error("the answers weren't kept");
      if (/background check|screening/i.test(JSON.stringify(report))) throw new Error("the report calls it a background check or screening");
    }, page);

    await step("opened again, the link says it's sent and can't be sent twice", async () => {
      await open(token);
      await page.getByRole("heading", { name: "Sent." }).waitFor({ timeout: 15000 });
      if (await page.getByRole("button", { name: "Start" }).count()) throw new Error("it can be started again");
      if (page.errs.length) throw new Error("page errors: " + page.errs.join("; ").slice(0, 200));
    }, page);
    console.log(`applicant journey took ${Math.round((Date.now() - t0) / 1000)}s of server time`);
  } finally {
    psql(`delete from public.work_checks where org_id = '${ORG}'; delete from public.organizations where id = '${ORG}';`);
    await b.close();
    gh.close();
    summary();
  }
})();
