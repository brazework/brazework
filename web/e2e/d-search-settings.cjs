const { BASE, step, browser, as, go, hydrated, summary } = require("./lib.cjs");
const pw = require("playwright-core");
(async () => {
  const b = await browser();
  const josh = await as(b, "josh@forge.test");
  await step("search finds clubs and people", async () => {
    await go(josh, "/search?q=rocket");
    await josh.getByText("Rocketry Club").first().waitFor({ timeout: 10000 });
    await go(josh, "/search?q=ben");
    await josh.getByText("Ben Cho").first().waitFor({ timeout: 10000 });
  }, josh);
  await step("settings: who can message me saves and sticks", async () => {
    await go(josh, "/settings#messaging");
    await josh.locator('input[name="who"]').nth(2).check();
    await josh.waitForLoadState("networkidle"); await josh.waitForTimeout(800);
    await go(josh, "/settings#messaging");
    if (!(await josh.locator('input[name="who"]').nth(2).isChecked())) throw new Error("setting did not stick");
    await josh.locator('input[name="who"]').nth(0).check(); await josh.waitForLoadState("networkidle");
  }, josh);
  await step("weekly digest: the cron needs its secret, counts a dry run, and respects Settings", async () => {
    const url = BASE + "/api/cron/digest";
    const secret = process.env.CRON_SECRET || "cron_forge_e2e";
    const anon = await fetch(url);
    if (anon.status !== 401) throw new Error("no secret should be refused, got " + anon.status);
    const run = async () => { const r = await fetch(url, { headers: { authorization: `Bearer ${secret}` } }); if (r.status !== 200) throw new Error("digest " + r.status + " " + (await r.text())); return r.json(); };
    const before = await run();
    if (before.emailOn !== false || before.dry !== true) throw new Error("without a key it should be a dry run: " + JSON.stringify(before));
    await go(josh, "/settings#email");
    const box = josh.locator("#email-weekly");
    if (!(await box.isChecked())) throw new Error("the digest should be on by default");
    await box.uncheck();
    await josh.getByText("Weekly emails are off.").waitFor({ timeout: 10000 });
    const after = await run();
    if (after.wouldSend + after.quiet !== before.wouldSend + before.quiet - 1) throw new Error(`turning it off should drop Josh: ${JSON.stringify(before)} -> ${JSON.stringify(after)}`);
    await box.check();
    await josh.getByText("You'll get your week by email.").waitFor({ timeout: 10000 });
  }, josh);
  await step("email alerts: the cron needs its secret, does a dry run, and each kind has a switch that sticks", async () => {
    const url = BASE + "/api/cron/alerts?grace=0";
    const secret = process.env.CRON_SECRET || "cron_forge_e2e";
    const anon = await fetch(url);
    if (anon.status !== 401) throw new Error("no secret should be refused, got " + anon.status);
    const r = await fetch(url, { headers: { authorization: `Bearer ${secret}` } });
    if (r.status !== 200) throw new Error("alerts " + r.status + " " + (await r.text()));
    const out = await r.json();
    if (out.emailOn !== false || out.dry !== true || out.sent !== 0) throw new Error("without a key it should be a dry run: " + JSON.stringify(out));
    await go(josh, "/settings#email");
    const box = josh.locator("#email-alert-messages");
    if (!(await box.isChecked())) throw new Error("message emails should be on by default");
    await box.uncheck();
    await josh.getByText("Email alerts saved.").waitFor({ timeout: 10000 });
    await josh.reload(); await josh.locator("#email-alert-messages").waitFor();
    if (await josh.locator("#email-alert-messages").isChecked()) throw new Error("turning message emails off did not stick");
    if (!(await josh.locator("#email-alert-requests").isChecked())) throw new Error("the other kinds should stay on");
    await josh.locator("#email-alert-messages").check();
    await josh.getByText("Email alerts saved.").waitFor({ timeout: 10000 });
  }, josh);
  await step("settings: profile headline saves", async () => {
    await go(josh, "/settings#profile");
    const h = josh.locator('input[name="headline"]').first();
    await h.fill("Aero student, wind tunnels and rockets");
    await josh.getByRole("button", { name: "Save profile" }).click();
    await josh.getByText("Profile saved.").waitFor({ timeout: 10000 });
    // A real reload: going to the same URL with only a #hash change never reloads (that made this pass
    // even when saving failed).
    await josh.reload({ waitUntil: "networkidle" });
    if ((await josh.locator('input[name="headline"]').first().inputValue()) !== "Aero student, wind tunnels and rockets") throw new Error("headline not saved");
  }, josh);
  await step("a video with captions shows a captions control and its transcript", async () => {
    await go(josh, "/post/vidcap1");
    await josh.getByRole("button", { name: "Hide captions" }).waitFor({ timeout: 10000 }); // on by default
    await josh.getByText("Transcript", { exact: true }).click();
    await josh.getByText("a clean two-second burn").waitFor();
    // Under the video, the build strip: the project, its club-verified proof, a spec and a tool.
    await josh.getByRole("link", { name: /Liquid engine test stand/ }).first().waitFor({ timeout: 10000 });
    await josh.getByText(/\d verified · Rocketry Club/).first().waitFor();
    await josh.getByText("Peak thrust", { exact: true }).waitFor();
    await josh.getByText("LabVIEW", { exact: true }).first().waitFor();
  }, josh);
  await step("settings: graduation year saves and shows on the profile", async () => {
    await go(josh, "/settings#profile");
    await josh.locator('select[name="grad_year"]').selectOption("2027");
    await josh.getByRole("button", { name: "Save profile" }).click();
    await josh.getByText("Profile saved.").waitFor({ timeout: 10000 });
    await josh.reload({ waitUntil: "networkidle" });
    if ((await josh.locator('select[name="grad_year"]').inputValue()) !== "2027") throw new Error("graduation year not saved");
    await go(josh, "/profile");
    await josh.getByText("Class of 2027").first().waitFor({ timeout: 10000 });
  }, josh);
  // The banner (Record, sleek pass 2026-11-30): a slim cover with the photo on its edge. It went
  // missing once in a redesign with nothing to notice, so add one, see it stick, and take it off.
  await step("profile banner: add a cover, it shows after a reload, and removing it leaves the plain banner", async () => {
    const file = require("path").join(require("os").tmpdir(), "forge-e2e-cover.png");
    const zlib = require("zlib"), w = 96, h = 32, raw = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * (w * 3 + 1) + 1 + x * 3; raw[i] = x * 2; raw[i + 1] = 90; raw[i + 2] = y * 6; }
    const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = (buf) => { let r = 0xffffffff; for (const x of buf) r = table[(r ^ x) & 255] ^ (r >>> 8); return (r ^ 0xffffffff) >>> 0; };
    const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
    require("fs").writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
    await go(josh, "/profile");
    const add = josh.getByRole("button", { name: "Add a cover" });
    await add.waitFor();
    // The cover's own file box sits next to its button (the photo has another).
    await add.locator("xpath=ancestor::div[contains(@class,'group')][1]").locator('input[type="file"]').setInputFiles(file);
    await josh.getByRole("button", { name: "Change cover" }).waitFor({ timeout: 20000 });
    await josh.reload({ waitUntil: "load" });
    await josh.getByRole("button", { name: "Change cover" }).waitFor({ timeout: 15000 });
    await josh.getByRole("button", { name: "Remove cover" }).click();
    await josh.getByRole("button", { name: "Add a cover" }).waitFor({ timeout: 15000 });
  }, josh);
  await step("Torch & your data section is there", async () => {
    await go(josh, "/settings#ember");
    await josh.getByText("What it never reads:").waitFor();
  }, josh);
  await step("log out ends the session", async () => {
    await go(josh, "/feed");
    // Log out lives in the menu on your photo at the foot of the sidebar (redesign stage 1).
    await josh.getByRole("button", { name: /profile, settings and log out/ }).click();
    await josh.locator('form[action="/auth/signout"] button').first().click();
    await josh.waitForURL((u) => !u.pathname.startsWith("/feed"), { timeout: 15000 });
    await go(josh, "/feed");
    await josh.waitForURL(/\/login/, { timeout: 10000 });
  }, josh);
  const cara = await as(b, "cara@forge.test");
  await step("a company's admin reaches the company from the sidebar, and Find builders in the company's own menu; others see no Company group (BRA-125)", async () => {
    // Cara has a verified company and nothing of her own yet, so she opens on its interviews; "Your own
    // side" takes her to Home, and Home stays hers from then on (BRA-164).
    await go(cara, "/feed");
    await cara.waitForURL(/\/employers\/roles$/, { timeout: 15000 });
    await cara.getByRole("link", { name: "Your own side" }).first().click();
    await cara.waitForURL(/\/feed$/, { timeout: 15000 });
    await go(cara, "/feed");
    if (new URL(cara.url()).pathname !== "/feed") throw new Error(`Home didn't stay hers: ${cara.url()}`);
    const group = cara.getByTestId("sidebar-company");
    // One door in her own sidebar; the company's pages are on its own side (2026-12-29).
    if (await group.getByRole("link").count() !== 1) throw new Error("the company has more than one row in her own sidebar");
    await group.getByRole("link", { name: "Acme Aerospace" }).click();
    await cara.waitForURL(/\/employers\/roles$/, { timeout: 15000 });
    const side = cara.getByRole("navigation", { name: "Company", exact: true });
    await side.getByRole("link", { name: "Company page" }).click();
    await cara.waitForURL(/\/org$/, { timeout: 15000 });
    await cara.getByText("Verified company").first().waitFor();
    await side.getByRole("link", { name: "Find builders" }).click();
    await cara.waitForURL(/\/talent$/, { timeout: 15000 });
    await cara.getByRole("heading", { name: "Find builders" }).waitFor();
    const m = await as(b, "maya@forge.test");
    await go(m, "/feed");
    await m.getByRole("navigation", { name: "Main" }).first().waitFor();
    if (await m.getByTestId("sidebar-company").count()) throw new Error("Maya runs no company; she should see no Company group");
  }, cara);
  await step("a verified company finds Ben by verified work, never his private milestone", async () => {
    await go(cara, "/talent?q=labview");
    const card = cara.locator("article").filter({ hasText: "Ben Cho" });
    await card.getByRole("heading", { name: "Static fire at 1.2 kN" }).waitFor({ timeout: 15000 });
    // Each result reads as the signed-result card School and the Record use (BRA-100): signer, role, date, View evidence.
    await card.getByText(/Signed by Maya Patel/).first().waitFor();
    await card.getByRole("link", { name: /View evidence for Static fire at 1\.2 kN/ }).waitFor();
    if (await cara.getByText("Private milestone").count()) throw new Error("private milestone shown");
    // Class year: Ben's card says it, the chip filters to it, and another year finds no one.
    await card.getByText(/Class of 2026/).waitFor();
    // Class year is a secondary filter: it sits under More filters, which opens by itself when one is on.
    await cara.getByText("More filters").click();
    await cara.getByRole("group", { name: "Class year" }).getByRole("link", { name: "Class of 2026" }).click();
    await cara.waitForURL(/year=2026/);
    await cara.locator("article").filter({ hasText: "Ben Cho" }).waitFor();
    await go(cara, "/talent?year=2031");
    await cara.getByText("No one matches that yet").waitFor();
    await go(cara, "/talent?q=quantum");
    await cara.getByText("No one matches that yet").waitFor();
    // Josh logged out in the step before; a fresh session for him.
    const j = await as(b, "josh@forge.test");
    await go(j, "/talent");
    await j.getByRole("link", { name: "Register your organization" }).waitFor();
  }, cara);
  await step("a saved search: Cara saves it, turns its Friday email off and on, the cron does a dry run, she removes it", async () => {
    await go(cara, "/talent?q=labview");
    // Each button waits for the page to hydrate first: a click before that does nothing.
    await hydrated(cara.getByRole("button", { name: "Save search" }));
    await cara.getByRole("button", { name: "Save search" }).click();
    // Saving refreshes the page and the saved list appears. The confirmation has to outlive that refresh:
    // it used to unmount with the Save button, so this step failed whenever the refresh won (CI, Dec 1).
    await cara.getByRole("list", { name: "Saved searches" }).getByText('"labview"').waitFor({ timeout: 10000 });
    await cara.getByText("Saved. You'll get new signed work for it on Fridays.").waitFor({ timeout: 5000 });
    await go(cara, "/talent?q=labview");
    const saved = cara.getByRole("list", { name: "Saved searches" });
    await saved.getByText('"labview"').waitFor({ timeout: 10000 });
    await saved.getByText(/1 person matches/).waitFor();
    if (await cara.getByRole("button", { name: "Save search" }).count()) throw new Error("the search on screen is already saved; Save search should be gone");
    await hydrated(saved.getByRole("button", { name: /Turn off the Friday email/ }));
    await saved.getByRole("button", { name: /Turn off the Friday email/ }).click();
    await saved.getByText(/Friday email off/).waitFor({ timeout: 15000 });
    await hydrated(saved.getByRole("button", { name: /Turn on the Friday email/ }));
    await saved.getByRole("button", { name: /Turn on the Friday email/ }).click();
    await saved.getByRole("button", { name: /Turn off the Friday email/ }).waitFor({ timeout: 10000 });
    const url = BASE + "/api/cron/talent-alerts";
    const secret = process.env.CRON_SECRET || "cron_forge_e2e";
    if ((await fetch(url)).status !== 401) throw new Error("no secret should be refused");
    const r = await fetch(url, { headers: { authorization: `Bearer ${secret}` } });
    if (r.status !== 200) throw new Error("talent alerts " + r.status + " " + (await r.text()));
    const out = await r.json();
    if (out.dry !== true || out.sent !== 0 || out.wouldSend + out.quiet < 1) throw new Error("a dry run should look at Cara's search: " + JSON.stringify(out));
    await hydrated(saved.getByRole("button", { name: /Remove/ }));
    await saved.getByRole("button", { name: /Remove/ }).click();
    await cara.getByRole("list", { name: "Saved searches" }).waitFor({ state: "detached", timeout: 10000 });
  }, cara);
  await step("signed-out visitors can't open app pages", async () => {
    const ctx = await b.newContext(); const p = await ctx.newPage();
    for (const path of ["/feed", "/messages", "/settings", "/talent", "/u/00000000-0000-0000-0000-000000000000", "/copilot"]) {
      await p.goto(BASE + path, { waitUntil: "domcontentloaded" });
      if (!/\/login/.test(p.url())) throw new Error(`${path} -> ${p.url()}`);
    }
  });
  const ben = await as(b, "ben@forge.test");
  await step("preview profile: Ben sees his profile as others do, without his private milestone or owner tools", async () => {
    await go(ben, `/u/${process.env.BEN_ID}`);
    // exact: getByText otherwise matches substrings, case-insensitively, and the preview's own
    // banner says "private milestones".
    await ben.getByText("Private milestone", { exact: true }).first().waitFor({ timeout: 15000 }); // his own view shows it
    // Preview, Dashboard and the review packet sit in the header's More menu (profile redesign, Nov 19).
    await ben.getByRole("button", { name: "More profile actions" }).click();
    await ben.getByRole("menuitem", { name: "Preview as a visitor" }).click();
    await ben.waitForURL(/view=visitor/);
    await ben.getByText("This is how other members see your profile").waitFor({ timeout: 15000 });
    // Only what's on screen, once the page has settled: Next keeps the page you came from in the DOM
    // (React <Activity>), and for a moment the outgoing owner view is still fading out.
    const onScreen = () => ben.getByText("Private milestone", { exact: true }).evaluateAll((els) => els.filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden").length);
    let seen = await onScreen();
    for (let i = 0; i < 20 && seen; i++) { await ben.waitForTimeout(500); seen = await onScreen(); }
    if (seen) throw new Error("the preview shows a private milestone");
    if (await ben.getByRole("button", { name: "More profile actions" }).count()) throw new Error("the preview shows owner tools");
    await ben.getByRole("link", { name: "Done previewing" }).click();
    await ben.waitForURL((u) => !/view=visitor/.test(u.toString()));
    await ben.getByRole("button", { name: "More profile actions" }).waitFor({ timeout: 15000 });
  }, ben);
  await step("the weekly loop: a company looks at Ben; once he hides the checklist, Progress shows his streak card (who looked) and Projects his builds", async () => {
    await go(cara, `/u/${process.env.BEN_ID}`); // Cara is an admin of Acme Aerospace, a verified company
    await go(ben, "/feed");
    const hide = ben.getByRole("button", { name: "Hide your first five minutes" });
    if (await hide.count()) await hide.click();
    // Your week lives on Progress, not Home: streak, verified, who looked.
    if (await ben.getByRole("region", { name: "Your week" }).count()) throw new Error("Your week is still on Home");
    await go(ben, "/dashboard");
    const week = ben.getByRole("region", { name: "Your week" });
    await week.waitFor({ timeout: 15000 });
    await week.getByText(/-week streak|No streak yet/).waitFor();
    await week.getByText(/Acme Aerospace viewed your profile/).waitFor({ timeout: 10000 });
    // His projects are on the Projects page, not on Home: each card shows where it stands (built,
    // signed) and one next step.
    if (await ben.getByRole("region", { name: "Your projects" }).count()) throw new Error("Your projects is still on Home");
    await go(ben, "/projects");
    const builds = ben.getByRole("region", { name: "Your projects" });
    await builds.getByText(/signed results?/i).first().waitFor({ timeout: 15000 });
    await builds.getByRole("list", { name: "Where this build stands" }).first().waitFor();
    if (!(await builds.getByText(/^Next: /).count())) throw new Error("no next step on the build cards");
    await go(ben, "/feed");
    // Hidden for good: a reload keeps the checklist away.
    await ben.reload({ waitUntil: "networkidle" });
    if (await ben.getByRole("button", { name: "Hide your first five minutes" }).count()) throw new Error("the checklist came back after a reload");
    // The club's leaderboard: verified milestones this term, from real rows.
    await go(ben, "/c/rkt");
    await ben.getByRole("region", { name: "Builders this term" }).getByText("Ben Cho").first().waitFor({ timeout: 15000 });
    // Who's building this week: Ben posted in the club today.
    await ben.getByRole("region", { name: "Who's building this week" }).getByText("Ben").first().waitFor({ timeout: 15000 });
  }, ben);
  await step("who looked, as a notification: Ben is told Acme Aerospace looked, and never which person (FIX-67)", async () => {
    await go(ben, "/notifications");
    const row = ben.locator("main div.group", { hasText: "Acme Aerospace looked at your profile" });
    await row.first().waitFor({ timeout: 15000 });
    if ((await row.count()) !== 1) throw new Error(`expected one company-view notification, got ${await row.count()}`);
    if (/Cara/.test(await row.first().innerText())) throw new Error("the notification names the person who looked");
    await row.getByRole("link").first().click();
    await ben.waitForURL((u) => u.pathname === "/dashboard", { timeout: 15000 });
  }, ben);
  await step("composer: typing @ links another of your projects (no dropdown), and the menu draws above the feed's tabs", async () => {
    await go(ben, "/communities/feed");
    const box = ben.locator("#create-box");
    await hydrated(box);
    await box.click();
    await box.pressSequentially("Parachute deploy test with @Recov", { delay: 10 });
    const option = ben.getByRole("option", { name: /Recovery avionics/ });
    await option.waitFor({ timeout: 10000 });
    await ben.waitForTimeout(600); // the menu scrolls itself into view
    // The topmost element where the option sits must be the option itself (not the pinned tabs).
    const onTop = await option.evaluate((el) => { const r = el.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return el.contains(top); });
    if (!onTop) throw new Error("the @ menu is drawn under something else");
    await option.click();
    await ben.getByRole("group", { name: "Linked project" }).getByText("Recovery avionics").waitFor({ timeout: 5000 });
    if (!(await box.inputValue()).includes("@Recovery avionics")) throw new Error("the project wasn't written into the post");
    await box.fill("");
  }, ben);
  await step("bandwidth: a feed video doesn't autoplay or preload when it scrolls into view (FIX-75, FIX-10)", async () => {
    await go(ben, "/projects/p1");
    const v = ben.locator("video").first();
    await v.waitFor({ timeout: 15000 });
    await v.scrollIntoViewIfNeeded();
    await ben.waitForTimeout(2500);
    const st = await v.evaluate((el) => ({ paused: el.paused, preload: el.getAttribute("preload") }));
    if (!st.paused) throw new Error("a large or unsized video started by itself");
    if (st.preload !== "none") throw new Error(`preload should be none, got ${st.preload}`);
  }, ben);
  await step("project reel: Play reel tells the build as a timeline; tapping the verified seal jumps to the club's stamp; Esc closes", async () => {
    await go(ben, "/projects/p1");
    await ben.getByRole("link", { name: "Play reel" }).click();
    const reel = ben.getByRole("dialog", { name: "Project reel" });
    await reel.waitFor({ timeout: 15000 });
    await reel.getByText("Liquid engine test stand").first().waitFor();
    // The timeline: every update a point, the verified milestone a seal. Tapping the seal jumps to it.
    const timeline = reel.getByRole("navigation", { name: "Build timeline" });
    await timeline.waitFor();
    if ((await timeline.getByRole("button", { name: /^Update / }).count()) < 1) throw new Error("no updates on the timeline");
    await timeline.getByRole("button", { name: /^Verified: Static fire at 1\.2 kN/ }).click();
    await reel.getByText(/Signed by Maya Patel/).first().waitFor({ timeout: 5000 });
    await reel.getByText(/Week \d+ · Club-verified/).first().waitFor();
    await ben.keyboard.press("Escape");
    await ben.waitForURL(/\/projects\/p1$/, { timeout: 10000 });
  }, ben);
  await step("the uptime check (/api/health) says the app and database are up, signed out, uncached", async () => {
    const res = await fetch(BASE + "/api/health");
    const body = await res.json();
    if (res.status !== 200 || body.ok !== true || body.db !== "ok") throw new Error(`${res.status} ${JSON.stringify(body)}`);
    if (!/no-store/.test(res.headers.get("cache-control") || "")) throw new Error("cacheable: " + res.headers.get("cache-control"));
  });
  console.log("page errors:", josh.errs.slice(0, 5));
  summary();
  await b.close();
})();
