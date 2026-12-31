// Home's top (BRA-81): the greeting in the forge band, then your record as a balance
// (components/app/record-curve.tsx). A member with nothing signed sees a calm start: "Your record
// starts here", a 0 and a faint dashed outline of the line instead of a real one. Once something is signed they see the count, the 12-week line, and
// "Ask for a signature" pointing at their newest milestone's project. Everything it makes is removed.
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { step, browser, as, go, summary } = require("./lib.cjs");

const db = `${process.env.E2E_STACK || "forge-e2e"}-db`;
const psql = (sql) => execSync(`docker exec -i ${db} psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();
const email = `home-balance-${Date.now() % 1000000}@forge.test`;
const PID = `e2e-hb-${Date.now() % 1000000}`;

// A brand-new member, made the way the stack makes its test members (local-supabase.sh), past onboarding.
async function newcomer() {
  const anon = fs.readFileSync(path.join(__dirname, ".anon-key"), "utf8").trim();
  const res = await fetch(`http://localhost:${process.env.E2E_GATEWAY_PORT || 54321}/auth/v1/signup`, {
    method: "POST", headers: { apikey: anon, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "forge-test-pass-1", data: { accountType: "student", firstName: "Hana", lastName: "Balance", birthday: "2004-01-01" } }),
  });
  if (!res.ok) throw new Error(`sign-up for the new member failed: ${res.status}`);
  psql(`update public.profiles set onboarded = true, field = 'Engineering' where id = (select id from auth.users where email = '${email}');`);
}

(async () => {
  await newcomer();
  const b = await browser();
  const page = await as(b, email);
  const hero = page.getByRole("region", { name: "Where you stand" });
  try {
    await step("nothing signed yet: the greeting, 'Your record starts here', a 0, and no line", async () => {
      await go(page, "/feed");
      await hero.getByRole("heading", { name: "Welcome, Hana" }).waitFor({ timeout: 15000 });
      await hero.getByText("Your record starts here", { exact: true }).waitFor();
      await hero.getByText(/Each signature adds one here/).waitFor();
      if (await hero.locator(".curve-svg").count()) throw new Error("an empty record still draws a line");
      // In its place, a faint dashed outline of a record to come, which can't be read like data.
      await hero.locator(".curve-ghost").waitFor();
      await hero.getByText("Your first signature starts the line").waitFor();
      if (await hero.getByRole("link", { name: /Ask for a signature|Ask to sign/ }).count()) throw new Error("'Ask for a signature' shows with nothing to ask about");
      // One place to put work in, not a second button here: Torch's box above, or the first-build box
      // where Torch is off (feed/page.tsx).
      await page.locator("#forge-search:visible, #first-build:visible").first().waitFor();
      if (await hero.getByRole("link", { name: /Log work/ }).count()) throw new Error("the band still has its own Log work button");
    }, page);

    await step("someone else's empty record shows no outline: it's addressed to its owner", async () => {
      const id = psql(`select id from auth.users where email = '${email}';`);
      const other = await as(b, "josh@forge.test");
      try {
        await go(other, `/u/${id}`);
        await other.getByRole("heading", { name: /Hana/ }).first().waitFor({ timeout: 15000 });
        await other.getByRole("tab", { name: /^Projects/ }).waitFor();
        if (await other.locator("[data-record-brain]").count()) throw new Error("another member's empty record offers questions nobody can answer");
        if (await other.locator(".curve-ghost").count()) throw new Error("another member's empty record shows the outline");
        if (await other.getByText("Your first signature starts the line").count()) throw new Error("a visitor sees 'Your first signature…'");
      } finally { await other.context().close(); }
    }, page);

    await step("once something is signed: the count, the 12-week line, and Ask for a signature points at its project", async () => {
      psql(`insert into public.projects (id, owner_id, title, summary, status) select '${PID}', id, 'Balance test rig', 'A rig for the Home balance test.', 'in_progress' from auth.users where email = '${email}';
        alter table public.milestones disable trigger user;
        insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, detail, achieved_on, status, reviewed_at)
          select '${PID}-m', '${PID}', id, null, '', 'Held 2 °C for a week', '', current_date, 'verified', now() from auth.users where email = '${email}';
        alter table public.milestones enable trigger user;`);
      await go(page, "/feed");
      await hero.getByRole("heading", { name: "Signed results on your record" }).waitFor({ timeout: 15000 });
      await hero.locator(".curve-svg").waitFor();
      if (await hero.locator(".curve-ghost").count()) throw new Error("the outline still shows once something is signed");
      await hero.getByText("1", { exact: true }).first().waitFor({ timeout: 5000 });
      const href = await hero.getByRole("link", { name: /Ask for a signature|Ask to sign/ }).getAttribute("href");
      if (href !== "/ask") throw new Error(`Ask for a signature goes to ${href}`); // BRA-103: /ask opens the right project
    }, page);

    await step("reading the line moves nothing beside it: the buttons and heading hold still while the reading changes", async () => {
      const held = () => hero.locator("a, button, h2").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}`; }).join("|"));
      const reading = hero.locator("[aria-live]");
      const size = page.viewportSize();
      try {
        // Phone width too: there the header is tight, and a longer reading used to wrap the buttons.
        for (const width of [size.width, 375]) {
          await page.setViewportSize({ width, height: size.height });
          await hero.locator(".curve-svg").scrollIntoViewIfNeeded();
          const box = await hero.locator(".curve-svg").boundingBox();
          await page.mouse.move(0, 0);
          await page.waitForTimeout(80);
          const before = await held(); // the card at rest, before anyone reads the line
          const seen = new Set();
          for (let i = 0; i < 12; i++) {
            await page.mouse.move(box.x + (box.width * (i + 0.5)) / 12, box.y + box.height / 2);
            await page.waitForTimeout(40);
            seen.add(await reading.textContent());
            const now = await held();
            if (now !== before) throw new Error(`at ${width}px, reading "${[...seen].pop()}" moved the buttons or heading: ${before} → ${now}`);
          }
          if (seen.size < 2) throw new Error(`at ${width}px, moving along the line never changed the reading`);
        }
      } finally { await page.setViewportSize(size); }
    }, page);
    await step("an older pending request and newly signed old work survive a long milestone history", async () => {
      psql(`alter table public.milestones disable trigger user;
        insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, detail, achieved_on, status, created_at, reviewed_at)
          select '${PID}-old-' || v.status, '${PID}', id, null, '', 'Older record', '', current_date - 120, v.status, now() - interval '120 days', v.reviewed_at
          from auth.users cross join (values ('pending', null::timestamptz), ('verified', now())) as v(status, reviewed_at) where email = '${email}';
        insert into public.milestones (id, project_id, owner_id, community_id, community_name, title, detail, achieved_on, status, created_at, reviewed_at)
          select '${PID}-new-' || n, '${PID}', id, null, '', 'Newer record', '', current_date - 1, 'declined', now() - interval '1 day', now()
          from auth.users cross join generate_series(1, 501) as n where email = '${email}';
        alter table public.milestones enable trigger user;`);
      await go(page, "/feed");
      await hero.getByText("1 waiting to be signed", { exact: true }).waitFor();
      await hero.getByText("+2 in 12 weeks", { exact: true }).waitFor();
    }, page);
  } finally {
    psql(`delete from public.milestones where project_id = '${PID}'; delete from public.projects where id = '${PID}'; delete from auth.users where email = '${email}';`);
    await b.close();
  }
  summary();
})();
