// Chapters, end to end. Since BRA-18 a chapter is a club with a national parent: the lead starts it
// like any club, Brazework links it to NSBE National, a member joins through the invite and lands in
// the chapter, posts go to the chapter by default, a first-timer starts their build from one
// question, the lead sees the week's roster, and the (hidden) national page still ranks chapters.
const { BASE, step, browser, as, go, hydrated, closeTour, summary } = require("./lib.cjs");
const { execSync } = require("child_process");
const psql = (sql) => execSync(`docker exec -i ${process.env.E2E_STACK || "forge-e2e"}-db psql -U postgres -h localhost -d postgres -tA`, { input: sql }).toString().trim();
(async () => {
  const b = await browser();
  const josh = await as(b, "josh@forge.test");
  const chapter = "NSBE - Brazework test school";
  let cid = "", code = "";
  await step("an old 'start a chapter' link lands on starting a club", async () => {
    await go(josh, "/chapters/new");
    await josh.waitForURL((u) => u.pathname === "/communities" && u.searchParams.get("tab") === "create", { timeout: 15000 });
    await closeTour(josh);
    if (await josh.getByText("Starting a chapter of a national org?").count()) throw new Error("the start-a-chapter card is still on Start a club");
  }, josh);
  await step("a lead starts their chapter as a club, and it's linked to NSBE National", async () => {
    await josh.fill('input[name="name"]', chapter);
    await josh.fill('textarea[name="about"], input[name="about"]', "The NSBE chapter at the Brazework test school. We build and sign each other's milestones.");
    await josh.locator('button[type="submit"]').click();
    await josh.waitForURL(/\/c\/[^/?]+/, { timeout: 20000 });
    cid = new URL(josh.url()).pathname.split("/")[2];
    // Linking a club to its national organization is done by Brazework (create_chapter's own message
    // says "contact Brazework to link it as the chapter").
    psql(`update public.communities set network_id = (select id from public.organizations where slug = 'nsbe' and type = 'network') where id = '${cid}'`);
    code = [...Array(16)].map(() => Math.floor(Math.random() * 16).toString(16)).join("");
    psql(`insert into public.community_invites (code, community_id, created_by) values ('${code}', '${cid}', (select id from auth.users where email = 'josh@forge.test'))`);
    await go(josh, `/c/${cid}`);
    const line = josh.getByText("Chapter of NSBE National");
    await line.waitFor({ timeout: 15000 });
    if (await josh.getByRole("link", { name: /Chapter of NSBE National/ }).count()) throw new Error("the chapter line should be a label now that the national page is hidden");
  }, josh);

  const cara = await as(b, "cara@forge.test");
  await step("a member joins through the invite link and lands in the chapter", async () => {
    await go(cara, `/join/${code}`);
    await cara.getByRole("button", { name: `Join ${chapter}` }).click();
    await cara.waitForURL((u) => u.pathname === `/c/${cid}` && u.searchParams.get("joined") === "1", { timeout: 20000 });
  }, cara);
  await step("the welcome on the club page points at logging your work", async () => {
    await cara.getByRole("link", { name: /Log your work/ }).waitFor({ timeout: 15000 });
  }, cara);
  // The first session (Linear BRA-34): one sentence starts the build, then its first milestone with
  // proof, then who saw it. A club member can send it to the club's officers right there.
  await step("a first-timer starts their build from one question on Home, then logs its first milestone", async () => {
    await go(cara, "/feed");
    await closeTour(cara);
    const first = cara.getByRole("region", { name: "Your first build" });
    await first.waitFor({ timeout: 15000 });
    await hydrated(cara.locator("#first-build"));
    await cara.fill("#first-build", "A wind tunnel for the regional competition");
    await first.getByRole("button", { name: /Start my build/ }).click();
    await first.waitFor({ state: "detached", timeout: 20000 });
    const ms = cara.getByRole("region", { name: "Your first milestone" });
    await ms.getByRole("heading", { name: /A wind tunnel for the regional competition/ }).waitFor({ timeout: 15000 });
    // A starter title to tap (Engineering, guessed from the build), then edited like any other.
    await hydrated(ms.getByRole("group", { name: "Starter milestones" }).getByRole("button").first());
    await ms.getByRole("group", { name: "Starter milestones" }).getByRole("button", { name: "First prototype built" }).click();
    if ((await cara.locator("#first-milestone").inputValue()) !== "First prototype built") throw new Error("the starter title didn't fill the box");
    await cara.locator("#first-milestone").fill("Fan mounted and the tunnel runs");
    await ms.getByLabel("Proof", { exact: true }).fill("https://github.com/cara/wind-tunnel/pull/1");
    await ms.getByRole("button", { name: /Next: who saw it/ }).click();
  }, cara);
  await step("who saw it: nothing is sent until the button says so, and the chapter's officers get it", async () => {
    const ask = cara.getByRole("region", { name: "Ask someone to sign" });
    await ask.getByRole("heading", { name: "Who saw this? Ask them to sign" }).waitFor({ timeout: 10000 });
    await ask.getByText("Fan mounted and the tunnel runs").waitFor();
    if (psql(`select count(*) from public.milestones m join auth.users u on u.id = m.owner_id where u.email = 'cara@forge.test' and m.title = 'Fan mounted and the tunnel runs'`) !== "0") throw new Error("the milestone was saved before the member said yes");
    await ask.getByRole("radio", { name: /My club/ }).click();
    await ask.getByRole("radiogroup", { name: "Your club" }).getByRole("radio", { name: chapter }).click();
    await ask.getByRole("button", { name: `Send to ${chapter}` }).click();
    await cara.getByRole("status").getByText(`Sent to ${chapter}`).waitFor({ timeout: 20000 });
    const row = psql(`select m.status || '|' || m.community_id from public.milestones m join auth.users u on u.id = m.owner_id where u.email = 'cara@forge.test' and m.title = 'Fan mounted and the tunnel runs'`);
    if (row !== `pending|${cid}`) throw new Error("milestone: " + row);
    await cara.getByRole("status").getByRole("button", { name: "Done" }).click();
    await cara.getByRole("group", { name: "Linked project" }).getByText("A wind tunnel for the regional competition").waitFor({ timeout: 15000 });
    // Posts go to the chapter unless you pick otherwise.
    await hydrated(cara.locator("#compose-club"));
    if ((await cara.locator("#compose-club").inputValue()) !== cid) throw new Error("the composer should post to the chapter by default");
  }, cara);
  await step("a post lands on the chapter's page", async () => {
    const box = cara.locator("#create-box");
    await hydrated(box);
    await box.fill("Wind tunnel fan arrived. Mounting it this weekend.");
    await cara.getByRole("button", { name: "Post", exact: true }).click();
    await cara.waitForFunction(() => document.querySelector("#create-box")?.value === "", null, { timeout: 30000 });
    await go(cara, `/c/${cid}`);
    await cara.locator("article").filter({ hasText: "Wind tunnel fan arrived" }).first().waitFor({ timeout: 15000 });
  }, cara);
  await step("the lead's week: who posted, and a brand-new member isn't called quiet", async () => {
    await go(josh, `/c/${cid}/manage?tab=report`);
    await josh.getByRole("region", { name: "Posted this week" }).getByText(/Cara/).waitFor({ timeout: 15000 });
    await josh.getByRole("region", { name: "On a streak" }).waitFor();
    await josh.getByRole("region", { name: "Waiting for verification" }).waitFor();
    if ((await josh.getByRole("region", { name: "Quiet for 7+ days" }).innerText()).includes("Cara")) throw new Error("a member who joined today was listed as quiet");
  }, josh);
  await step("NSBE National ranks chapters across schools, signed out", async () => {
    const anon = await b.newPage();
    await anon.goto(`${BASE}/n/nsbe`, { waitUntil: "networkidle" });
    const row = anon.getByRole("region", { name: "Most active chapters" }).locator("li").first();
    await row.getByText(chapter).waitFor({ timeout: 15000 });
    if (!(await row.innerText()).includes("1/2 active")) throw new Error(`expected 1 of 2 members active, got: ${(await row.innerText()).replace(/\s+/g, " ")}`);
    if ((await anon.content()).includes("Wind tunnel fan arrived")) throw new Error("the national page leaked a post");
    await anon.close();
  }, josh);
  summary();
  await b.close();
})();
