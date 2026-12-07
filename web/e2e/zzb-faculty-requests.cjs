// Professors ask for faculty status, and a pilot starts at one department (BRA-120;
// supabase/faculty-requests.sql):
// 1. Brazework (Maya) starts a pilot at a school with no account: a college, a department, its chair.
// 2. A professor at that school asks from Your school: title, department, their page on the school's site.
// 3. The chair sees the request under Admin → Faculty requests, opens the page, and approves it.
// 4. The professor is on the faculty list: Start a class is there.
// 5. A lecturer asks with no department; Brazework approves on /admin, and they start a class with a roster.
// Three people sign up at a school made for this run; everything is removed at the end.
const { execSync } = require("child_process");
const { step, browser, as, go, hydrated, summary } = require("./lib.cjs");

const STACK = process.env.E2E_STACK || "forge-e2e";
const GW = process.env.E2E_GATEWAY_PORT || "54321";
const psql = (sql) => execSync(`docker exec -i ${STACK}-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();
const ANON = require("fs").readFileSync(require("path").join(__dirname, ".anon-key"), "utf8").trim();
const N = Date.now() % 100000;
const DOMAIN = `pilot${N}.edu`;
const SCHOOL = `Pilot Test University ${N}`;
const COLLEGE = "College of Engineering";
const DEPT = "Mechanical Engineering";
const who = { chair: `chair@${DOMAIN}`, prof: `prof@${DOMAIN}`, lect: `lect@${DOMAIN}` };
const PAGE = `https://me.${DOMAIN}/people/prof`;

async function signUp(email, first, last) {
  const r = await fetch(`http://localhost:${GW}/auth/v1/signup`, { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "forge-test-pass-1", data: { accountType: "professional", firstName: first, lastName: last, birthday: "1980-01-01" } }) });
  if (!r.ok) throw new Error(`sign-up for ${email}: ${r.status}`);
}

(async () => {
  // A school Brazework knows by its domain, with no account, colleges or admins yet.
  psql(`insert into public.school_domains (domain, school) values ('${DOMAIN}', '${SCHOOL}') on conflict (domain) do nothing`);
  await signUp(who.chair, "Cy", "Chair"); await signUp(who.prof, "Pam", "Prof"); await signUp(who.lect, "Lee", "Lecturer");
  psql(`update public.profiles set onboarded = true where id in (select id from auth.users where email like '%@${DOMAIN}');
    insert into public.forge_admins (uid) select id from auth.users where email = 'maya@forge.test' on conflict do nothing;`);
  const b = await browser();
  const maya = await as(b, "maya@forge.test");
  const prof = await as(b, who.prof);
  const chair = await as(b, who.chair);
  const lect = await as(b, who.lect);
  try {
    await step("Brazework starts a pilot at one department; the chair runs it, and nobody is a campus admin", async () => {
      await go(maya, "/admin");
      await maya.getByText("Start a department pilot").click();
      const form = maya.getByRole("form", { name: "Start a department pilot" });
      await hydrated(form.getByRole("button", { name: "Start the pilot" }));
      await form.getByLabel("School", { exact: true }).fill(SCHOOL);
      await form.getByLabel("Domain").fill(DOMAIN);
      await form.getByLabel("College").fill(COLLEGE);
      await form.getByLabel("Department").fill(DEPT);
      await form.getByLabel("Chair's school email").fill(who.chair);
      await form.getByRole("button", { name: "Start the pilot" }).click();
      await form.getByRole("status").getByText(/Pilot started/).waitFor({ timeout: 15000 });
      if (psql(`select count(*) from public.school_admins where domain = '${DOMAIN}' and unit_id is not null and role = 'admin'`) !== "1") throw new Error("the chair isn't the department's admin");
      if (psql(`select count(*) from public.school_admins where domain = '${DOMAIN}' and unit_id is null`) !== "0") throw new Error("someone became a campus admin");
    }, maya);

    await step("a professor asks from Your school, with their department and page", async () => {
      await go(prof, "/school");
      const card = prof.getByRole("region", { name: "Teach here" });
      await hydrated(card.getByRole("button", { name: "Ask to be faculty" }));
      await card.getByText(`Teach at ${SCHOOL}?`).waitFor();
      await card.getByRole("button", { name: "Ask to be faculty" }).click();
      const form = prof.getByRole("form", { name: "Ask to be faculty" });
      await form.getByLabel("Your title").fill("Associate Professor of Mechanical Engineering");
      await form.getByLabel("Department").selectOption({ label: `${DEPT} · ${COLLEGE}` });
      await form.getByLabel("Your page on the school's site").fill(PAGE);
      await form.getByRole("button", { name: "Send request" }).click();
      await prof.getByText(`You asked to be on ${SCHOOL}'s faculty list`).waitFor({ timeout: 15000 });
    }, prof);

    await step("the chair sees it under Admin, with the page, and approves it", async () => {
      await go(chair, "/school?tab=admin");
      const section = chair.locator("section", { has: chair.getByRole("heading", { name: "Faculty requests" }) });
      await section.getByText(who.prof).waitFor({ timeout: 15000 });
      if ((await section.getByRole("link", { name: PAGE }).getAttribute("href")) !== PAGE) throw new Error("the page link is missing");
      await hydrated(section.getByRole("button", { name: "Approve" }));
      await section.getByRole("button", { name: "Approve" }).click();
      // The page refreshes once it's decided, which can take the row away before its "Approved" line is read.
      await Promise.any([
        section.getByRole("status").getByText(/Approved: they're on the faculty list/).waitFor({ timeout: 15000 }),
        section.getByText(who.prof).waitFor({ state: "detached", timeout: 15000 }),
      ]);
      if (psql(`select count(*) from public.school_faculty where domain = '${DOMAIN}' and email = '${who.prof}'`) !== "1") throw new Error("not on the faculty list");
    }, chair);

    await step("the professor can start a class", async () => {
      await go(prof, "/school?tab=classes");
      await prof.getByRole("button", { name: "Start a class" }).waitFor({ timeout: 15000 });
      if (await prof.getByRole("region", { name: "Teach here" }).count()) throw new Error("still asked to request faculty status");
    }, prof);

    await step("a lecturer asks with no department; Brazework approves on /admin; they start a class with a roster", async () => {
      await go(lect, "/school");
      const card = lect.getByRole("region", { name: "Teach here" });
      await hydrated(card.getByRole("button", { name: "Ask to be faculty" }));
      await card.getByRole("button", { name: "Ask to be faculty" }).click();
      const form = lect.getByRole("form", { name: "Ask to be faculty" });
      await form.getByLabel("Your title").fill("Lecturer in Design");
      await form.getByLabel("Your page on the school's site").fill(`https://${DOMAIN}/people/lee`);
      await form.getByRole("button", { name: "Send request" }).click();
      await lect.getByText(`You asked to be on ${SCHOOL}'s faculty list`).waitFor({ timeout: 15000 });

      // The chair decides only their department's requests; this one waits for Brazework.
      await go(chair, "/school?tab=admin");
      await chair.getByRole("heading", { name: "Faculty requests" }).waitFor({ timeout: 15000 });
      if (await chair.getByText(who.lect).count()) throw new Error("the chair sees a request outside the department");

      await go(maya, "/admin");
      const section = maya.getByRole("region", { name: "Professors asking to be faculty" });
      const row = section.locator("div.p-4", { hasText: who.lect });
      await hydrated(row.getByRole("button", { name: "Approve" }));
      await row.getByRole("button", { name: "Approve" }).click();
      await Promise.any([
        row.getByRole("status").getByText(/Approved/).waitFor({ timeout: 15000 }),
        section.getByText(who.lect).waitFor({ state: "detached", timeout: 15000 }),
      ]);

      await go(lect, "/school?tab=classes");
      await hydrated(lect.getByRole("button", { name: "Start a class" }));
      await lect.getByRole("button", { name: "Start a class" }).click();
      const cls = lect.getByRole("form", { name: "Start a class" });
      await cls.getByLabel("Course").fill("DES 210");
      await cls.getByLabel("Name").fill("Studio Design");
      await cls.getByLabel(/Roster/).fill(`stu.one@${DOMAIN}\nstu.two@${DOMAIN}`);
      await cls.getByRole("button", { name: "Start the class" }).click();
      await cls.getByRole("status").getByText(/Class started with 2 students on the roster/).waitFor({ timeout: 15000 });
    }, lect);
  } finally {
    psql(`delete from public.communities where type = 'class' and school_domain = '${DOMAIN}';
      delete from public.faculty_requests where domain = '${DOMAIN}';
      delete from public.school_faculty where domain = '${DOMAIN}';
      delete from public.school_admins where domain = '${DOMAIN}';
      delete from public.school_units where domain = '${DOMAIN}';
      delete from public.school_domains where domain = '${DOMAIN}';
      delete from auth.users where email like '%@${DOMAIN}';`);
    await b.close();
    summary();
  }
})();
