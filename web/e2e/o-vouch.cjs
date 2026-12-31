// Vouches (supabase/vouches.sql, Linear FIX-94): proof without a club.
// 1. The person asked opens their link signed out, sees the milestone and its evidence, answers the
//    two questions and vouches; the milestone is verified with their name, role and domain; the link
//    can't be used again.
// 2. The member sees "Signed by …" on their profile.
// 3. Asking from the app: a throwaway inbox is refused, and when the email can't go out (it's off in this
//    stack), nothing is left waiting.
// 4. Log it now, ask later (BRA-110): "Just log it" saves a draft with no evidence and nobody asked; a
//    visitor doesn't see it; /ask lists it under "Not signed yet"; on the milestone, add evidence, then ask.
//    With email off (CI) the ask is refused and it stays not signed; with the local outbox on
//    (E2E_OUTBOX) it waits for the signer. A teammate's own draft, on a project they don't own, gets
//    the same ask.
// 5. Shown as not signed (BRA-112): logged with "Show it on my profile now", a visitor sees it on the
//    public project labeled "Not signed"; hidden again, they don't; it never counts as signed.
// 6. Owner controls follow the milestone (BRA-119): on a teammate's shown, pending milestone, the
//    teammate gets Share and the project owner gets none of the owner controls.
// The ask is seeded straight into the database with a known link, because the real link only ever
// exists in the email.
const crypto = require("crypto"), { execSync } = require("child_process");
const { BASE, step, browser, as, go, summary, openTools, openEdit } = require("./lib.cjs");

const psql = (sql) => execSync("docker exec -i forge-e2e-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA", { input: sql }).toString().trim();
const ben = psql("select id from auth.users where email = 'ben@forge.test'");
const token = crypto.randomBytes(32).toString("base64url");
const hash = crypto.createHash("sha256").update(token).digest("hex");
const title = `Vouch e2e: thrust stand within 2% (${Date.now()})`;

(async () => {
  const b = await browser();

  await step("seed: a clubless milestone and an ask with a known link", async () => {
    const ms = psql(`select set_config('request.jwt.claim.sub', '${ben}', false);
      insert into public.milestones (project_id, community_id, title, detail, evidence, private)
      values ('p1', null, '${title}', 'Calibrated against reference weights', 'https://github.com/acme/rig/pull/9', false) returning id;`).split("\n").pop();
    psql(`insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash) values ('${ms}', '${ben}', 'prof.lee@utexas.edu', 'professor', '${hash}');`);
  });

  // BRA-105: a chip puts the cursor at the end of its own field, so typing continues the sentence there,
  // even when another field had the cursor. On a desktop and on a phone-sized screen; nothing is sent.
  for (const [label, viewport] of [["desktop", { width: 1280, height: 900 }], ["phone", { width: 375, height: 812 }]]) {
    await step(`a quick-answer chip types into its own field (${label})`, async () => {
      const ctx = await b.newContext({ viewport, hasTouch: label === "phone" });
      const page = await ctx.newPage();
      await page.goto(`${BASE}/vouch/${token}`, { waitUntil: "networkidle" });
      const saw = page.getByLabel("What did you see them do?"), knows = page.getByLabel("How do you know their work?");
      await knows.click();
      await page.getByRole("button", { name: "I saw them…" }).click();
      await page.keyboard.type("run the thrust stand");
      if ((await saw.inputValue()) !== "I saw them run the thrust stand") throw new Error(`the saw field reads "${await saw.inputValue()}"`);
      if ((await knows.inputValue()) !== "") throw new Error(`typing landed in "How do you know their work?": "${await knows.inputValue()}"`);
      await page.getByRole("button", { name: "I'm their professor…" }).click();
      await page.keyboard.type("in ME 410");
      if ((await knows.inputValue()) !== "I'm their professor in ME 410") throw new Error(`the knows field reads "${await knows.inputValue()}"`);
      await ctx.close();
    });
  }

  await step("the person asked opens the link signed out and vouches", async () => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/vouch/${token}`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: title }).waitFor({ timeout: 15000 });
    if (!(await page.getByText("github.com/acme/rig/pull/9").isVisible())) throw new Error("the evidence link isn't shown");
    const ref = await page.evaluate(() => document.querySelector('meta[name="referrer"]')?.getAttribute("content"));
    if (ref !== "no-referrer") throw new Error(`the page should not send its URL on as a referrer (got ${ref})`);
    await page.getByLabel("Your name").fill("Dr. Priya Lee");
    await page.getByLabel("Your role").fill("Assistant Professor");
    await page.getByLabel("What did you see them do?").fill("I watched the calibration run in the propulsion lab; the readings matched the reference weights.");
    await page.getByLabel("How do you know their work?").fill("I'm his research advisor");
    await page.getByRole("button", { name: "Sign it", exact: true }).click();
    await page.getByText("Your signature is on their record").waitFor({ timeout: 15000 });
    const row = psql(`select status || '|' || vouched_by from public.milestones where title = '${title}'`);
    if (row !== "verified|Dr. Priya Lee, Assistant Professor · utexas.edu") throw new Error("milestone after vouching: " + row);
    await page.reload({ waitUntil: "networkidle" });
    await page.getByText("You've already signed this").waitFor({ timeout: 10000 });
    await ctx.close();
  });

  await step("an unknown link shows nothing", async () => {
    const ctx = await b.newContext(); const page = await ctx.newPage();
    await page.goto(`${BASE}/vouch/${"x".repeat(43)}`, { waitUntil: "networkidle" });
    await page.getByText("This link isn't valid.").waitFor({ timeout: 10000 });
    await ctx.close();
  });

  const page = await as(b, "ben@forge.test");
  await step("the member sees who vouched on their profile", async () => {
    await go(page, `/u/${ben}`);
    await page.locator("#proof > summary").click(); // the signed results fold (profile-parts.tsx), since the Portfolio has no tabs now
    await page.getByText("Assistant Professor, utexas.edu, saw it and signed").first().waitFor({ timeout: 15000 });
  }, page);

  // The signature moment: the notification names the person who signed (it used to read " verified
  // your milestone", with a blank where a club's name goes).
  await step("the member's notification says who signed", async () => {
    await go(page, "/notifications");
    await page.getByText("Dr. Priya Lee signed your result").first().waitFor({ timeout: 15000 });
  }, page);

  // A work email can sign (supabase/work-email-signers.sql): someone who works asks their tech lead,
  // whose company isn't verified on Brazework, and the signature says so wherever it shows.
  await step("a tech lead at a company that isn't verified here signs, and the signature says so", async () => {
    const t3 = `Vouch e2e: checkout p95 down to 310 ms (${Date.now()})`;
    const tok3 = crypto.randomBytes(32).toString("base64url");
    const ms = psql(`select set_config('request.jwt.claim.sub', '${ben}', false);
      insert into public.milestones (project_id, community_id, title, detail, evidence, private)
      values ('p1', null, '${t3}', 'Before and after on the dashboard', 'https://github.com/acme/checkout/pull/1187', false) returning id;`).split("\n").pop();
    // Kinds (step 86): a work address is work, a personal one is personal, a throwaway inbox can't sign.
    const ok = psql("select public.vouch_email_kind('sam.rivera@northwind-payments.io') || '|' || public.vouch_email_kind('sam.rivera@gmail.com') || '|' || public.vouch_email_kind('x@mailinator.com')");
    if (ok !== "work|personal|") throw new Error("address kinds: " + ok);
    psql(`insert into public.milestone_vouches (milestone_id, requested_by, email, relationship, token_hash) values ('${ms}', '${ben}', 'sam.rivera@northwind-payments.io', 'manager', '${crypto.createHash("sha256").update(tok3).digest("hex")}');`);
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const signer = await ctx.newPage();
    await signer.goto(`${BASE}/vouch/${tok3}`, { waitUntil: "networkidle" });
    await signer.getByRole("heading", { name: t3 }).waitFor({ timeout: 15000 });
    await signer.getByLabel("Your name").fill("Sam Rivera");
    await signer.getByLabel("Your role").fill("Staff Engineer");
    await signer.getByLabel("What did you see them do?").fill("I reviewed the PRs and watched p95 drop on the dashboard after the deploy.");
    await signer.getByLabel("How do you know their work?").fill("I'm his tech lead");
    await signer.getByRole("button", { name: "Sign it", exact: true }).click();
    await signer.getByText("Your signature is on their record").waitFor({ timeout: 15000 });
    await ctx.close();
    await go(page, `/u/${ben}`);
    await page.locator("#proof > summary").click(); // the signed results fold (profile-parts.tsx), since the Portfolio has no tabs now
    await page.getByText("Staff Engineer, northwind-payments.io (company not verified), saw it and signed").first().waitFor({ timeout: 15000 });
  }, page);

  await step("asking from the app: a throwaway inbox is refused; with email off, nothing is left waiting", async () => {
    await go(page, `/u/${ben}`);
    await openEdit(page);
    await page.getByRole("button", { name: "Add milestone" }).first().click();
    const dialog = page.locator("dialog[open]");
    await dialog.getByRole("radio", { name: /Someone who saw it/ }).click();
    const t2 = `Vouch e2e ask (${Date.now()})`;
    await dialog.locator('input[name="title"]').fill(t2);
    await dialog.locator('input[name="evidence"]').fill("https://github.com/acme/rig/pull/11");
    await dialog.locator('input[name="vouchEmail"]').fill("prof.lee@mailinator.com");
    await dialog.getByRole("button", { name: "Ask them to sign" }).click();
    await dialog.getByRole("alert").waitFor({ timeout: 15000 });
    const msg1 = await dialog.getByRole("alert").innerText();
    if (!/throwaway inbox|isn't available/.test(msg1)) throw new Error("unexpected message for a throwaway inbox: " + msg1);
    await dialog.locator('input[name="vouchEmail"]').fill("prof.lee@utexas.edu");
    await dialog.getByRole("button", { name: "Ask them to sign" }).click();
    await page.waitForTimeout(1500);
    const left = psql(`select count(*) from public.milestones where title = '${t2}'`);
    if (left !== "0") throw new Error(`a milestone was left waiting on an ask that never went out (${left})`);
  }, page);

  const later = `Log-later e2e: first spin of the reaction wheel (${Date.now()})`;
  await step("just log it: no evidence, nobody asked, only Ben sees it", async () => {
    await go(page, "/projects/p1");
    await page.getByRole("button", { name: "Add milestone" }).first().click();
    const dialog = page.locator("dialog[open]");
    await dialog.getByRole("radio", { name: /Just log it/ }).click();
    await dialog.locator("[data-later-note]").waitFor();
    await dialog.locator('input[name="title"]').fill(later);
    // Kept to himself: not shown as not signed (BRA-112's choice, on by default).
    await dialog.getByLabel("Show it on my profile now, as not signed").uncheck();
    await dialog.getByRole("button", { name: "Log it" }).click();
    await dialog.getByRole("heading", { name: "Logged" }).waitFor({ timeout: 15000 });
    const row = psql(`select status || '|' || coalesce(community_id, '') || '|' || evidence from public.milestones where title = '${later}'`);
    if (row !== "draft||") throw new Error(`logged for later: ${row}`);
    await dialog.getByRole("button", { name: "Done" }).click();
  }, page);

  await step("a visitor doesn't see what isn't signed yet", async () => {
    const maya = await as(b, "maya@forge.test");
    await go(maya, `/u/${ben}`);
    await maya.getByRole("heading").first().waitFor({ timeout: 15000 });
    if (await maya.getByText(later).count()) throw new Error("a visitor sees a milestone nobody signed");
    await go(maya, "/projects/p1");
    if (await maya.getByText(later).count()) throw new Error("a visitor sees it on the project");
    await maya.context().close();
  });

  await step("/ask lists it under Not signed yet; on the milestone, evidence first, then the ask", async () => {
    await go(page, "/ask");
    await page.getByText("Getting ready to apply?").waitFor({ timeout: 15000 });
    await page.getByRole("list", { name: "Not signed yet" }).getByRole("link", { name: new RegExp(later.replace(/[()]/g, "\\$&")) }).click();
    await page.waitForURL(/\/projects\/p1#milestone-/, { timeout: 15000 });
    const row = page.locator('li[id^="milestone-"]', { has: page.getByText(later, { exact: true }) });
    await row.locator("[data-unsigned]").getByText("Not signed yet · only you see it").waitFor({ timeout: 15000 });
    await row.getByRole("button", { name: "Add evidence" }).click();
    await row.getByLabel("Evidence link").fill("https://github.com/acme/rig/pull/12");
    await row.getByRole("button", { name: "Save evidence" }).click();
    await row.getByRole("button", { name: "Ask someone to sign", exact: true }).click();
    await row.getByLabel("Signer’s email").fill("prof.lee@utexas.edu");
    await row.getByRole("button", { name: "Send signature request" }).click();
    if (process.env.E2E_OUTBOX) {
      await row.getByText("Signature request sent.").waitFor({ timeout: 15000 });
      await row.getByText("Waiting for a signature").waitFor();
      const st = psql(`select m.status || '|' || v.state from public.milestones m join public.milestone_vouches v on v.milestone_id = m.id where m.title = '${later}'`);
      if (st !== "pending|asked") throw new Error(`after asking: ${st}`);
    } else {
      await row.getByRole("alert").getByText(/Email isn't available/).waitFor({ timeout: 15000 });
      // Evidence added after logging goes with the milestone's other links (milestone-late-evidence.sql).
      const st = psql(`select status || '|' || (evidence || coalesce(evidence_items -> 0 ->> 'url', '')) from public.milestones where title = '${later}'`);
      if (st !== "draft|https://github.com/acme/rig/pull/12") throw new Error(`with email off it should stay not signed, with its evidence: ${st}`);
    }
    psql(`delete from public.milestones where title = '${later}'`);
  }, page);

  await step("a teammate logs one on Ben's project and can ask about it later", async () => {
    const josh = psql("select id from auth.users where email = 'josh@forge.test'");
    const t4 = `Log-later e2e: teammate bench test (${Date.now()})`;
    // Only a membership this step adds is removed after.
    const had = psql(`select count(*) from public.project_members where project_id = 'p1' and uid = '${josh}'`) !== "0";
    if (!had) psql(`insert into public.project_members (project_id, uid, role) values ('p1', '${josh}', 'member')`);
    const jp = await as(b, "josh@forge.test");
    try {
      await go(jp, "/projects/p1");
      await jp.getByRole("button", { name: "Add milestone" }).first().click();
      const dialog = jp.locator("dialog[open]");
      await dialog.getByRole("radio", { name: /Just log it/ }).click();
      await dialog.locator('input[name="title"]').fill(t4);
      await dialog.locator('input[name="evidence"]').fill("https://github.com/acme/rig/pull/14");
      await dialog.getByLabel("Show it on my profile now, as not signed").uncheck();
      await dialog.getByRole("button", { name: "Log it" }).click();
      await dialog.getByRole("heading", { name: "Logged" }).waitFor({ timeout: 15000 });
      await dialog.getByRole("button", { name: "Done" }).click();
      await jp.reload({ waitUntil: "networkidle" });
      const row = jp.locator('li[id^="milestone-"]', { has: jp.getByText(t4, { exact: true }) });
      await row.getByRole("button", { name: "Ask someone to sign", exact: true }).click();
      await row.getByLabel("Signer’s email").fill("prof.lee@utexas.edu");
      await row.getByRole("button", { name: "Send signature request" }).click();
      if (process.env.E2E_OUTBOX) await row.getByText("Signature request sent.").waitFor({ timeout: 15000 });
      else await row.getByRole("alert").getByText(/Email isn't available/).waitFor({ timeout: 15000 });
      // Kept to himself: Ben, who owns the project, doesn't see his teammate's unsigned log.
      await go(page, "/projects/p1");
      await page.getByRole("button", { name: "Add milestone" }).first().waitFor({ timeout: 15000 });
      if (await page.getByText(t4).count()) throw new Error("the project owner sees a teammate's unsigned log");
    } finally {
      try { psql(`delete from public.milestones where title = '${t4}'`); } catch { /* the membership still goes */ }
      if (!had) psql(`delete from public.project_members where project_id = 'p1' and uid = '${josh}'`);
      await jp.context().close();
    }
  });

  await step("shown as not signed: a visitor sees it labeled Not signed, until Ben hides it", async () => {
    const t5 = `Shown e2e: gimbal holds 0.5 degrees (${Date.now()})`;
    await go(page, "/projects/p1");
    await page.getByRole("button", { name: "Add milestone" }).first().click();
    const dialog = page.locator("dialog[open]");
    await dialog.getByRole("radio", { name: /Just log it/ }).click();
    await dialog.locator('input[name="title"]').fill(t5);
    if (!(await dialog.getByLabel("Show it on my profile now, as not signed").isChecked())) throw new Error("showing it as not signed isn't the default");
    await dialog.getByRole("button", { name: "Log it" }).click();
    await dialog.getByRole("heading", { name: "Logged" }).waitFor({ timeout: 15000 });
    const row = psql(`select status || '|' || show_unsigned || '|' || private from public.milestones where title = '${t5}'`);
    if (row !== "draft|true|false") throw new Error(`shown as not signed: ${row}`);
    const maya = await as(b, "maya@forge.test");
    try {
      await go(maya, "/projects/p1");
      const seen = maya.locator('li[id^="milestone-"]', { has: maya.getByText(t5, { exact: true }) });
      await seen.locator("[data-unsigned]").getByText("Not signed", { exact: true }).waitFor({ timeout: 15000 });
      if (await seen.getByRole("button", { name: /Ask someone to sign|Add evidence|Remove milestone|More for/ }).count()) throw new Error("a visitor gets the owner's controls on an unsigned milestone");
      if (await seen.locator(".text-ok").count()) throw new Error("an unsigned milestone carries a signed badge");
      // Ben hides it: gone for Maya.
      await go(page, "/projects/p1");
      const mine = page.locator('li[id^="milestone-"]', { has: page.getByText(t5, { exact: true }) });
      await mine.getByText("Not signed yet · on your profile").waitFor({ timeout: 15000 });
      await openTools(mine);
      await mine.getByRole("button", { name: "Hide until it's signed" }).click();
      await mine.getByText("Not signed yet · only you see it").waitFor({ timeout: 15000 });
      await go(maya, "/projects/p1");
      await maya.getByRole("heading").first().waitFor({ timeout: 15000 });
      if (await maya.getByText(t5).count()) throw new Error("a hidden unsigned milestone still shows to a visitor");
    } finally {
      psql(`delete from public.milestones where title = '${t5}'`);
      await maya.context().close();
    }
  }, page);

  // BRA-119: the owner controls follow who logged the milestone, not who owns the project. A teammate's
  // shown, pending milestone on Ben's project: Josh gets Share on it; Ben, the project owner, gets none.
  await step("a project owner gets no owner controls on a teammate's milestone", async () => {
    const josh = psql("select id from auth.users where email = 'josh@forge.test'");
    const t6 = `Owner-controls e2e: teammate load test (${Date.now()})`;
    const had = psql(`select count(*) from public.project_members where project_id = 'p1' and uid = '${josh}'`) !== "0";
    if (!had) psql(`insert into public.project_members (project_id, uid, role) values ('p1', '${josh}', 'member')`);
    psql(`select set_config('request.jwt.claim.sub', '${josh}', false);
      insert into public.milestones (project_id, community_id, title, evidence, private, show_unsigned)
      values ('p1', null, '${t6}', 'https://github.com/acme/rig/pull/15', false, true);`);
    const owner = /^(Share|Shared · Link|Hide until it's signed|Show it on my profile|Dispute this|Ask someone to sign|Add evidence|Remove milestone|More for)/;
    const jp = await as(b, "josh@forge.test");
    try {
      if (psql(`select status || '|' || show_unsigned from public.milestones where title = '${t6}'`) !== "pending|true") throw new Error("the seeded milestone isn't pending and shown");
      await go(jp, "/projects/p1");
      const his = jp.locator('li[id^="milestone-"]', { has: jp.getByText(t6, { exact: true }) });
      await his.getByRole("button", { name: "Share", exact: true }).waitFor({ timeout: 15000 });
      await go(page, "/projects/p1");
      const theirs = page.locator('li[id^="milestone-"]', { has: page.getByText(t6, { exact: true }) });
      await theirs.waitFor({ timeout: 15000 });
      const got = await theirs.getByRole("button", { name: owner }).allInnerTexts();
      if (got.length) throw new Error(`the project owner gets owner controls on a teammate's milestone: ${got.join(", ")}`);
    } finally {
      try { psql(`delete from public.milestones where title = '${t6}'`); } catch { /* the membership still goes */ }
      if (!had) psql(`delete from public.project_members where project_id = 'p1' and uid = '${josh}'`);
      await jp.context().close();
    }
  }, page);

  await b.close();
  summary();
})();
