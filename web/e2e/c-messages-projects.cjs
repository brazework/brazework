const { BASE, step, browser, as, go, closeTour, hydrated, summary } = require("./lib.cjs");
const BEN = process.env.BEN_ID, JOSH = process.env.JOSH_ID; // set by run.sh
// A sent message shows at once; reload until the server has it, so the other person can see it.
async function saved(page, path, text) {
  for (let i = 0; i < 10; i++) {
    await page.waitForTimeout(500);
    await go(page, path);
    if (await page.getByText(text).count()) return;
  }
  throw new Error(`"${text}" never reached the server`);
}

(async () => {
  const b = await browser();
  const josh = await as(b, "josh@forge.test");
  const ben = await as(b, "ben@forge.test");
  const hi = `Hey Ben, loved the static fire write-up ${Date.now() % 1000}`;
  let dm = "";
  await step("Josh messages Ben from his profile", async () => {
    await go(josh, `/u/${BEN}`);
    await josh.getByRole("button", { name: /^Message$/ }).first().click();
    await josh.waitForURL(/\/messages\/[^g]/, { timeout: 20000 });
    dm = new URL(josh.url()).pathname;
    await josh.locator("#msg").fill(hi);
    await josh.getByRole("button", { name: "Send", exact: true }).click();
    await josh.getByText(hi).first().waitFor({ timeout: 15000 });
    await saved(josh, dm, hi); // the server's copy, not just the instant (optimistic) bubble
  }, josh);
  await step("Ben sees it (in Inbox or Requests) and replies", async () => {
    await go(ben, dm);
    await ben.getByText(hi).first().waitFor({ timeout: 15000 });
    const accept = ben.getByRole("button", { name: /^Accept/ }).first();
    if (await accept.isVisible().catch(() => false)) { await accept.click(); await ben.waitForTimeout(1500); }
    await ben.locator("#msg").fill("Thanks Josh! Come to launch day Saturday.");
    await ben.getByRole("button", { name: "Send", exact: true }).click();
    await ben.getByText("Come to launch day Saturday.").first().waitFor({ timeout: 15000 });
    await saved(ben, dm, "Come to launch day Saturday.");
  }, ben);
  await step("Josh sees Ben's reply", async () => {
    await go(josh, dm);
    await josh.getByText("Come to launch day Saturday.").first().waitFor({ timeout: 15000 });
  }, josh);
  // The server renders in UTC; a member 14 hours ahead must get the same first render (no hydration
  // failure), then their own clock: message times are formatted with useTimeZone (events/local-time).
  await step("a thread opened far from UTC hydrates cleanly and shows local times", async () => {
    const far = await as(b, "josh@forge.test", { width: 1440, height: 950 }, { timezoneId: "Pacific/Kiritimati" });
    far.errs.length = 0;
    await go(far, dm);
    await far.getByText("Come to launch day Saturday.").first().waitFor({ timeout: 15000 });
    await far.waitForTimeout(1000);
    const bad = far.errs.find((e) => /hydrat/i.test(e));
    if (bad) throw new Error(bad.split("\n")[0]);
    await far.context().close();
  }, josh);
  await step("Josh sends a post to Ben", async () => {
    // From the post's own page (there's no feed to find it in since BRA-13).
    const pid = require("child_process").execSync("docker exec -i forge-e2e-db psql -U postgres -h localhost -d postgres -qtA", { input: "select id from public.posts where body like 'Static fire #3%' limit 1" }).toString().trim();
    await go(josh, `/post/${pid}`);
    const post = josh.locator("article").filter({ hasText: "Static fire #3" }).first();
    await post.waitFor({ timeout: 15000 });
    await post.getByRole("button", { name: "Send post to people" }).click();
    await josh.getByPlaceholder("People and group chats").waitFor();
    await josh.locator("button[aria-pressed]", { hasText: "Ben Cho" }).first().click();
    await josh.getByRole("button", { name: /^Send/ }).filter({ hasNotText: "people" }).last().click();
    await josh.waitForTimeout(1500);
    await go(josh, dm);
    await josh.getByText(/Static fire #3/).first().waitFor({ timeout: 15000 });
  }, josh);
  const title = `Wind tunnel rig ${Date.now() % 1000}`;
  await step("Josh adds a project", async () => {
    await go(josh, `/u/${JOSH}`);
    await josh.getByRole("button", { name: "Add project" }).first().click();
    await josh.fill('input[name="title"]', title);
    await josh.fill('textarea[name="summary"]', "A small open-loop wind tunnel for testing fin shapes.");
    // Adding a project goes in steps (lib/project-steps.ts): the specs are on the last one.
    const dialog = josh.locator("dialog[open]");
    await dialog.getByRole("button", { name: "Next" }).click();
    await dialog.getByRole("button", { name: "Next" }).click();
    await josh.locator('input[name="spec_label"]').first().fill("Test section");
    await josh.locator('input[name="spec_value"]').first().fill("30 × 30 cm");
    await josh.getByRole("button", { name: "Add project" }).last().click();
    await josh.getByText(title).first().waitFor({ timeout: 15000 });
  }, josh);
  await step("Josh adds Maya to the project's team (and its specs show)", async () => {
    await josh.getByRole("link", { name: title }).first().click();
    await josh.waitForURL(/\/projects\/[^/]+$/, { timeout: 15000 });
    const opt = await josh.locator("#team-add option", { hasText: "Maya Patel" }).getAttribute("value");
    await josh.locator("#team-add").selectOption(opt);
    await josh.getByRole("button", { name: "Add teammate" }).click();
    await josh.locator('[aria-label="Team"]').getByText("Maya Patel").waitFor({ timeout: 15000 });
    await josh.getByText("Built by the team").waitFor();
    await josh.getByText("30 × 30 cm").waitFor(); // the spec saved with the project shows on its page
  }, josh);
  await step("Josh posts an update about the project, shared with Rocketry Club", async () => {
    const stamp = Date.now() % 100000;
    await go(josh, "/communities/feed");
    // No dropdown: the post links to your latest project on its own, shown as a chip under the box.
    const linked = josh.getByRole("group", { name: "Linked project" });
    await linked.waitFor({ timeout: 15000 });
    const picked = (await linked.innerText()).trim();
    if (!picked.startsWith(title)) throw new Error(`the post should link the latest project, got ${picked}`);
    await closeTour(josh); // a "What's new" card can open over the composer
    // The composer streams in after the page: typing before React owns these fields gets wiped when it hydrates.
    await hydrated(josh.locator("#create-box"));
    await hydrated(josh.locator("#compose-club"));
    await josh.locator("#compose-club").selectOption({ label: "Rocketry Club" });
    await josh.locator("#create-box").fill(`Tunnel test section is sealed ${stamp}`);
    const post = josh.getByRole("button", { name: "Post", exact: true });
    await post.waitFor({ timeout: 10000 });
    if ((await josh.locator("#compose-club").inputValue()) !== "rkt") throw new Error("the club choice didn't stick");
    // Watch the server action itself, so a failure says where it stopped: never sent, still waiting, or answered.
    const sent = [];
    const onRequest = (r) => { if (r.method() === "POST" && r.headers()["next-action"]) sent.push({ r, at: Date.now(), status: null, failed: null }); };
    const onFinished = (r) => { const s = sent.find((x) => x.r === r); if (s) r.response().then((res) => { s.status = res?.status() ?? null; s.ms = Date.now() - s.at; }).catch(() => {}); };
    const onFailed = (r) => { const s = sent.find((x) => x.r === r); if (s) s.failed = r.failure()?.errorText ?? "failed"; };
    josh.on("request", onRequest); josh.on("requestfinished", onFinished); josh.on("requestfailed", onFailed);
    await post.click();
    // Saved = the box clears; refused = the composer shows why (role=alert). Either way, know which.
    const outcome = await Promise.race([
      josh.waitForFunction(() => document.querySelector("#create-box")?.value === "", null, { timeout: 30000 }).then(() => "saved"),
      josh.locator("form [role=alert]").first().waitFor({ timeout: 30000 }).then(async () => "refused: " + (await josh.locator("form [role=alert]").first().textContent())),
    ]).catch(() => "no response after 30s");
    josh.off("request", onRequest); josh.off("requestfinished", onFinished); josh.off("requestfailed", onFailed);
    if (outcome !== "saved") {
      const net = sent.length ? sent.map((s) => s.failed ? `request failed: ${s.failed}` : s.status ? `answered ${s.status} in ${s.ms} ms` : "request sent, no answer yet").join("; ") : "no request was sent";
      const btn = await post.isDisabled().catch(() => null) ? "Post button disabled" : "Post button enabled";
      throw new Error(`the post wasn't saved (${outcome}; ${net}; ${btn}; box: "${(await josh.locator("#create-box").inputValue()).slice(0, 40)}")`);
    }
    let seen = 0;
    for (let i = 0; i < 10 && !seen; i++) { if (i) await josh.waitForTimeout(1000); await go(josh, "/c/rkt"); seen = await josh.getByText(`Tunnel test section is sealed ${stamp}`).count(); }
    if (!seen) throw new Error("the update didn't reach the club");
    await go(josh, `/u/${JOSH}`); // back to the profile for the milestone steps
  }, josh);
  await step("Josh asks Rocketry Club to verify a milestone", async () => {
    const card = josh.locator("article, li, div").filter({ hasText: title }).filter({ has: josh.getByRole("button", { name: /Add milestone/ }) }).last();
    await card.getByRole("button", { name: /Add milestone/ }).click();
    await josh.fill('input[name="title"]', "Measured lift on 3 fin shapes");
    // The proof picker (FIX-235): the commit becomes a card with Enter; a second link left in the box still counts.
    await josh.fill('input[name="evidence"]', "https://github.com/josh/wind-tunnel/commit/3f2a9c1");
    await josh.press('input[name="evidence"]', "Enter");
    await josh.getByRole("list", { name: "Proof added" }).getByRole("listitem").first().waitFor({ timeout: 10000 });
    await josh.fill('input[name="evidence"]', "youtu.be/fin-shapes-run3");
    // A photo from his device goes with the links, and the officer sees the photo itself.
    await josh.getByLabel("Choose a photo or video", { exact: true }).setInputFiles({ name: "fins.png", mimeType: "image/png", buffer: await josh.screenshot() });
    await josh.getByRole("list", { name: "Photos and videos added" }).getByText("fins.png").waitFor({ timeout: 15000 });
    // Who can sign is said before he asks (lib/signers.ts): the club's officers, not him.
    await josh.getByText(/can sign this\. They'll see it on Home\./).waitFor({ timeout: 10000 });
    await josh.getByRole("button", { name: /Ask for verification/ }).click();
    await josh.getByText(/Measured lift on 3 fin shapes/).first().waitFor({ timeout: 15000 });
    const saved = require("child_process").execSync("docker exec -i forge-e2e-db psql -U postgres -h localhost -d postgres -tA", { input: "select evidence || '|' || (evidence_items->0->>'type') || '|' || (evidence_items->1->>'url') from public.milestones where title = 'Measured lift on 3 fin shapes' order by created_at desc limit 1" }).toString().trim();
    if (saved !== "https://github.com/josh/wind-tunnel/commit/3f2a9c1|image|https://youtu.be/fin-shapes-run3") throw new Error(`the photo and both links weren't saved: ${saved}`);
  }, josh);
  await step("Ben's week on Progress says a milestone is waiting for him", async () => {
    await go(ben, "/dashboard");
    const week = ben.getByRole("region", { name: /Your week/ });
    await week.getByText(/milestones? waiting for you to verify/).waitFor({ timeout: 15000 });
    const href = await week.getByRole("link", { name: /waiting for you to verify/ }).getAttribute("href");
    if (!/^\/c\/rkt\/manage\?tab=verify$/.test(href || "")) throw new Error("link: " + href);
  }, ben);
  await step("Ben (club owner) sees the request on Today and verifies it right there", async () => {
    await go(ben, "/feed");
    const inbox = ben.getByRole("region", { name: "Signatures waiting on you" });
    await inbox.getByText(/Measured lift on 3 fin shapes/).first().waitFor({ timeout: 15000 });
    await inbox.getByRole("button", { name: /^Verify$/ }).first().click();
    await ben.waitForLoadState("networkidle");
    await go(ben, "/c/rkt/manage?tab=verify");
    await ben.getByText("Recently reviewed").waitFor({ timeout: 15000 });
    await ben.getByText(/Measured lift on 3 fin shapes/).first().waitFor();
  }, ben);
  await step("Josh is notified and the proof shows on his profile", async () => {
    await go(josh, "/notifications");
    await josh.getByText(/verified your milestone/).first().waitFor({ timeout: 15000 });
    await go(josh, `/u/${JOSH}`);
    await josh.getByRole("tab", { name: /^Signed/ }).click();
    await josh.getByRole("region", { name: "Club-verified work" }).getByText("Measured lift on 3 fin shapes").first().waitFor({ timeout: 15000 });
  }, josh);
  await step("the proof card appears in Ben's feed", async () => {
    await go(ben, "/communities/feed");
    await ben.getByText("Measured lift on 3 fin shapes").first().waitFor({ timeout: 15000 });
  }, ben);
  console.log("page errors:", [...josh.errs, ...ben.errs].slice(0, 5));
  summary();
  await b.close();
})();
