// Chats and pictures: the sidebar calls Messages "Chats"; the connections list shows each person's
// profile photo; a club's picture shows on its club page, in the Groups list and in the chat header,
// and its owner can change it from the club page. Profile photos show everywhere a person does: on a
// comment, in the projects list, and on a project's "Built by". A chat opens at its newest message, centred in its
// pane; hovering a message shows only its tools; scrolled back, Latest takes you down.
const { execSync } = require("child_process");
const { step, browser, as, go, summary } = require("./lib.cjs");

const psql = (sql) => execSync("docker exec -i forge-e2e-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA", { input: sql }).toString().trim();
const id = (email) => psql(`select id from auth.users where email = '${email}'`);

(async () => {
  const josh = id("josh@forge.test"), cara = id("cara@forge.test"), ben = id("ben@forge.test");
  const caraWas = psql(`select avatar_path from public.profiles where id = '${cara}'`);
  const logoWas = psql("select logo_path from public.communities where id = 'rkt'");
  const benWas = psql(`select avatar_path from public.profiles where id = '${ben}'`);
  const benPost = psql(`select id from public.posts where author_id = '${ben}' and body like 'Static fire #3%' limit 1`);
  const hadPair = psql(`select count(*) from public.connections where least(from_id, to_id) = least('${josh}'::uuid, '${cara}'::uuid) and greatest(from_id, to_id) = greatest('${josh}'::uuid, '${cara}'::uuid)`) !== "0";
  if (!hadPair) psql(`insert into public.connections (from_id, to_id, status, accepted_at) values ('${cara}', '${josh}', 'accepted', now())`);
  psql(`update public.profiles set avatar_path = '${cara}/e2e-face.webp' where id = '${cara}'`);
  psql(`update public.communities set logo_path = '${ben}/e2e-club.webp' where id = 'rkt'`);
  psql(`update public.profiles set avatar_path = '${ben}/e2e-ben.webp' where id = '${ben}'`);
  psql(`insert into public.comments (post_id, author_id, author_first, author_last, body) values ('${benPost}', '${cara}', 'Cara', 'Nguyen', 'e2e-look comment with a face')`);
  const b = await browser();
  const page = await as(b, "josh@forge.test");
  try {
    // Chats sit with who you're talking to, under Opportunities (app/(app)/sidebar.tsx has four places).
    await step("Opportunities has Chats, and nothing says Inbox", async () => {
      await go(page, "/opportunities");
      await page.getByRole("link", { name: "Chats" }).first().waitFor({ timeout: 15000 });
      if (await page.locator("nav").getByRole("link", { name: "Inbox", exact: true }).count()) throw new Error("the sidebar still says Inbox");
    }, page);

    await step("the connections list shows the person's profile photo", async () => {
      await go(page, "/network?tab=connections");
      const row = page.locator("div").filter({ has: page.getByRole("link", { name: /Cara/ }) }).filter({ has: page.locator("img") }).last();
      await row.waitFor({ timeout: 15000 });
      const src = await row.locator("img").first().getAttribute("src");
      if (!src || !src.includes("e2e-face.webp")) throw new Error(`the photo isn't Cara's (${src})`);
    }, page);

    await step("a comment shows its writer's photo, not just initials", async () => {
      await go(page, `/post/${benPost}`);
      const comments = page.getByRole("region", { name: "Comments" });
      await comments.getByText("e2e-look comment with a face").waitFor({ timeout: 15000 });
      const srcs = await comments.locator("img").evaluateAll((els) => els.map((e) => e.getAttribute("src") ?? ""));
      if (!srcs.some((s) => s.includes("e2e-face.webp"))) throw new Error(`no photo on Cara's comment (${srcs.join(", ")})`);
    }, page);

    await step("the projects list and a project's Built by show the owner's photo", async () => {
      await go(page, "/projects");
      const row = page.locator("article, li, div").filter({ has: page.getByRole("link", { name: "Liquid engine test stand" }) }).filter({ has: page.locator('img[src*="e2e-ben.webp"]') }).last();
      await row.waitFor({ timeout: 15000 });
      await go(page, "/projects/p1");
      const by = page.locator('a[href^="/u/"]').filter({ has: page.locator('img[src*="e2e-ben.webp"]') }).first();
      await by.waitFor({ timeout: 15000 });
    }, page);

    await step("the club's picture shows in the Groups list and the chat header", async () => {
      await go(page, "/messages?tab=groups");
      const row = page.locator('a[href^="/messages/g/"]', { hasText: "Rocketry Club" }).first();
      await row.waitFor({ timeout: 15000 });
      const src = await row.locator("img").first().getAttribute("src");
      if (!src || !src.includes("e2e-club.webp")) throw new Error(`the list shows ${src} for the club`);
      await row.click();
      await page.waitForURL(/\/messages\/g\//, { timeout: 15000 });
      const head = await page.locator("header img").first().getAttribute("src");
      if (!head || !head.includes("e2e-club.webp")) throw new Error(`the chat header shows ${head}`);
    }, page);

    // A long chat with Cara (40 messages, written straight into the database).
    const [ua, ub] = [josh, cara].sort();
    const madeConv = psql(`insert into public.conversations (user_a, user_b, started_by, status) values ('${ua}', '${ub}', '${josh}', 'active') on conflict (user_a, user_b) do nothing returning id`);
    const cid = madeConv || psql(`select id from public.conversations where user_a = '${ua}' and user_b = '${ub}'`);
    psql(`insert into public.messages (conversation_id, sender_id, body, created_at) select '${cid}', case when g % 2 = 0 then '${josh}'::uuid else '${cara}'::uuid end, 'e2e-look message ' || g, now() - interval '2 hours' + make_interval(mins => g) from generate_series(1, 40) g`);
    try {
      await step("a chat opens at its newest message, centred in its pane, with the box you type in lined up under it", async () => {
        await go(page, `/messages/${cid}`);
        const box = page.locator("[data-thread-scroll]");
        await box.getByText("e2e-look message 40", { exact: true }).waitFor({ timeout: 15000 });
        await page.waitForTimeout(400);
        const m = await box.evaluate((el) => {
          const col = el.firstElementChild.getBoundingClientRect(), pane = el.getBoundingClientRect();
          const form = document.querySelector("form textarea#msg").closest("form").firstElementChild.getBoundingClientRect();
          return { gap: el.scrollHeight - el.scrollTop - el.clientHeight, col: col.left + col.width / 2, pane: pane.left + pane.width / 2, form: form.left + form.width / 2, width: col.width };
        });
        if (m.gap > 4) throw new Error(`it opened ${m.gap}px above the newest message`);
        if (Math.abs(m.col - m.pane) > 2) throw new Error(`the conversation sits ${Math.round(m.col - m.pane)}px off the pane's centre`);
        if (Math.abs(m.form - m.col) > 2) throw new Error("the message box isn't lined up with the conversation");
        if (m.width > 770) throw new Error(`the conversation runs ${m.width}px wide`);
      }, page);

      await step("hovering a message shows its own tools, not every message's", async () => {
        await page.locator("[data-thread-scroll]").getByText("e2e-look message 39", { exact: true }).hover();
        await page.waitForTimeout(250);
        const shown = await page.locator("[data-message-tools]").evaluateAll((els) => els.filter((e) => getComputedStyle(e).visibility === "visible").length);
        if (shown !== 1) throw new Error(`${shown} toolbars showed for one hovered message`);
      }, page);

      await step("scrolled back, a Latest button takes you down to the newest message", async () => {
        const box = page.locator("[data-thread-scroll]");
        await box.evaluate((el) => { el.scrollTop = 0; });
        const jump = page.locator("[data-jump-latest]");
        await jump.waitFor({ timeout: 5000 });
        await jump.click();
        await page.waitForFunction(() => { const el = document.querySelector("[data-thread-scroll]"); return el.scrollHeight - el.scrollTop - el.clientHeight < 4; }, null, { timeout: 5000 });
        if (await jump.count()) throw new Error("the Latest button stayed after jumping down");
      }, page);
    } finally {
      if (madeConv) psql(`delete from public.conversations where id = '${cid}'`);
      else psql(`delete from public.messages where conversation_id = '${cid}' and body like 'e2e-look message %'`);
    }
  } finally {
    psql(`update public.profiles set avatar_path = '${caraWas}' where id = '${cara}'`);
    psql(`update public.communities set logo_path = '${logoWas}' where id = 'rkt'`);
    psql(`update public.profiles set avatar_path = '${benWas}' where id = '${ben}'`);
    psql(`delete from public.comments where body = 'e2e-look comment with a face'`);
    if (!hadPair) psql(`delete from public.connections where from_id = '${cara}' and to_id = '${josh}'`);
  }

  const owner = await as(b, "ben@forge.test");
  await step("the club's owner gets a picture button on the club page; a member doesn't", async () => {
    await go(owner, "/c/rkt");
    await owner.getByRole("button", { name: /club picture/ }).waitFor({ timeout: 15000 });
    await go(page, "/c/rkt");
    await page.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 15000 });
    if (await page.getByRole("button", { name: /club picture/ }).count()) throw new Error("a member can change the club picture");
  }, owner);

  await b.close();
  summary();
})();
