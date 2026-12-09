// Class projects: the professor signs at the start and the end (supabase/class-signoffs.sql, Linear BRA-9).
// 1. A student asks the professor to sign the team's plan from the project page; the team never sees the
//    professor's address.
// 2. The professor signs the plan by link, signed out, on a phone; a used link can't sign again.
// 3. At the end the student asks for the result (three results, one kept private) in one email; the
//    professor signs each from the same page.
// 4. Both signatures show on the project (with who and when; a classmate sees "Private milestone"), the
//    class page, the dean's School page and evidence export, and the public showcase (public project
//    only, never the private result).
// The emails: with the app's local outbox on (BRAZEWORK_LOCAL_OUTBOX=1, and E2E_OUTBOX naming the same
// file as BRAZEWORK_OUTBOX_FILE), the links come from the emails the app sent. With email off (CI), the
// app says so and leaves nothing waiting; the student's ask is then made as the student (which can't
// choose a link), and the spec does the server's part with the service role: it arms the ask with a link
// it made (arm_class_ask), as the server does before it emails that link to the professor.
const crypto = require("crypto"), fs = require("fs"), { execSync } = require("child_process");
const { BASE, step, browser, as, go, summary } = require("./lib.cjs");

const STACK = process.env.E2E_STACK || "forge-e2e";
const GW = process.env.E2E_GATEWAY_PORT || "54321";
const OUTBOX = process.env.E2E_OUTBOX || "";
const psql = (sql) => execSync(`docker exec -i ${STACK}-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();
const last = (out) => out.split("\n").pop();
const tok = () => { const t = crypto.randomBytes(32).toString("base64url"); return [t, crypto.createHash("sha256").update(t).digest("hex")]; };
const ANON = fs.readFileSync(require("path").join(__dirname, ".anon-key"), "utf8").trim();
const ben = psql("select id from auth.users where email = 'ben@forge.test'");
const maya = psql("select id from auth.users where email = 'maya@forge.test'");
const josh = psql("select id from auth.users where email = 'josh@forge.test'");
const run = Date.now().toString(36);
const domain = `signoff-${run}.edu`, school = `Signoff State ${run}`, dean = `dean@${domain}`;
const cls = `cls-signoff-${run}`, project = `pj-signoff-${run}`, projectTitle = `Wind tunnel balance ${run}`;
const plan = `We will build a six-axis force balance for the school tunnel, calibrate it against dead weights, and report drag within half a percent (${run}).`;
const results = [
  { id: `ms-signoff-${run}-1`, title: `Balance reads drag within 0.5% (${run})`, private: false },
  { id: `ms-signoff-${run}-2`, title: `Tunnel run at 30 m/s (${run})`, private: false },
  { id: `ms-signoff-${run}-3`, title: `Supplier load test under NDA (${run})`, private: true },
];
const outboxLines = () => (OUTBOX && fs.existsSync(OUTBOX) ? fs.readFileSync(OUTBOX, "utf8").split("\n").filter(Boolean) : []);
// The newest email to the professor since `from`, and the link in it.
function linkFromOutbox(from, re) {
  const mail = outboxLines().slice(from).map((l) => JSON.parse(l)).filter((e) => e.to === "maya@forge.test").pop();
  const m = mail && mail.text.match(re);
  if (!m) throw new Error("no email to the professor with a link in the outbox");
  return m[1];
}
const phoneFits = async (p) => { const w = await p.evaluate(() => document.documentElement.scrollWidth); if (w > 390) throw new Error(`scrolls sideways on a phone (${w}px)`); };

(async () => {
  // signoff-<run>.edu runs Brazework: an official, verified school whose dean is its campus admin. Maya
  // teaches ME 410 there; Ben and Josh are in it. Ben's group project is public (he opted in).
  psql(`insert into public.school_domains (domain, school) values ('${domain}', '${school}') on conflict (domain) do update set school = excluded.school`);
  const r = await fetch(`http://localhost:${GW}/auth/v1/signup`, { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email: dean, password: "forge-test-pass-1", data: { accountType: "student", firstName: "Dee", lastName: "Dean", birthday: "1980-01-01" } }) });
  if (!r.ok) throw new Error(`sign-up for the dean: ${r.status}`);
  psql(`do $$ declare d uuid := (select id from auth.users where email = '${dean}'); org text; begin
    update public.profiles set onboarded = true where id = d;
    insert into public.organizations (type, name, domain, official, verification_status, created_by) values ('school', '${school}', '${domain}', true, 'verified', d) returning id into org;
    insert into public.organization_admins (org_id, uid) values (org, d);
    insert into public.school_admins (domain, uid, role) values ('${domain}', d, 'admin') on conflict do nothing;
    insert into public.school_faculty (domain, email, name, title) values ('${domain}', 'maya@forge.test', 'Maya Patel', 'Professor') on conflict do nothing;
    insert into public.communities (id, name, type, privacy, owner_id, school_domain, course, term)
      values ('${cls}', 'ME 410 · Capstone Design', 'class', 'approval', '${maya}', '${domain}', 'ME 410', 'Spring 2027');
    insert into public.community_members (community_id, uid, role) values ('${cls}', '${maya}', 'owner'), ('${cls}', '${ben}', 'member'), ('${cls}', '${josh}', 'member');
    insert into public.projects (id, owner_id, title, summary, community_id, private) values ('${project}', '${ben}', '${projectTitle}', 'A six-axis balance.', '${cls}', false);
  end $$;`);

  const b = await browser();
  const page = await as(b, "ben@forge.test");
  let planTok = "";

  await step("a student asks the professor to sign the plan from the project page", async () => {
    await go(page, `/projects/${project}`);
    const s = page.locator("#class-signoffs");
    await s.getByText("Signed at the start and the end").waitFor({ timeout: 15000 });
    await s.getByText(/Together they help as evidence for ABET/).waitFor();
    await s.getByRole("button", { name: "Ask Maya to sign the plan" }).click();
    await s.getByLabel("What your team will build").fill(plan);
    const before = outboxLines().length;
    await s.getByRole("button", { name: "Send the plan to Maya" }).click();
    if (OUTBOX) {
      await s.getByRole("status").filter({ hasText: /Asked\. We emailed Maya Patel/ }).waitFor({ timeout: 15000 });
      planTok = linkFromOutbox(before, /\/plan\/([A-Za-z0-9_-]{43})/);
    } else {
      // Email is off: the app says so and leaves nothing waiting; the ask is then made as the server would.
      await s.getByRole("alert").filter({ hasText: /Email isn't available/ }).waitFor({ timeout: 15000 });
      if (psql(`select count(*) from public.class_plans where project_id = '${project}'`) !== "0") throw new Error("an ask was left waiting with no email");
      const id = last(psql(`select set_config('request.jwt.claim.sub', '${ben}', false); select public.request_class_plan('${project}', '${plan}');`));
      const [t, h] = tok(); planTok = t;
      if (last(psql(`set role service_role; select public.arm_class_ask('plan', ${id}, '${h}');`)) !== "t") throw new Error("the server couldn't arm the ask");
    }
    const row = psql(`select state || '|' || email || '|' || (armed_at is not null) from public.class_plans where project_id = '${project}'`);
    if (row !== "asked|maya@forge.test|true") throw new Error("the ask: " + row);
    const text = await page.locator("main").innerText();
    if (text.includes("maya@forge.test")) throw new Error("the team sees the professor's address");
  }, page);

  await step("the professor signs the plan by link, signed out, on a phone", async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/plan/${planTok}`, { waitUntil: "networkidle" });
    await p.getByRole("heading", { name: projectTitle }).waitFor({ timeout: 15000 });
    await p.getByText("as the professor of ME 410 · Capstone Design").waitFor();
    await p.getByRole("article", { name: "The team's plan" }).getByText(plan).waitFor();
    await phoneFits(p);
    const ref = await p.evaluate(() => document.querySelector('meta[name="referrer"]')?.getAttribute("content"));
    if (ref !== "no-referrer") throw new Error("referrer: " + ref);
    await p.getByLabel("Your name").fill("Maya Patel");
    await p.getByLabel(/Your role/).fill("Professor");
    await p.getByLabel(/A note to the team/).fill("Good scope. Calibrate before the first tunnel run.");
    await p.getByRole("button", { name: "Sign the plan" }).click();
    await p.getByRole("status").filter({ hasText: /Signed\./ }).waitFor({ timeout: 15000 });
    // The link is used: opening it again can't sign twice.
    await p.goto(`${BASE}/plan/${planTok}`, { waitUntil: "networkidle" });
    await p.getByRole("heading", { name: /You signed this plan/ }).waitFor({ timeout: 15000 });
    if (await p.getByRole("button", { name: "Sign the plan" }).count()) throw new Error("a used link still offers to sign");
    await p.goto(`${BASE}/plan/${"x".repeat(43)}`, { waitUntil: "networkidle" });
    await p.getByRole("heading", { name: "This link isn't valid." }).waitFor({ timeout: 10000 });
    await ctx.close();
    const row = psql(`select state || '|' || signer_name || '|' || signer_title from public.class_plans where project_id = '${project}'`);
    if (row !== "signed|Maya Patel|Professor") throw new Error("after signing: " + row);
  });

  await step("the project shows the plan signed, by whom and when; the team was told", async () => {
    await go(page, `/projects/${project}`);
    const s = page.locator("#class-signoffs");
    await s.getByText(/Plan signed by/).waitFor({ timeout: 15000 });
    await s.getByText("Maya Patel", { exact: true }).first().waitFor();
    const when = await s.locator("time").first().getAttribute("datetime");
    if (!when) throw new Error("no date on the plan's signature");
    await go(page, "/notifications");
    await page.getByText(/Maya Patel signed your team's plan/).first().waitFor({ timeout: 15000 });
  }, page);

  // Ben logs three results on the class (one he keeps private), as the milestone form would.
  psql(`select set_config('request.jwt.claim.sub', '${ben}', false);
    insert into public.milestones (id, project_id, community_id, title, detail, evidence, private) values
    ${results.map((m, i) => `('${m.id}', '${project}', '${cls}', '${m.title}', 'Result ${i + 1}', 'https://example.com/r${i + 1}', ${m.private})`).join(",\n")};`);

  let firstTok = "";
  await step("at the end, the student asks the professor to sign the result: three results, one email", async () => {
    await go(page, `/projects/${project}`);
    const s = page.locator("#class-signoffs");
    await s.getByRole("button", { name: "Ask Maya to sign the result" }).click();
    for (const m of results) await s.getByRole("checkbox", { name: m.title }).waitFor();
    const before = outboxLines().length;
    await s.getByRole("button", { name: "Send 3 results to Maya" }).click();
    if (OUTBOX) {
      await s.getByRole("status").filter({ hasText: /Asked\. We emailed Maya Patel once about 3 results/ }).waitFor({ timeout: 15000 });
      if (outboxLines().length - before !== 1) throw new Error("more than one email for one sign-off");
      firstTok = linkFromOutbox(before, /\/vouch\/([A-Za-z0-9_-]{43})/);
    } else {
      await s.getByRole("alert").filter({ hasText: /Email isn't available/ }).waitFor({ timeout: 15000 });
      if (psql(`select count(*) from public.milestone_vouches where class_id = '${cls}' and state = 'asked'`) !== "0") throw new Error("asks were left waiting with no email");
      const ids = psql(`select set_config('request.jwt.claim.sub', '${ben}', false);\n${results.map((m) => `select public.request_class_result('${m.id}');`).join("\n")}`).split("\n").slice(-3);
      const arms = ids.map((id, i) => { const [t, h] = tok(); if (i === 0) firstTok = t; return `select public.arm_class_ask('result', ${id}, '${h}');`; }).join("\n");
      if (psql(`set role service_role;\n${arms}`).split("\n").some((x) => x !== "t")) throw new Error("the server couldn't arm the asks");
    }
    const n = psql(`select count(*) || '|' || bool_and(email = 'maya@forge.test' and relationship = 'professor' and armed_at is not null) from public.milestone_vouches where class_id = '${cls}' and state = 'asked'`);
    if (n !== "3|true") throw new Error("the asks: " + n);
  }, page);

  await step("the professor signs each result they saw, from the one link, signed out", async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/vouch/${firstTok}`, { waitUntil: "networkidle" });
    await p.getByText("as the professor of ME 410 · Capstone Design, to sign the result of their class project").waitFor({ timeout: 15000 });
    await phoneFits(p);
    const first = p.locator("form").first();
    await first.getByLabel("Your name").fill("Maya Patel");
    await first.getByLabel(/Your role/).fill("Professor");
    await first.getByLabel("What did you see them do?").fill("I watched the calibration in the lab and checked the readings against the reference loads.");
    await first.getByLabel("How do you know their work?").fill("I teach their ME 410 capstone");
    await first.getByRole("button", { name: "Sign it", exact: true }).click();
    await p.getByText("Your signature is on their record").waitFor({ timeout: 15000 });
    const more = p.locator('section[aria-labelledby="more-h"]');
    // Other asks to the same address may be waiting too (other specs on the stack); these two are ours.
    await more.getByText(/more asks? (is|are) waiting for you/).waitFor();
    await more.getByLabel("Your name").fill("Maya Patel");
    for (const m of results.slice(1)) {
      const li = more.getByRole("listitem", { name: m.title });
      await li.getByText("Sign", { exact: true }).click();
      await li.getByLabel("What did you see them do?").fill("I was there for this one and saw it work myself in the lab.");
      await li.getByLabel("How do you know their work?").fill("I teach their ME 410 capstone");
    }
    await more.getByRole("button", { name: "Answer these 2" }).click();
    await more.getByText("Done: 2 answered. Thank you.").waitFor({ timeout: 15000 });
    await ctx.close();
    const rows = psql(`select string_agg(status || ':' || reviewer_role, ',') from public.milestones where project_id = '${project}'`);
    if (rows !== "verified:professor,verified:professor,verified:professor") throw new Error("after signing: " + rows);
  });

  await step("the project shows both signatures; a classmate sees the private result as \"Private milestone\"", async () => {
    await go(page, `/projects/${project}`);
    const s = page.locator("#class-signoffs");
    await s.getByText(/3 results signed by/).waitFor({ timeout: 15000 });
    await s.getByText(results[2].title).waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await go(page, `/projects/${project}`);
    await page.locator("#class-signoffs").getByText(/Plan signed by/).waitFor({ timeout: 15000 });
    await phoneFits(page);
    await page.setViewportSize({ width: 1440, height: 950 });
    const mate = await as(b, "josh@forge.test");
    try {
      await go(mate, `/projects/${project}`);
      const m = mate.locator("#class-signoffs");
      await m.getByText(/3 results signed by/).waitFor({ timeout: 15000 });
      await m.getByText("Private milestone").waitFor();
      if (await mate.getByText(results[2].title).count()) throw new Error("a classmate sees the private result's title");
    } finally { await mate.context().close(); }
  }, page);

  await step("the class page lists the project with both signatures", async () => {
    const prof = await as(b, "maya@forge.test");
    try {
      await go(prof, `/c/${cls}`);
      const s = prof.locator("#signoffs");
      await s.getByText("Signed at the start and the end").waitFor({ timeout: 15000 });
      await s.getByText("1 plan signed · 1 signed at the end", { exact: false }).waitFor();
      await s.getByText(new RegExp(`Plan signed by Maya Patel, .* · 3 results signed by Maya Patel`)).waitFor();
    } finally { await prof.context().close(); }
  });

  await step("the dean's School page and evidence export show both; the private result stays private", async () => {
    const d = await as(b, dean);
    try {
      // The plan and result sign-offs moved to the portal's Capstone tab (Sponsors for the school's admins).
      await go(d, "/school?tab=capstone");
      const s = d.locator("#class-signoffs");
      await s.getByText("Class projects, signed at the start and the end").waitFor({ timeout: 20000 });
      await s.getByText(`Plan: ${projectTitle}`).waitFor();
      await s.getByText(results[0].title).waitFor();
      if (await d.getByText(results[2].title).count()) throw new Error("the School page shows the private result's title");
      const csv = await (await d.request.get(`${BASE}/school/evidence`)).text();
      if (!csv.includes('"Class sign-off"')) throw new Error("no Class sign-off column");
      if (!csv.includes('"Project plan"') || !csv.includes('"Plan, signed at the start"') || !csv.includes(plan)) throw new Error("no plan row in the export");
      if ((csv.match(/"Result, signed at the end"/g) ?? []).length !== 3) throw new Error("the export doesn't mark the three results");
      if (!csv.includes('"Private milestone"') || csv.includes("Supplier load test")) throw new Error("the export shows the private result");
    } finally { await d.context().close(); }
  });

  await step("the public showcase shows the signed plan and the results signed at the end, never the private one", async () => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
    const p = await ctx.newPage();
    await p.goto(`${BASE}/showcase/${domain}`, { waitUntil: "networkidle" });
    await p.getByRole("heading", { name: "Class projects, signed at the start" }).waitFor({ timeout: 20000 });
    await p.getByText(projectTitle).first().waitFor();
    await p.getByText(/Plan signed by/).first().waitFor();
    await p.getByText(results[0].title).waitFor();
    if (!(await p.getByText(/Signed at the end by/).count())) throw new Error("no result says it was signed at the end");
    const text = await p.locator("main").innerText();
    if (text.includes("Supplier load test") || text.includes("six-axis force balance")) throw new Error("the showcase shows the private result or the plan's text");
    await phoneFits(p);
    await ctx.close();
  });

  // Home's "Ask for a signature" (BRA-103) and the professor as a one-tap signer (BRA-104): /ask lists
  // Ben's projects; the class project opens Add milestone with Maya picked, no email to type, and the
  // result lands on the class with the professor asked.
  await step("/ask picks the project, and on a class project the professor is one tap: no email, asked on the class", async () => {
    await go(page, "/ask");
    const row = page.getByRole("list", { name: "Your projects" }).getByRole("link", { name: new RegExp(projectTitle) });
    if ((await row.getAttribute("href")) !== `/projects/${project}?ask=1#milestones`) throw new Error(`the class project's row: ${await row.getAttribute("href")}`);
    await row.click();
    const dialog = page.locator("dialog[open]");
    await dialog.getByRole("radio", { name: /Maya Patel/, checked: true }).waitFor({ timeout: 15000 });
    if (await dialog.locator('input[name="vouchEmail"]').count()) throw new Error("the professor path asks for an email");
    const title = `One-tap result ${run}`;
    await dialog.locator('input[name="title"]').fill(title);
    await dialog.locator('input[name="evidence"]').fill("https://github.com/acme/balance/pull/7");
    const before = outboxLines().length;
    await dialog.getByRole("button", { name: "Ask them to sign" }).click();
    await dialog.getByRole("heading", { name: "Sent for signing" }).waitFor({ timeout: 15000 });
    const m = psql(`select community_id || '|' || status from public.milestones where owner_id = '${ben}' and title = '${title}'`);
    if (m !== `${cls}|pending`) throw new Error(`the result: ${m}`);
    if (OUTBOX) {
      const ask = psql(`select count(*) from public.milestone_vouches v join public.milestones m on m.id = v.milestone_id where m.title = '${title}' and v.class_id = '${cls}' and v.state = 'asked' and v.email = 'maya@forge.test'`);
      if (ask !== "1") throw new Error(`the professor's ask: ${ask}`);
      linkFromOutbox(before, /\/vouch\/([A-Za-z0-9_-]{43})/);
    }
  }, page);

  psql(`delete from public.notifications where project_id = '${project}';
    delete from public.projects where id = '${project}'; delete from public.communities where id = '${cls}';
    delete from public.school_admins where domain = '${domain}'; delete from public.school_faculty where domain = '${domain}';
    delete from public.organization_admins where org_id in (select id from public.organizations where domain = '${domain}');
    delete from public.organizations where domain = '${domain}';
    delete from public.school_domains where domain = '${domain}';
    delete from auth.users where email = '${dean}';`);
  await b.close();
  summary();
})();
