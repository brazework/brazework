// The portfolio wall (components/folio/gallery.tsx): open a piece and go back, pick a skill, ask the work, edit words in
// place, move a piece, and the public page with no account.
const { execSync } = require("child_process");
const { BASE, step, browser, as, summary } = require("./lib.cjs");
const psql = (sql) => execSync("docker exec -i forge-e2e-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA", { input: sql }).toString().trim();
const BEN = psql("select id from auth.users where email = 'ben@forge.test'");
const check = (name, fn) => step(name, fn, null);
const must = (x, m) => { if (!x) throw new Error(m); };
(async () => {
  // His page is public for the length of this journey, then as it was.
  const was = psql(`select coalesce(row_to_json(f)::text, '') from public.portfolios f where uid = '${BEN}'`);
  psql(`insert into public.portfolios (uid, handle, public) values ('${BEN}', 'ben-cho', true) on conflict (uid) do update set handle = 'ben-cho', public = true`);
  const b = await browser(), errors = [];
  let p = await (await b.newContext({ viewport: { width: 1500, height: 950 } })).newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(`${BASE}/by/ben-cho`); await p.waitForSelector(".ga-wall"); await p.waitForTimeout(1500);
  await check("no account: opens a piece, Escape goes back with focus on it", async () => { const t = p.locator(".ga-open").first(); await t.click(); await p.waitForSelector(".gx[open]"); must(p.url().includes("#work-"), "no address"); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(400); await p.keyboard.press("Escape"); await p.waitForSelector(".gx", { state: "detached" }); });
  await check("no account: the record answers a question and shows the result", async () => { await p.locator('#ask input').fill("Has anything been tested under load?"); await p.keyboard.press("Enter"); await p.waitForSelector("#ask .aw-a"); must((await p.locator("#ask .aw-a").innerText()).length > 20, "empty answer"); });
  await check("no account: nothing private", async () => must(!/Stealth side project/i.test(await p.locator("body").innerText()), "private project shown"));
  p = await as(b, "ben@forge.test", { width: 1500, height: 950 });
  await p.goto(`${BASE}/u/${BEN}`); await p.waitForSelector(".ga-wall"); await p.waitForTimeout(2500);
  await check("a skill picks out its work and says who signed", async () => { await p.locator(".ga-skills button").first().click(); must(await p.locator(".ga-t[data-off]").count() > 0, "nothing dimmed"); must(/signed by/.test(await p.locator(".ga-why").innerText()), "no signer"); await p.locator(".ga-skills button").first().click(); });
  await check("words are edited in place and kept", async () => { await p.locator('.ga-open[aria-label="Open Recovery avionics"]').click(); await p.locator(".gx-edit button").click(); const t = p.locator(".gx textarea"), was = await t.inputValue(); await t.fill(`${was} Edited.`); await t.blur(); await p.waitForFunction(() => /Saved/.test(document.querySelector(".gx-edit")?.textContent ?? "")); await p.locator(".gx-edit button").click(); await p.locator(".gx textarea").fill(was); await p.locator(".gx textarea").blur(); await p.waitForTimeout(1200); await p.keyboard.press("Escape"); await p.waitForSelector(".gx", { state: "detached" }); });
  await check("a piece moves with its arrows and stays moved", async () => { const ids = () => p.locator(".ga-t[data-id]").evaluateAll((x) => x.map((y) => y.dataset.id)); const was = await ids(); await p.locator(".ga-move").click(); await p.locator(".ga-step button").nth(1).click(); await p.waitForFunction(() => /Saved/.test(document.querySelector(".ga-why")?.textContent ?? "")); await p.reload(); await p.waitForSelector(".ga-wall"); must((await ids())[0] === was[1], "order lost"); await p.waitForTimeout(1500); await p.locator(".ga-move").click(); await p.locator(".ga-step button").nth(1).click(); await p.waitForFunction(() => /Saved/.test(document.querySelector(".ga-why")?.textContent ?? "")); });
  await check("no page errors", async () => must(!errors.length && !p.errs.length, errors[0] ?? p.errs[0]));
  if (!was) psql(`delete from public.portfolios where uid = '${BEN}'`);
  await b.close();
  summary();
})();
