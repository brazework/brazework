// The build workspace (supabase/build-workspace.sql), on a build of Ben's own:
// 1. He writes what's next and what broke, and Home takes him back to it. Visitors never see it.
// 2. A merged pull request, signed by GitHub, waits as a private draft. Nothing is posted until he says so; then it's one post.
// 3. His AI tool reads the build, leaves progress marked AI-assisted, and can't post it. Kept private, it's only in the workspace.
const crypto = require("crypto"), { execSync } = require("child_process");
const { BASE, step, browser, as, go, hydrated, summary } = require("./lib.cjs");
const psql = (sql) => execSync("docker exec -i forge-e2e-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA", { input: sql }).toString().trim();
const ben = psql("select id from auth.users where email = 'ben@forge.test'"), PID = "e2eworkspace", PAGE = `/projects/${PID}`;
const posts = () => Number(psql(`select count(*) from public.posts where project_id = '${PID}'`));
const clean = () => psql(`delete from public.posts where project_id = '${PID}'; delete from public.tool_drafts where kind = 'progress' and user_id = '${ben}'; delete from public.projects where id in ('${PID}', '${PID}-gone'); delete from public.github_installations where installation_id = 9177; delete from public.api_tokens where name = 'Codex e2e'`);

(async () => {
  clean();
  psql(`insert into public.projects (id, owner_id, title, summary) values ('${PID}', '${ben}', 'Workspace e2e rig', 'A rig for this test');
        insert into public.github_installations (installation_id, account_login, installed_by) values (9177, 'bencho', '${ben}');
        insert into public.project_repos (project_id, installation_id, repo_id, full_name, html_url, default_branch, linked_by) values ('${PID}', 9177, 771, 'bencho/rig', 'https://github.com/bencho/rig', 'main', '${ben}');`);
  const b = await browser();
  try {
    const page = await as(b, "ben@forge.test"), cara = await as(b, "cara@forge.test");
    const space = page.getByRole("region", { name: "Workspace" });
    const add = async (tab, ask, words) => { await space.getByRole("button", { name: tab, exact: true }).click(); const box = space.getByRole("textbox", { name: ask }); await box.fill(words); await page.keyboard.press("Enter"); await space.getByText(words).first().waitFor({ timeout: 20000 }); };

    await step("Ben writes what's next and what broke; it's there when he comes back, from Home too, and only for him", async () => {
      await go(page, PAGE); await hydrated(space.getByRole("button", { name: "Next step", exact: true }));
      await add("Next step", "What will you do next?", "Print the coupling with a flat");
      await add("It broke", "What broke, and what you saw", "The coupling slips at 1.8 Nm");
      await go(page, "/feed");
      await page.getByRole("region", { name: "Your next step" }).getByText("Print the coupling with a flat").waitFor({ timeout: 20000 });
      await page.getByRole("link", { name: /Pick it up/ }).click();
      await space.getByText("The coupling slips at 1.8 Nm").waitFor({ timeout: 30000 });
      await go(cara, PAGE);
      if (await cara.getByText(/Print the coupling with a flat|The coupling slips at/).count()) throw new Error("a visitor sees the workspace");
    }, page);

    await step("a merged pull request waits as a private draft; one tap puts it on the log, once", async () => {
      const body = JSON.stringify({ action: "closed", installation: { id: 9177 }, repository: { id: 771, full_name: "bencho/rig", html_url: "https://github.com/bencho/rig", default_branch: "main" }, pull_request: { number: 5, title: "Add a flat to the shaft", html_url: "https://github.com/bencho/rig/pull/5", merged: true, merged_at: new Date(Date.now() - 6e4).toISOString(), user: { login: "bencho" } } });
      const sig = `sha256=${crypto.createHmac("sha256", "whsec_github_e2e").update(body).digest("hex")}`;
      const r = await fetch(`${BASE}/api/github/webhook`, { method: "POST", headers: { "content-type": "application/json", "x-github-event": "pull_request", "x-github-delivery": crypto.randomUUID(), "x-hub-signature-256": sig }, body });
      if (r.status !== 200) throw new Error(`webhook ${r.status}`);
      if (posts()) throw new Error("it was posted without a yes");
      await go(cara, PAGE);
      if (await cara.getByRole("button", { name: "Add to my log" }).count()) throw new Error("a visitor sees the draft");
      await go(page, PAGE);
      const yes = page.getByRole("button", { name: "Add to my log" }); await hydrated(yes); await yes.click();
      // The button says "Saving" while it saves, so its name going away isn't the end of it: the card's own word is.
      await page.locator(".bp-done").getByRole("status").waitFor({ timeout: 20000 });
      if (posts() !== 1 || !/Add a flat to the shaft/.test(psql(`select body from public.posts where project_id = '${PID}'`))) throw new Error(`${posts()} posts`);
    }, page);

    await step("an AI tool opens the build and leaves progress, marked AI-assisted; kept private, it is never a post", async () => {
      const token = `forge_${crypto.randomBytes(24).toString("hex")}`;
      psql(`insert into public.api_tokens (user_id, name, token_hash, prefix, scopes) values ('${ben}', 'Codex e2e', '${crypto.createHash("sha256").update(token).digest("hex")}', '${token.slice(0, 11)}', '{read,draft}')`);
      const call = async (name, args) => (await fetch(`${BASE}/api/mcp`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) })).json();
      const read = JSON.stringify(await call("my_build", { project_id: PID }));
      if (!/Print the coupling with a flat/.test(read) || !/slips at 1.8 Nm/.test(read)) throw new Error(`my_build: ${read.slice(0, 200)}`);
      const saved = await call("save_progress", { project_id: PID, did: "Held 2 Nm for ten minutes", decided: ["Keep the flat"], next: "Run it for an hour" });
      if (saved.error || saved.result?.isError) throw new Error(JSON.stringify(saved).slice(0, 200));
      if (posts() !== 1) throw new Error("the tool posted");
      await go(page, PAGE);
      await page.getByText(/^AI-assisted/).first().waitFor({ timeout: 20000 });
      const keep = page.getByRole("button", { name: "Keep it private" }); await hydrated(keep); await keep.click();
      await keep.waitFor({ state: "detached", timeout: 20000 });
      await space.getByText("Run it for an hour").waitFor({ timeout: 20000 });
      if (posts() !== 1) throw new Error("keeping it private posted it");
    }, page);

    await step("a first session: one line makes the page, which asks one thing with the rest filled in; an ask that can't go leaves nothing behind", async () => {
      const mine = () => psql(`select id from public.projects where owner_id = '${ben}' and title like 'A soil sensor for my tomatoes%'`);
      await go(page, "/feed"); await hydrated(page.getByRole("button", { name: "Log work" }).first());
      await page.getByRole("button", { name: "Log work" }).first().click();
      const box = page.getByRole("dialog");
      await box.locator("textarea").fill("A soil sensor for my tomatoes. One battery now lasts three weeks.");
      // Ben has other builds, so it asks which one this goes on.
      const where = box.locator("select"), fresh = where.locator("option", { hasText: "A new project" });
      await fresh.waitFor({ state: "attached", timeout: 15000 });
      await where.selectOption(await fresh.getAttribute("value"));
      await box.getByRole("button", { name: /Make the project|Add it/ }).click();
      for (let n = 0; !mine() && n < 60; n++) await page.waitForTimeout(500);
      // This stack keeps no files, so the photo is only listed; reading it fails, and the page has to say so.
      psql(`select set_config('request.jwt.claim.sub', '${ben}', false); insert into public.project_files (project_id, kind, name, path, size) values ('${mine()}', 'file', 'board.jpg', '${mine()}/firstsession1.jpg', 10)`);
      await go(page, `/projects/${mine()}`);
      const who = page.getByRole("region", { name: "Who saw it work?" });
      await who.waitFor({ timeout: 30000 });
      if (!/One battery now lasts three weeks/.test(await who.getByRole("textbox", { name: "They'll sign" }).inputValue())) throw new Error("what he said isn't filled in");
      if (await page.getByText("Since you last logged").count()) throw new Error("the photo he just added is offered back as news");
      await hydrated(who.getByRole("button", { name: "Ask them to sign" }));
      await who.getByPlaceholder("Their email").fill("dana@example.com");
      await who.getByRole("button", { name: "Ask them to sign" }).click();
      await who.getByRole("alert").getByText(/couldn't read your photo/).waitFor({ timeout: 30000 });
      if (Number(psql(`select count(*) from public.milestones where project_id = '${mine()}'`))) throw new Error("a failed ask left something behind");
      psql(`delete from public.projects where id = '${mine()}'`);
    });
    await step("he deletes a project from its own menu: it asks first, Cancel keeps it, and Cara is never offered it", async () => {
      const there = () => Number(psql(`select count(*) from public.projects where id = '${PID}-gone'`));
      psql(`insert into public.projects (id, owner_id, title, summary) values ('${PID}-gone', '${ben}', 'A build to delete', 'Made for this test')`);
      const ask = async () => { await page.getByRole("button", { name: "More for A build to delete" }).click(); await page.getByRole("button", { name: "Delete project" }).click(); return page.getByRole("alertdialog"); };
      await go(page, "/projects"); await hydrated(page.getByRole("button", { name: "More for A build to delete" }));
      await (await ask()).getByRole("button", { name: "Cancel" }).click();
      if (there() !== 1) throw new Error("Cancel deleted it");
      await go(cara, `/projects/${PID}-gone`); await cara.locator(".pj-more summary").click();
      if (await cara.getByRole("button", { name: "Delete project" }).count()) throw new Error("someone else is offered Delete");
      await go(page, `/projects/${PID}-gone`); await hydrated(page.locator(".pj-more summary")); await page.locator(".pj-more summary").click();
      await page.getByRole("button", { name: "Delete project" }).click();
      await page.getByRole("alertdialog").getByText(/can't be undone/).waitFor();
      await page.getByRole("alertdialog").getByRole("button", { name: "Delete project" }).click();
      await page.waitForURL(/\/projects$/, { timeout: 30000 });
      if (there() !== 0) throw new Error("it's still there");
    });
    await step("on a phone, the workspace fits", async () => {
      const phone = await as(b, "ben@forge.test", { width: 390, height: 844 }, { isMobile: true, hasTouch: true });
      await go(phone, PAGE);
      const wide = await phone.evaluate(() => document.scrollingElement.scrollWidth - innerWidth);
      if (wide > 1) throw new Error(`it scrolls sideways by ${wide}px`);
      await phone.context().close();
    });
  } finally { clean(); await b.close(); }
  summary();
})();
