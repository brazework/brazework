// Progress (app/(app)/dashboard, lib/story.ts): what someone has done, month by month, as the work itself, and one thing to
// do next. A student, a builder who isn't one, and someone with nothing yet. Never a chart, a percentage, a rank or a streak.
// Seeded by fixtures/progress-seed.sql, removed after.
const { execSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { step, browser, as, go, hydrated, summary } = require("./lib.cjs");

const db = `${process.env.E2E_STACK || "forge-e2e"}-db`;
// A member with nothing logged, made the way the stack makes its test members (local-supabase.sh):
// in the full suite every seeded member has logged work by the time this spec runs.
async function newcomer() {
  const email = `progress-empty-${Date.now() % 1000000}@forge.test`;
  const anon = fs.readFileSync(path.join(__dirname, ".anon-key"), "utf8").trim();
  const res = await fetch(`http://localhost:${process.env.E2E_GATEWAY_PORT || 54321}/auth/v1/signup`, {
    method: "POST", headers: { apikey: anon, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "forge-test-pass-1", data: { accountType: "student", firstName: "Nia", lastName: "Empty", birthday: "2004-01-01" } }),
  });
  if (!res.ok) throw new Error(`sign-up for the empty member failed: ${res.status}`);
  // Past onboarding, as seed.sql sets up the other test members.
  execSync(`docker exec -i ${db} psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -q`, { input: `update public.profiles set onboarded = true, field = 'Engineering' where id = (select id from auth.users where email = '${email}');` });
  return email;
}
const psqlFile = (f) => execSync(`docker exec -i ${db} psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -q`, { input: fs.readFileSync(path.join(__dirname, "fixtures", f)) });

(async () => {
  psqlFile("progress-seed.sql");
  const b = await browser();
  try {
    // What it must never do: turn a person's work into a score.
    const noScore = async (p) => {
      const text = await p.locator("main").innerText();
      const bad = text.match(/\b\d+% (of|complete|done|signed|verified)|streak|rank|top \d+/i);
      if (bad) throw new Error(`Progress scores the person: "${bad[0]}"`);
      if (await p.locator("main svg.recharts-surface, main canvas:not(.ember *), main [role=progressbar]").count()) throw new Error("there's a chart on Progress");
    };
    const maya = await as(b, "maya@forge.test");
    await step("a student: how many results are signed and by whom, one next step, and the work by month", async () => {
      await go(maya, "/dashboard");
      await maya.getByRole("heading", { level: 1, name: /results? of yours (is|are) signed\./ }).waitFor({ timeout: 15000 });
      const next = maya.getByRole("region", { name: "What to do next" });
      await next.getByRole("heading").waitFor();
      if ((await next.locator("a, button").count()) !== 1) throw new Error("there should be exactly one thing to do next");
      if (!(await maya.locator(".pg-month").count())) throw new Error("no months");
      await maya.getByText(/Signed by /).first().waitFor();
      await maya.getByText("Only you see this page.", { exact: false }).waitFor();
      await maya.getByRole("heading", { name: /Companies that looked/ }).waitFor();
      await noScore(maya);
    }, maya);

    const cara = await as(b, "cara@forge.test");
    await step("a builder who isn't a student gets the same page, with the people who signed for them", async () => {
      await go(cara, "/dashboard");
      await cara.getByRole("heading", { level: 1, name: /two results of yours are signed\./ }).waitFor({ timeout: 15000 });
      await noScore(cara);
    }, cara);

    const nia = await as(b, await newcomer());
    await step("nothing yet: it says where to start, and the button opens the box to log work", async () => {
      await go(nia, "/dashboard");
      await nia.getByRole("heading", { level: 1, name: "Nia, this is where your work adds up." }).waitFor({ timeout: 15000 });
      const start = nia.getByRole("region", { name: "What to do next" }).getByRole("button");
      await hydrated(start); await start.click();
      await nia.getByRole("form", { name: "Add your work" }).first().waitFor({ timeout: 15000 });
    }, nia);

    const phone = await as(b, "maya@forge.test", { width: 375, height: 812 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    await step("phone: the whole page fits", async () => {
      await go(phone, "/dashboard");
      await phone.getByRole("region", { name: "What to do next" }).waitFor({ timeout: 15000 });
      if (await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error("Progress scrolls sideways on a phone");
    }, phone);

    await step("no page errors", async () => {
      const errs = [maya, cara, nia, phone].flatMap((p) => p.errs);
      if (errs.length) throw new Error(errs[0]);
    });
  } finally {
    psqlFile("progress-unseed.sql");
    await b.close();
  }
  summary();
})();
