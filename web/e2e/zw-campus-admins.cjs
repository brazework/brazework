// Campus admins and the dean's office (BRA-7; supabase/campus-admins.sql, campus-admins-b.sql):
// 1. The campus admin adds a college under Admin and makes the dean its College admin; the school's
//    tree shows both, and the only campus admin can't step down.
// 2. A club's request waits, unplaced: under Clubs it "Needs a college", and the campus places it.
// 3. The dean's office sees it on Overview and under Clubs as "Waiting on you", with the club's proof,
//    and verifies it.
// 4. The club's officer sees the school's badge on Manage → School.
// Three people sign up at a school made for this run; everything is removed at the end.
const { execSync } = require("child_process");
const { step, browser, as, go, hydrated, summary } = require("./lib.cjs");

const STACK = process.env.E2E_STACK || "forge-e2e";
const GW = process.env.E2E_GATEWAY_PORT || "54321";
const psql = (sql) => execSync(`docker exec -i ${STACK}-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();
const ANON = require("fs").readFileSync(require("path").join(__dirname, ".anon-key"), "utf8").trim();
const N = Date.now() % 100000;
const DOMAIN = `campus${N}.edu`;
const SCHOOL = `Campus Test University ${N}`;
const CLUB = `Campus Formula ${N}`;
const COLLEGE = "College of Engineering";
const who = { campus: `provost@${DOMAIN}`, dean: `dean@${DOMAIN}`, officer: `officer@${DOMAIN}` };

async function signUp(email, first, last) {
  const r = await fetch(`http://localhost:${GW}/auth/v1/signup`, { method: "POST", headers: { apikey: ANON, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "forge-test-pass-1", data: { accountType: "student", firstName: first, lastName: last, birthday: "1990-01-01" } }) });
  if (!r.ok) throw new Error(`sign-up for ${email}: ${r.status}`);
}

(async () => {
  psql(`insert into public.school_domains (domain, school) values ('${DOMAIN}', '${SCHOOL}') on conflict (domain) do update set school = excluded.school`);
  await signUp(who.campus, "Pat", "Provost"); await signUp(who.dean, "Dee", "Dean"); await signUp(who.officer, "Olu", "Officer");
  psql(`do $$ declare campus uuid := (select id from auth.users where email = '${who.campus}'); officer uuid := (select id from auth.users where email = '${who.officer}'); org text; c text; begin
    update public.profiles set onboarded = true where id in (select id from auth.users where email like '%@${DOMAIN}');
    insert into public.organizations (type, name, domain, official, verification_status, created_by) values ('school', '${SCHOOL}', '${DOMAIN}', true, 'verified', campus) returning id into org;
    insert into public.organization_admins (org_id, uid) values (org, campus);
    insert into public.communities (name, about, field, type, privacy, topics, rules, owner_id, owner_name, school_domain)
      values ('${CLUB}', 'We build a Formula SAE car.', 'Other', 'field', 'public', '{}', '', officer, 'Olu Officer', '${DOMAIN}') returning id into c;
    insert into public.community_members (community_id, uid, role) values (c, officer, 'owner');
  end $$;`);
  const CID = psql(`select id from public.communities where name = '${CLUB}'`);
  const b = await browser();
  const officer = await as(b, who.officer);
  const campus = await as(b, who.campus);
  try {
    await step("the officer asks the school to verify the club", async () => {
      await go(officer, `/c/${CID}/manage?tab=school`);
      await hydrated(officer.getByRole("button", { name: "Ask to be verified" }));
      await officer.locator('input[placeholder="University of Hartford"]').fill(SCHOOL);
      await officer.getByLabel("School website").fill(`https://${DOMAIN}`);
      await officer.getByLabel(/Proof the club is part of the school/).fill(`https://${DOMAIN}/orgs/formula`);
      await officer.getByRole("button", { name: "Ask to be verified" }).click();
      await officer.getByText(new RegExp(`Waiting for review: ${SCHOOL}`)).waitFor({ timeout: 15000 });
      await officer.getByText(/places it with your college, and that dean's office verifies it/).waitFor();
    }, officer);

    await step("the campus admin adds a college and makes the dean its College admin; the only campus admin can't step down", async () => {
      await go(campus, "/school?tab=admin");
      const unit = campus.getByRole("form", { name: "Add a college or department" });
      await hydrated(unit.getByRole("button", { name: "Add" }));
      await unit.getByLabel("Name").fill(COLLEGE);
      await unit.getByRole("button", { name: "Add" }).click();
      await unit.getByRole("status").getByText(`College added: ${COLLEGE}.`).waitFor({ timeout: 15000 });
      await campus.reload();
      const person = campus.getByRole("form", { name: "Add someone" });
      await hydrated(person.getByRole("button", { name: "Add" }));
      await person.getByLabel("School email").fill(who.dean);
      await person.getByLabel("Role").selectOption("admin");
      await person.getByLabel("Where").selectOption({ label: COLLEGE });
      await person.getByRole("button", { name: "Add" }).click();
      await person.getByRole("status").getByText(`${who.dean} added as an admin.`).waitFor({ timeout: 15000 });
      await campus.reload();
      const tree = campus.getByRole("list", { name: "Colleges, departments and admins" });
      await tree.getByText(COLLEGE).waitFor({ timeout: 15000 });
      await tree.getByText("College admin").waitFor();
      await campus.getByText(/You're the only campus admin, so you can't step down/).waitFor();
      if (await tree.getByRole("button", { name: "Step down" }).count()) throw new Error("the only campus admin can step down");
    }, campus);

    await step("the campus sees the request needs a college, and places it there", async () => {
      await go(campus, "/school?tab=clubs");
      const row = campus.getByRole("list", { name: "Clubs asking to be verified" }).getByRole("listitem").filter({ hasText: CLUB });
      await row.getByText("Needs a college").waitFor({ timeout: 15000 });
      const where = row.getByLabel(`Where ${CLUB} sits`);
      await hydrated(where);
      await where.selectOption({ label: COLLEGE });
      for (let i = 0; i < 30 && psql(`select coalesce(u.name, '') from public.club_school_links l left join public.school_units u on u.id = l.unit_id where l.community_id = '${CID}'`) !== COLLEGE; i++) await new Promise((r) => setTimeout(r, 500));
      if (psql(`select u.name from public.club_school_links l join public.school_units u on u.id = l.unit_id where l.community_id = '${CID}'`) !== COLLEGE) throw new Error("the request wasn't placed");
    }, campus);

    const dean = await as(b, who.dean);
    await step("the dean's office sees it waiting on them, with the club's proof, and verifies it", async () => {
      await go(dean, "/school");
      await dean.getByText("College admin", { exact: true }).first().waitFor({ timeout: 15000 });
      await dean.getByRole("region", { name: "Next" }).getByText(/waiting for your office to verify it/).waitFor();
      await dean.locator('dl[aria-label="Your part of the school"]').getByText("Clubs waiting").waitFor();
      await go(dean, "/school?tab=clubs");
      const row = dean.getByRole("list", { name: "Clubs asking to be verified" }).getByRole("listitem").filter({ hasText: CLUB });
      await row.getByText("Waiting on you").waitFor({ timeout: 15000 });
      if ((await row.getByRole("link", { name: /Their proof/ }).getAttribute("href")) !== `https://${DOMAIN}/orgs/formula`) throw new Error("the proof link is missing");
      await hydrated(row.getByRole("button", { name: "Verify" }));
      await row.getByRole("button", { name: "Verify" }).click();
      // The page refreshes on its own once the club is verified (LiveRefresh), which can move it into
      // Verified clubs before the "Verified." line is read: either one shows it worked.
      await Promise.any([
        row.getByRole("status").getByText("Verified.").waitFor({ timeout: 15000 }),
        dean.getByRole("list", { name: "Verified clubs" }).getByText(CLUB).waitFor({ timeout: 15000 }),
      ]);
      if (psql(`select status from public.club_school_links where community_id = '${CID}'`) !== "verified") throw new Error("not verified");
    }, dean);

    await step("the officer sees the school's badge", async () => {
      await go(officer, `/c/${CID}/manage?tab=school`);
      await officer.getByText(`${SCHOOL} club`, { exact: true }).first().waitFor({ timeout: 15000 });
    }, officer);
  } finally {
    psql(`delete from public.notifications where community_id = '${CID}';
      delete from public.club_school_links where community_id = '${CID}';
      delete from public.communities where id = '${CID}';
      delete from public.school_admins where domain = '${DOMAIN}';
      delete from public.school_units where domain = '${DOMAIN}';
      delete from public.organization_admins where org_id in (select id from public.organizations where domain = '${DOMAIN}');
      delete from public.organizations where domain = '${DOMAIN}';
      delete from public.school_domains where domain = '${DOMAIN}';
      delete from auth.users where email like '%@${DOMAIN}';`);
    await b.close();
    summary();
  }
})();
