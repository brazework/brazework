// Résumé verify links (supabase/verify-links.sql): what a recruiter sees from a résumé.
// 1. Signed out, on a phone: /v/<id> shows the work, the evidence, who verified it, their role and
//    when, that it's still valid, and a QR code; it isn't indexed, and it fits the screen.
// 2. Private work and unknown links show no record.
// 3. A revoked milestone keeps its page, marked revoked, without the reason.
// 4. Ben finds "LinkedIn & verify link" on his profile (link, QR, open the page); hiding the milestone takes the
//    page down at once, even though it was just cached.
// 5. Ben's proof graph (supabase/proof-graph.sql): who signed his work, as a picture and a list, with
//    no private or revoked work; shared as a link it opens signed out on a phone with its preview
//    image and LinkedIn's share box; stopping sharing takes it down.
// 6. The proof page's third check (supabase/proof-page.sql): Ben picks a clear answer he gave Torch, and it's on
//    the public page at once with its question. The unclear one is never offered. Taken off, it's gone at once.
const { execSync } = require("child_process");
const fs = require("fs"), path = require("path");
const { BASE, step, browser, as, go, openLogs, summary, openTools } = require("./lib.cjs");

const psql = (sql) => execSync("docker exec -i forge-e2e-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA", { input: sql }).toString().trim();
const ben = psql("select id from auth.users where email = 'ben@forge.test'");
const maya = psql("select id from auth.users where email = 'maya@forge.test'");
const rid = `vrev-${Date.now()}`;

(async () => {
  const b = await browser();

  await step("seed: a verified milestone that gets revoked", async () => {
    psql(`set session_replication_role = replica;
      insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, evidence, achieved_on, status, reviewer_id, reviewer_name, reviewer_role, reviewed_at, private)
      values ('${rid}', 'p1', '${ben}', 'rkt', 'Rocketry Club', 'Verify e2e: igniter timing', 'https://github.com/acme/rig/pull/7', current_date - 3, 'verified', '${maya}', 'Maya P.', 'admin', now() - interval '2 days', false);
      set session_replication_role = origin;
      select set_config('request.jwt.claim.sub', '${maya}', false);
      select public.revoke_milestone('${rid}', 'Secret reason: the timing log was edited.');`);
  });

  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const anon = await ctx.newPage();

  await step("a signed result with a photo leads with it, then the line, then who signed; a revoked one leads with that", async () => {
    const pid = `vpic-${Date.now()}`, file = `${pid}.png`;
    const dir = path.join(process.env.E2E_MEDIA_DIR || path.join(__dirname, ".media"), ben);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, file), await anon.screenshot());
    psql(`set session_replication_role = replica;
      insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, achieved_on, status, reviewer_id, reviewer_name, reviewer_role, reviewed_at, private, evidence_items)
      values ('${pid}', 'p1', '${ben}', 'rkt', 'Rocketry Club', 'Verify e2e: picture first', current_date - 3, 'verified', '${maya}', 'Maya P.', 'admin', now(), false, '[{"type":"image","path":"${ben}/${file}"}]');
      set session_replication_role = origin;`);
    const top = async (l) => { await l.waitFor({ timeout: 15000 }); return (await l.boundingBox()).y; };
    await anon.goto(`${BASE}/v/${pid}`, { waitUntil: "networkidle" });
    const photo = anon.getByRole("img", { name: "Photo of the work: Verify e2e: picture first" });
    const order = [await top(photo), await top(anon.getByRole("heading", { level: 1 })), await top(anon.getByText(/^Verified by Maya P/)), await top(anon.getByRole("status"))];
    if (order.some((y, i) => i && y <= order[i - 1])) throw new Error(`wrong order down the page: ${order.map(Math.round).join(", ")}`);
    if (!(await photo.evaluate((i) => i.complete && i.naturalWidth > 0))) throw new Error("the photo didn't load");
    // A video leads the same way, never by itself: controls, no autoplay. A real file: since 2026-12-31 a video that never
    // finished uploading says so instead of showing a frame, so a made-up path would stop the check here.
    fs.copyFileSync(path.join(__dirname, "fixtures", "test-run.mp4"), path.join(dir, `${pid}.mp4`));
// Its own record: the page keeps a saved copy of each one, which only the app's own changes refresh.
    psql(`set session_replication_role = replica;
      insert into public.milestones select (jsonb_populate_record(m, jsonb_build_object('id', '${pid}-v', 'evidence_items', '[{"type":"video","path":"${ben}/${pid}.mp4","poster":"${ben}/${file}","public":true}]'::jsonb))).* from public.milestones m where id = '${pid}';
      set session_replication_role = origin;`);
    await anon.goto(`${BASE}/v/${pid}-v`, { waitUntil: "networkidle" });
    const film = anon.getByLabel("Video of the work: Verify e2e: picture first");
    if ((await top(film)) >= (await top(anon.getByRole("heading", { level: 1 })))) throw new Error("the video isn't first");
    // Since 2026-12-31 the player has its own Play button (work-video.tsx `live`), not the browser's controls.
    // On screen it reads its start (preload turns to metadata for the frame and shape), and waits to be played.
    if (!(await film.evaluate((v) => !v.autoplay && v.preload !== "auto" && !!v.poster && v.paused))) throw new Error("the video should wait to be played");
    if (!(await anon.getByRole("button", { name: "Play" }).count())) throw new Error("no Play button on the video");
    await anon.goto(`${BASE}/v/${rid}`, { waitUntil: "networkidle" });
    if ((await top(anon.getByRole("status"))) >= (await top(anon.getByRole("heading", { level: 1 })))) throw new Error("a revoked record doesn't say so first");
    if (await anon.locator("[data-signed-by]").count()) throw new Error("a revoked record still says who verified it at the top");
    psql(`set session_replication_role = replica; delete from public.milestones where id in ('${pid}', '${pid}-v'); set session_replication_role = origin;`);
  });

  await step("signed out on a phone: the record, who verified it, their role, when, and a QR code", async () => {
    const t = Date.now();
    const res = await anon.goto(`${BASE}/v/m1`, { waitUntil: "networkidle" });
    if (!res || res.status() !== 200) throw new Error(`status ${res && res.status()}`);
    await anon.getByRole("heading", { level: 1, name: "Static fire at 1.2 kN" }).waitFor({ timeout: 15000 });
    await anon.getByRole("status").filter({ hasText: "Verified and still valid" }).waitFor({ timeout: 5000 });
    await anon.getByText("Maya Patel", { exact: false }).first().waitFor();
    await anon.getByText("Liquid engine test stand", { exact: false }).first().waitFor();
    if (!(await anon.getByRole("img", { name: "QR code for this verification page" }).isVisible())) throw new Error("no QR code");
    const robots = await anon.evaluate(() => document.querySelector('meta[name="robots"]')?.getAttribute("content"));
    if (!/noindex/.test(robots ?? "")) throw new Error(`the page should not be indexed (robots: ${robots})`);
    const wide = await anon.evaluate(() => document.scrollingElement.scrollWidth - window.innerWidth);
    if (wide > 1) throw new Error(`scrolls sideways by ${wide}px`);
    if (/\/login/.test(anon.url())) throw new Error("signed-out visitors were sent to log in");
    console.log(`  (loaded in ${Date.now() - t} ms)`);
  }, anon);

  await step("private work and unknown links show no record", async () => {
    await anon.goto(`${BASE}/v/m3`, { waitUntil: "networkidle" });
    await anon.getByRole("heading", { name: "No public record at this link" }).waitFor({ timeout: 15000 });
    if (await anon.getByText("Private milestone").count()) throw new Error("a private milestone's title leaked");
    await anon.goto(`${BASE}/v/not-a-real-id`, { waitUntil: "networkidle" });
    await anon.getByRole("heading", { name: "No public record at this link" }).waitFor({ timeout: 15000 });
  }, anon);

  await step("a revoked milestone says so, with the date but not the reason", async () => {
    await anon.goto(`${BASE}/v/${rid}`, { waitUntil: "networkidle" });
    await anon.getByRole("status").filter({ hasText: /^Revoked on .+ It no longer counts as proof/ }).waitFor({ timeout: 15000 });
    if (await anon.getByText("Secret reason", { exact: false }).count()) throw new Error("the revocation's reason is shown");
  }, anon);

  const page = await as(b, "ben@forge.test");
  await step("Ben's verify link: the link, its QR code, the page, and the LinkedIn kit (BRA-10)", async () => {
    await go(page, `/u/${ben}`);
    await openLogs(page); // a long log on the profile is folded (FIX-240)
    await openTools(page.locator("li").filter({ hasText: "Static fire at 1.2 kN" }).filter({ has: page.getByRole("button", { name: /^More for Static/ }) }).last());
    await page.getByRole("button", { name: "LinkedIn & verify link" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Verify link for your résumé" });
    await dialog.waitFor({ timeout: 10000 });
    const url = await dialog.getByRole("textbox", { name: "Verify link" }).inputValue();
    if (!/\/v\/m[12]$/.test(url)) throw new Error("unexpected link: " + url);
    if (!(await dialog.getByRole("img", { name: /^QR code for / }).isVisible())) throw new Error("no QR code in the dialog");
    // Put it on LinkedIn: Licenses & certifications filled in (the verify link as the credential, marked
    // as coming from LinkedIn, dated when it was signed), the link for a job, school or project, and a post.
    const kit = dialog.getByRole("region", { name: "Put it on LinkedIn" });
    const li = new URL(await kit.getByRole("link", { name: "Add to LinkedIn" }).getAttribute("href"));
    if (li.origin + li.pathname !== "https://www.linkedin.com/profile/add" || li.searchParams.get("certUrl") !== `${url}?src=li` || !(li.searchParams.get("organizationName") === "Brazework" || /^\d+$/.test(li.searchParams.get("organizationId") ?? "")) || !/^\d{4}$/.test(li.searchParams.get("issueYear") ?? "")) throw new Error("Add to LinkedIn link: " + li.href);
    await kit.getByRole("button", { name: "Copy the link for LinkedIn" }).waitFor();
    await kit.getByText("Choose Add media, then Add a link, and paste.").waitFor();
    const post = new URL(await kit.getByRole("link", { name: "Post about it on LinkedIn" }).getAttribute("href"));
    if (post.searchParams.get("url") !== `${url}?src=li`) throw new Error("Post link: " + post.href);
  }, page);

  await step("Ben shows an answer he gave Torch on the proof page, and takes it off", async () => {
    const card = psql(`with i as (insert into public.interviews (origin, owner_id, title, field, state, result, reported_at, report)
        values ('self_started', '${ben}', 'Static fire at 1.2 kN', 'mechanical', 'reported', 'partly_confirmed', now(), '{}') returning id),
      a as (insert into public.interview_artifacts (interview_id, kind, milestone_id, body) select id, 'milestone', 'm1', 'PRIVATE notes' from i),
      t as (insert into public.interview_turns (interview_id, seq, speaker, kind, body) select i.id, x.* from i, (values
        (1, 'torch', 'question', 'Why stop at 1.2 kN?'), (2, 'person', 'answer', 'The chamber was only proof tested to 1.8, so I kept a margin.'),
        (3, 'torch', 'question', 'How did you calibrate it?'), (4, 'person', 'answer', 'UNCLEAR answer about calibration.')) x(a, b, c, d)),
      f as (insert into public.interview_findings (interview_id, kind, claim, turn_seqs, kept) select i.id, x.* from i, (values
        ('finding', 'Explained the margin.', '[2]'::jsonb, true), ('doubt', 'Calibration was unclear.', '[4]'::jsonb, true)) x(a, b, c, d))
      insert into public.interview_receipts (interview_id, body) select id, '{"headline": "Static fire at 1.2 kN", "field": "Mechanical", "confirmed": ["Explained the margin."], "evidence": [], "date": "2026-12-01"}' from i returning interview_id`);
    const third = anon.getByRole("region", { name: /^Can .+ explain it\?$/ });
    await anon.goto(`${BASE}/v/m1`, { waitUntil: "networkidle" });
    for (const name of ["Is it real?", "Who saw it?"]) await anon.getByRole("region", { name }).waitFor({ timeout: 15000 });
    if (await third.count()) throw new Error("the page mentions Torch before Ben chose to");

    await go(page, `/work/receipts/${card}`);
    const pick = page.locator("#proof");
    await pick.waitFor({ timeout: 15000 });
    if ((await pick.getByRole("checkbox").count()) !== 1 || (await pick.innerText()).includes("UNCLEAR")) throw new Error("an unclear answer was offered");
    if (await pick.getByRole("checkbox").isChecked()) throw new Error("an answer was picked for him");
    await pick.getByRole("checkbox").check();
    await pick.getByRole("button", { name: "Show on my proof page" }).click();
    await pick.getByRole("status").filter({ hasText: "They're on your proof page." }).waitFor({ timeout: 15000 });
    await anon.goto(`${BASE}/v/m1`, { waitUntil: "networkidle" });
    await third.getByText("Why stop at 1.2 kN?").waitFor({ timeout: 15000 });
    await third.getByText("so I kept a margin", { exact: false }).waitFor();
    if (/UNCLEAR|PRIVATE notes|partly_confirmed/.test(await anon.content())) throw new Error("something he didn't pick is on the page");
    const wide = await anon.evaluate(() => document.scrollingElement.scrollWidth - window.innerWidth);
    if (wide > 1) throw new Error(`scrolls sideways by ${wide}px`);

    await pick.getByRole("button", { name: "Take them off" }).click();
    await pick.getByRole("status").filter({ hasText: "Taken off your proof page." }).waitFor({ timeout: 15000 });
    await anon.goto(`${BASE}/v/m1`, { waitUntil: "networkidle" });
    await anon.getByRole("region", { name: "Who saw it?" }).waitFor({ timeout: 15000 });
    if (await third.count()) throw new Error("the answers are still up after he took them off");
    psql(`delete from public.interviews where id = '${card}'`);
  }, page);

  await step("Ben's proof graph: who signed, as a picture and a list; shared, it opens signed out; stopped, it's gone", async () => {
    await go(page, `/u/${ben}`);
    // On your own Portfolio the record answers questions and is shared from there; the picture of who signed is on the shared page.
    const card = page.locator('[data-tour="proof"]');
    await card.waitFor({ timeout: 15000 });
    const text = await card.innerText();
    for (const t of ["Private milestone", "Verify e2e: igniter timing"]) if (text.includes(t)) throw new Error(`it shows "${t}" (private or revoked)`);
    await card.getByRole("button", { name: "Share as a link" }).click();
    const li = card.getByRole("link", { name: "Post on LinkedIn" });
    await li.waitFor({ timeout: 15000 });
    const share = new URL(await li.getAttribute("href"));
    const link = share.searchParams.get("url") ?? "";
    if (share.origin + share.pathname !== "https://www.linkedin.com/sharing/share-offsite/" || !/\/g\/[0-9a-f]{32}$/.test(link)) throw new Error("LinkedIn share link: " + share.href);
    const path = new URL(link).pathname;

    const res = await anon.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    if (!res || res.status() !== 200 || /\/login/.test(anon.url())) throw new Error(`signed out, the shared graph didn't open (${res && res.status()} ${anon.url()})`);
    await anon.getByRole("heading", { level: 1, name: /^Ben/ }).waitFor({ timeout: 15000 });
    if (!(await anon.locator('[data-proof-graph] [data-node="result"]').first().isVisible())) throw new Error("no brain on a phone");
    // Signed out, it still answers, from the record alone.
    await anon.getByRole("textbox", { name: /^Ask / }).fill("Have they run a static fire?");
    await anon.keyboard.press("Enter");
    await anon.locator("[data-brain-answer]").getByRole("link", { name: /Static fire at 1\.2 kN/ }).waitFor({ timeout: 20000 });
    const wide = await anon.evaluate(() => document.scrollingElement.scrollWidth - window.innerWidth);
    if (wide > 1) throw new Error(`scrolls sideways by ${wide}px`);
    if ((await anon.content()).includes("Private milestone")) throw new Error("a private milestone leaked onto the public graph");
    const robots = await anon.evaluate(() => document.querySelector('meta[name="robots"]')?.getAttribute("content"));
    if (!/noindex/.test(robots ?? "")) throw new Error(`the graph should not be indexed (robots: ${robots})`);
    const og = await anon.evaluate(() => document.querySelector('meta[property="og:image"]')?.getAttribute("content"));
    if (!og) throw new Error("no preview image for LinkedIn");
    const img = await anon.request.get(new URL(new URL(og).pathname + new URL(og).search, BASE).href);
    if (img.status() !== 200 || !/image\/png/.test(img.headers()["content-type"] ?? "")) throw new Error(`preview image: ${img.status()} ${img.headers()["content-type"]}`);

    await card.getByRole("button", { name: "Stop sharing" }).click();
    await card.getByText("Stopped sharing. The link no longer works.").waitFor({ timeout: 15000 });
    await anon.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    await anon.getByRole("heading", { name: "No record at this link" }).waitFor({ timeout: 15000 });
  }, page);

  // The page says "Checked live". It once kept a copy for a minute, so a project made private stayed readable.
  await step("the page is live: a private project takes it down on the next visit, and it's back when the project is", async () => {
    const show = (on) => psql(`update public.projects set private = ${!on} where id = (select project_id from public.milestones where id = 'm1')`);
    const open = () => anon.goto(`${BASE}/v/m1`, { waitUntil: "networkidle" });
    await open();
    await anon.getByRole("heading", { level: 1, name: "Static fire at 1.2 kN" }).waitFor({ timeout: 15000 });
    try { show(false); await open(); await anon.getByRole("heading", { name: "No public record at this link" }).waitFor({ timeout: 8000 }); } finally { show(true); }
    await open();
    await anon.getByRole("heading", { level: 1, name: "Static fire at 1.2 kN" }).waitFor({ timeout: 8000 });
  });

  await step("hiding the milestone takes its page down at once", async () => {
    // From LinkedIn (BRA-10): the page says whose LinkedIn this is the record behind, and offers a recruiter a next step.
    await anon.goto(`${BASE}/v/m1?src=li`, { waitUntil: "networkidle" });
    await anon.getByRole("heading", { level: 1, name: "Static fire at 1.2 kN" }).waitFor({ timeout: 15000 });
    await anon.getByText(/LinkedIn\. This is the record behind it/).waitFor();
    await anon.getByRole("region", { name: "What next" }).getByRole("link", { name: "Find builders" }).waitFor();
    await go(page, `/u/${ben}`);
    await openLogs(page); // a long log on the profile is folded (FIX-240)
    const row = page.locator('li[id^="milestone-"]').filter({ hasText: "Static fire at 1.2 kN" }).last();
    await openTools(row);
    await row.getByRole("button", { name: /On your profile · Hide/ }).click();
    await page.getByRole("status").filter({ hasText: "Hidden from your profile." }).first().waitFor({ timeout: 15000 });
    await anon.goto(`${BASE}/v/m1`, { waitUntil: "networkidle" });
    await anon.getByRole("heading", { name: "No public record at this link" }).waitFor({ timeout: 15000 });
  }, page);

  // Leave the seed as the other journeys expect it.
  psql(`update public.milestones set private = false where id = 'm1'; delete from public.milestones where id = '${rid}'; delete from public.proof_graph_shares where owner_id = '${ben}';`);
  await b.close();
  summary();
})();
