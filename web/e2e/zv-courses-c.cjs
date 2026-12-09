// Brazework Courses, phase C (supabase/courses-c.sql): what a campus needs to switch.
// 1. Discussions: a student asks, the professor answers and pins it, the student is told.
// 2. Import: the professor imports a Common Cartridge (.imscc, as Canvas and Blackboard export) made
//    here: a module with a page, a link, an assignment and a discussion; a quiz is counted, not imported.
// 3. Roster sync: the school's admin (Maya, a Brazework admin here) syncs a OneRoster CSV export; the
//    class is made for its teacher (Ben) with Cara on its roster.
// 4. Single sign-on: a school that hasn't switched it on gets a clear note on the log-in page.
// 5. LTI 1.3: the professor adds a tool; launching it runs the OIDC login against a stand-in tool, and
//    the id_token it receives verifies against Brazework's published keys.
const crypto = require("crypto");
const { execSync } = require("child_process");
const { zipSync, strToU8 } = require("fflate");
const { BASE, step, browser, as, go, hydrated, summary } = require("./lib.cjs");

const psql = (sql) => execSync(`docker exec -i ${process.env.E2E_STACK || "forge-e2e"}-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();
const COURSE = `ME ${500 + (Date.now() % 90)}`;
const SYNCED = `ME ${600 + (Date.now() % 90)}`;

function cartridge() {
  const manifest = `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="m" xmlns="http://www.imsglobal.org/xsd/imsccv1p1/imscp_v1p1">
  <metadata><lom><general><title><string>Statics (Canvas)</string></title></general></lom></metadata>
  <organizations><organization identifier="org" structure="rooted-hierarchy"><item identifier="root">
    <item identifier="w1"><title>Week 1: Forces</title>
      <item identifier="i1" identifierref="r1"><title>Syllabus</title></item>
      <item identifier="i2" identifierref="r2"><title>Textbook</title></item>
      <item identifier="i3" identifierref="r3"><title>Homework 1</title></item>
      <item identifier="i4" identifierref="r4"><title>Introduce yourself</title></item>
      <item identifier="i5" identifierref="r5"><title>Quiz 1</title></item>
    </item>
  </item></organization></organizations>
  <resources>
    <resource identifier="r1" type="webcontent" href="wiki_content/syllabus.html"><file href="wiki_content/syllabus.html"/></resource>
    <resource identifier="r2" type="imswl_xmlv1p1"><file href="r2.xml"/></resource>
    <resource identifier="r3" type="associatedcontent/imscc_xmlv1p1/learning-application-resource" href="hw1/homework-1.html"><file href="hw1/homework-1.html"/><file href="hw1/assignment_settings.xml"/></resource>
    <resource identifier="r4" type="imsdt_xmlv1p1"><file href="r4.xml"/></resource>
    <resource identifier="r5" type="imsqti_xmlv1p2/imscc_xmlv1p1/assessment"><file href="r5/assessment.xml"/></resource>
  </resources>
</manifest>`;
  return Buffer.from(zipSync({
    "imsmanifest.xml": strToU8(manifest),
    "wiki_content/syllabus.html": strToU8("<html><body><h2>Statics</h2><p>Forces, moments and <b>free-body diagrams</b>.</p></body></html>"),
    "r2.xml": strToU8(`<webLink xmlns="http://www.imsglobal.org/xsd/imsccv1p1/imswl_v1p1"><title>Open textbook</title><url href="https://openstax.org/details/books/university-physics-volume-1"/></webLink>`),
    "hw1/homework-1.html": strToU8("<p>Draw free-body diagrams for problems 1 to 4.</p>"),
    "hw1/assignment_settings.xml": strToU8(`<assignment xmlns="http://canvas.instructure.com/xsd/cccv1p0"><title>Homework 1</title><points_possible>20</points_possible><due_at>2030-02-01T23:59:00</due_at></assignment>`),
    "r4.xml": strToU8(`<topic xmlns="http://www.imsglobal.org/xsd/imsccv1p1/imsdt_v1p1"><title>Introduce yourself</title><text texttype="text/html">&lt;p&gt;Who are you and what do you build?&lt;/p&gt;</text></topic>`),
    "r5/assessment.xml": strToU8("<questestinterop/>"),
  }));
}

(async () => {
  const cid = psql(`
    with c as (
      insert into public.communities (name, about, field, type, privacy, topics, rules, owner_id, owner_name, school_domain, course, term)
      select '${COURSE} · Statics', '', '', 'class', 'approval', '{}', '', u.id, 'Ben Cho', 'forge.test', '${COURSE}', 'Fall 2026' from auth.users u where u.email = 'ben@forge.test'
      returning id)
    select id from c;`).split("\n")[0];
  psql(`insert into public.community_members (community_id, uid, role) select '${cid}', id, case when email = 'ben@forge.test' then 'owner' else 'member' end from auth.users where email in ('ben@forge.test', 'cara@forge.test') on conflict do nothing;`);
  const b = await browser();
  try {
    const ben = await as(b, "ben@forge.test");
    const cara = await as(b, "cara@forge.test");

    await step("discussions: a student asks, the professor answers and pins it, and the student is told", async () => {
      await go(cara, `/c/${cid}/course?tab=discussions`);
      await hydrated(cara.getByRole("button", { name: "Start a discussion" }));
      await cara.getByRole("button", { name: "Start a discussion" }).click();
      const f = cara.getByRole("form", { name: "Start a discussion" });
      await f.getByLabel("Title").fill("Is the hinge a pin or a roller?");
      await f.getByLabel("What you want to talk about").fill("Problem 3, the left support.");
      await f.getByRole("button", { name: "Start it" }).click();
      await cara.waitForURL(/\/course\/d\//, { timeout: 15000 });
      const url = cara.url().replace(/^https?:\/\/[^/]+/, "");
      await go(ben, url);
      const r = ben.getByRole("form", { name: "Reply" });
      await hydrated(r.getByRole("button", { name: "Reply" }));
      await r.getByLabel("Your reply").fill("A pin: it takes force both ways.");
      await r.getByRole("button", { name: "Reply" }).click();
      await ben.getByRole("region", { name: "Replies" }).getByText("A pin: it takes force both ways.").waitFor({ timeout: 15000 });
      await ben.getByRole("button", { name: "Pin" }).click();
      await ben.getByRole("button", { name: "Pinned" }).waitFor({ timeout: 15000 });
      await go(cara, "/notifications");
      await cara.getByText(/replied to your discussion in/).first().waitFor({ timeout: 15000 });
    }, ben);

    await step("import: a Common Cartridge comes in as drafts: a page, a link, an assignment and a discussion; the quiz is counted", async () => {
      await go(ben, `/c/${cid}/course`);
      await hydrated(ben.getByRole("button", { name: "Import a course" }));
      await ben.getByRole("button", { name: "Import a course" }).click();
      const f = ben.getByRole("form", { name: "Import a course" });
      await f.locator('input[type="file"]').setInputFiles({ name: "statics.imscc", mimeType: "application/zip", buffer: cartridge() });
      await f.getByText(/1 page · 1 link · 1 assignment · 1 discussion/).waitFor({ timeout: 15000 });
      await f.getByText(/1 quiz \(rebuild/).waitFor();
      await f.getByRole("button", { name: "Import as drafts" }).click();
      await f.getByRole("status").getByText(/Imported 1 module: 1 page, 1 link, 1 assignment, 1 discussion/).waitFor({ timeout: 20000 });
      const row = psql(`select (select published from public.course_modules where community_id = '${cid}' and title = 'Week 1: Forces')::text || '|' || (select points || '|' || published from public.assignments where community_id = '${cid}' and title = 'Homework 1') || '|' || (select count(*) from public.course_items where community_id = '${cid}' and url like 'https://openstax.org/%')`);
      if (row !== "false|20.00|false|1") throw new Error(`imported: ${row}`);
    }, ben);

    const maya = await as(b, "maya@forge.test");
    await step("roster sync: the school's admin syncs a OneRoster export; the class is made for its teacher with the roster", async () => {
      await go(maya, "/school");
      const sync = maya.getByRole("region", { name: /Sync from your student system/ }).or(maya.locator('section[aria-labelledby="school-sync"]'));
      await hydrated(sync.getByRole("button", { name: "Sync the roster" }));
      await sync.locator('input[type="file"]').setInputFiles([
        { name: "classes.csv", mimeType: "text/csv", buffer: Buffer.from(`sourcedId,status,title,courseSourcedId,termSourcedIds\ne2e-${SYNCED},active,Dynamics,co1,t1\n`) },
        { name: "courses.csv", mimeType: "text/csv", buffer: Buffer.from(`sourcedId,title,courseCode\nco1,Dynamics,${SYNCED}\n`) },
        { name: "academicSessions.csv", mimeType: "text/csv", buffer: Buffer.from("sourcedId,title,type\nt1,Spring 2027,term\n") },
        { name: "users.csv", mimeType: "text/csv", buffer: Buffer.from("sourcedId,status,role,givenName,familyName,email\nu1,active,teacher,Ben,Cho,ben@forge.test\nu2,active,student,Cara,Diaz,cara@forge.test\n") },
        { name: "enrollments.csv", mimeType: "text/csv", buffer: Buffer.from(`sourcedId,status,classSourcedId,userSourcedId,role,primary\ne1,active,e2e-${SYNCED},u1,teacher,true\ne2,active,e2e-${SYNCED},u2,student,false\n`) },
      ]);
      await sync.getByText(/1 class with 1 teachers and 1 students/).waitFor({ timeout: 15000 });
      await sync.getByRole("button", { name: "Sync the roster" }).click();
      await sync.getByRole("status").getByText(/Synced 1 class: 1 ready now/).waitFor({ timeout: 15000 });
      const row = psql(`select c.name || '|' || c.term || '|' || (select count(*) from public.community_members m join auth.users u on u.id = m.uid where m.community_id = c.id and u.email in ('ben@forge.test', 'cara@forge.test')) from public.communities c where c.source_id = 'e2e-${SYNCED}'`);
      if (row !== `${SYNCED} · Dynamics|Spring 2027|2`) throw new Error(`synced: ${row}`);
    }, maya);

    await step("single sign-on: a school that hasn't switched it on gets a clear note", async () => {
      const ctx = await b.newContext();
      const page = await ctx.newPage();
      try {
        await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
        await page.getByText("Sign in with your school's single sign-on").click();
        await page.getByLabel("School email").fill("someone@forge.test");
        await page.getByRole("button", { name: "Continue" }).click();
        await page.getByText(/hasn't switched on single sign-on/).waitFor({ timeout: 15000 });
      } finally { await ctx.close(); }
    });

    await step("LTI 1.3: the professor adds a tool, and a launch hands the tool a signed id_token that verifies", async () => {
      const mod = psql(`select id from public.course_modules where community_id = '${cid}' limit 1`);
      psql(`update public.course_modules set published = true where id = '${mod}'`);
      await go(ben, `/c/${cid}/course`);
      const week = ben.getByRole("region", { name: "Week 1: Forces" });
      await hydrated(week.getByRole("button", { name: "Add material" }));
      await week.getByRole("button", { name: "Add material" }).click();
      const f = ben.getByRole("form", { name: "Add material" });
      await f.getByRole("radio", { name: "tool" }).click();
      await f.getByLabel("Tool name").fill("Statics lab");
      await f.getByLabel("Client ID").fill("e2e-tool");
      await f.getByLabel("Login URL").fill("https://tool.e2e.test/login");
      await f.getByLabel("Launch URL").fill("https://tool.e2e.test/launch");
      await f.getByRole("button", { name: "Add the tool" }).click();
      await f.getByRole("status").getByText(/deployment ID/).waitFor({ timeout: 15000 });
      // The launch, as the tool sees it (the browser can't reach a made-up tool domain, so this follows
      // the redirects by hand with Ben's session): Brazework sends the browser to the tool's login URL;
      // the tool asks Brazework's authorize for an id_token; Brazework answers with a page that posts it.
      const href = await week.getByRole("link", { name: /Statics lab/ }).getAttribute("href");
      const start = await ben.request.get(BASE + href, { maxRedirects: 0 });
      const login = new URL(start.headers()["location"] ?? "");
      if (login.origin + login.pathname !== "https://tool.e2e.test/login" || login.searchParams.get("client_id") !== "e2e-tool") throw new Error(`login redirect: ${login}`);
      const q = new URLSearchParams({ scope: "openid", response_type: "id_token", response_mode: "form_post", prompt: "none", client_id: "e2e-tool", redirect_uri: "https://tool.e2e.test/launch", login_hint: login.searchParams.get("login_hint"), lti_message_hint: login.searchParams.get("lti_message_hint"), state: "tool-state", nonce: "tool-nonce" });
      const auth = await ben.request.get(`${BASE}/api/lti/authorize?${q}`);
      const html = await auth.text();
      if (!/action="https:\/\/tool\.e2e\.test\/launch"/.test(html)) throw new Error(`authorize: ${auth.status()} ${html.slice(0, 200)}`);
      if (!/form-action 'self' https:/.test(auth.headers()["content-security-policy"] ?? "")) throw new Error("the authorize page can't post to the tool");
      const token = (html.match(/name="id_token" value="([^"]+)"/) ?? [])[1] ?? "";
      // The state is good once.
      const again = await ben.request.get(`${BASE}/api/lti/authorize?${q}`);
      if (again.status() !== 400) throw new Error(`a launch state was used twice: ${again.status()}`);
      const [h, p, s] = token.split(".");
      const { keys } = await (await fetch(`${BASE}/api/lti/jwks`)).json();
      const pub = crypto.createPublicKey({ key: keys[0], format: "jwk" });
      if (!crypto.createVerify("RSA-SHA256").update(`${h}.${p}`).verify(pub, Buffer.from(s, "base64url"))) throw new Error("the id_token doesn't verify");
      const body = JSON.parse(Buffer.from(p, "base64url").toString());
      if (body.aud !== "e2e-tool" || body.nonce !== "tool-nonce" || !body["https://purl.imsglobal.org/spec/lti/claim/roles"][0].endsWith("#Instructor")) throw new Error(`claims: ${JSON.stringify(body).slice(0, 300)}`);
    }, ben);
  } finally {
    psql(`delete from public.communities where id = '${cid}' or source_id = 'e2e-${SYNCED}'`);
    psql(`delete from public.roster_pending where sourced_id = 'e2e-${SYNCED}'`);
  }
  await b.close();
  summary();
})();
