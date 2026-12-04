// Home's top (BRA-81): the greeting in the forge band, then your record as a balance
// (components/app/record-curve.tsx). A member with nothing signed sees a calm start: "Your record
// starts here", a 0 and no line. Once something is signed they see the count, the 12-week line, and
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
      await hero.getByRole("heading", { name: "Welcome back, Hana" }).waitFor({ timeout: 15000 });
      await hero.getByRole("heading", { name: "Your record starts here" }).waitFor();
      await hero.getByText(/Each signature adds one here/).waitFor();
      if (await hero.locator(".curve-svg").count()) throw new Error("an empty record still draws a line");
      if (await hero.getByRole("link", { name: /Ask for a signature|Ask to sign/ }).count()) throw new Error("'Ask for a signature' shows with nothing to ask about");
      await hero.getByRole("link", { name: /Log work/ }).waitFor();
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
      await hero.getByText("1", { exact: true }).first().waitFor({ timeout: 5000 });
      const href = await hero.getByRole("link", { name: /Ask for a signature|Ask to sign/ }).getAttribute("href");
      if (href !== `/projects/${PID}#log`) throw new Error(`Ask for a signature goes to ${href}`);
    }, page);
  } finally {
    psql(`delete from public.milestones where project_id = '${PID}'; delete from public.projects where id = '${PID}'; delete from auth.users where email = '${email}';`);
    await b.close();
  }
  summary();
})();
