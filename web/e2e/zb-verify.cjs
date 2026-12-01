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
const { execSync } = require("child_process");
const { BASE, step, browser, as, go, openLogs, summary } = require("./lib.cjs");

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

  await step("Ben's proof graph: who signed, as a picture and a list; shared, it opens signed out; stopped, it's gone", async () => {
    await go(page, `/u/${ben}`);
    const card = page.locator("[data-proof-graph]");
    await card.waitFor({ timeout: 15000 });
    const headline = await card.locator("[data-proof-graph-headline]").innerText();
    if (!/^\d+ results? signed by \d+ (person|people) from \d+ organizations?, across \d+ projects?\.$/.test(headline)) throw new Error("headline: " + headline);
    if (!(await card.locator('svg[data-proof-graph-svg="wide"]').isVisible())) throw new Error("no graph drawn");
    if ((await card.locator('svg[data-proof-graph-svg="wide"] [data-node]').count()) > 40) throw new Error("more than 40 nodes");
    // Cropped to what's drawn, and every name inside the picture (a small record isn't a dot in an empty square).
    const fit = await card.locator('svg[data-proof-graph-svg="wide"]').evaluate((svg) => {
      const vb = svg.viewBox.baseVal;
      const out = [...svg.querySelectorAll("text")].filter((t) => { const b = t.getBBox(); return b.x < vb.x - 1 || b.y < vb.y - 1 || b.x + b.width > vb.x + vb.width + 1 || b.y + b.height > vb.y + vb.height + 1; }).map((t) => t.textContent);
      return { height: vb.height, out };
    });
    if (fit.height >= 600) throw new Error(`the drawing wasn't cropped (${fit.height}px tall)`);
    if (fit.out.length) throw new Error(`names cut off at the edge: ${fit.out.join(", ")}`);
    await card.getByText("Show as a list").click();
    const list = card.locator("[data-proof-graph-list]");
    await list.getByRole("link", { name: "Static fire at 1.2 kN" }).waitFor({ timeout: 5000 });
    for (const t of ["Maya Patel", "Rocketry Club", "Robotics Society"]) await list.getByRole("link", { name: t }).first().waitFor({ timeout: 5000 });
    const text = await card.innerText();
    for (const t of ["Private milestone", "Verify e2e: igniter timing"]) if (text.includes(t)) throw new Error(`the graph shows "${t}" (private or revoked)`);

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
    if (!(await anon.locator('[data-proof-graph] svg[data-proof-graph-svg="phone"]').isVisible())) throw new Error("no phone graph");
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
    await anon.getByRole("heading", { name: "No proof graph at this link" }).waitFor({ timeout: 15000 });
  }, page);

  await step("hiding the milestone takes its page down at once", async () => {
    // From LinkedIn (BRA-10): the page says whose LinkedIn this is the record behind, and offers a recruiter a next step.
    await anon.goto(`${BASE}/v/m1?src=li`, { waitUntil: "networkidle" });
    await anon.getByRole("heading", { level: 1, name: "Static fire at 1.2 kN" }).waitFor({ timeout: 15000 });
    await anon.getByText(/LinkedIn\. This is the record behind it/).waitFor();
    await anon.getByRole("region", { name: "What next" }).getByRole("link", { name: "Find builders" }).waitFor();
    await go(page, `/u/${ben}`);
    await openLogs(page); // a long log on the profile is folded (FIX-240)
    const hide = page.getByRole("button", { name: /On your profile · Hide/ });
    const row = page.locator("li").filter({ hasText: "Static fire at 1.2 kN" }).filter({ has: hide }).last();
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
