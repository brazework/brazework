// Accessibility (WCAG 2.1 AA, docs/accessibility.md): axe-core on the pages schools and students use
// most, in light and dark, as a student and as a professor. Any violation fails, with what and where.
// A small class with a published module, an assignment and a quiz is made in the database and removed
// at the end.
const fs = require("fs");
const { execSync } = require("child_process");
const { BASE, step, browser, as, summary } = require("./lib.cjs");

const psql = (sql) => execSync(`docker exec -i ${process.env.E2E_STACK || "forge-e2e"}-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA`, { input: sql }).toString().trim();
const axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const COURSE = `ME ${100 + (Date.now() % 90)}`;

async function audit(page, path) {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await page.addScriptTag({ content: axe });
  const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } })).violations
    .map((x) => `${x.impact} ${x.id}: ${x.help} (${x.nodes.slice(0, 2).map((n) => n.target.join(" ")).join("; ")})`));
  if (v.length) throw new Error(`${path}: ${v.join(" | ")}`);
}

(async () => {
  const cid = psql(`
    with c as (
      insert into public.communities (name, about, field, type, privacy, topics, rules, owner_id, owner_name, school_domain, course, term)
      select '${COURSE} · Statics', '', '', 'class', 'approval', '{}', '', u.id, 'Ben Cho', 'forge.test', '${COURSE}', 'Fall 2026' from auth.users u where u.email = 'ben@forge.test'
      returning id)
    select id from c;`).split("\n")[0];
  psql(`insert into public.community_members (community_id, uid, role) select '${cid}', id, case when email = 'ben@forge.test' then 'owner' else 'member' end from auth.users where email in ('ben@forge.test', 'cara@forge.test') on conflict do nothing;
    with m as (insert into public.course_modules (community_id, title, published) values ('${cid}', 'Week 1', true) returning id)
    insert into public.course_items (module_id, community_id, kind, title, body) select id, '${cid}', 'page', 'Read me', 'How this course runs.' from m;
    insert into public.assignments (community_id, title, due_at, published, rubric) values ('${cid}', 'Free-body diagrams', now() + interval '3 days', true, '[{"id":"r1","criterion":"Diagram","points":10,"outcome":"1"}]');`);
  const aid = psql(`select id from public.assignments where community_id = '${cid}' limit 1`);
  const b = await browser();
  try {
    for (const scheme of ["light", "dark"]) {
      await step(`a student's pages have no WCAG 2.1 AA violations (${scheme})`, async () => {
        const cara = await as(b, "cara@forge.test", undefined, { colorScheme: scheme });
        try {
          for (const path of ["/feed", "/projects", "/school", "/communities", "/profile", "/notifications", `/c/${cid}/course`, `/c/${cid}/course?tab=assignments`, `/c/${cid}/course/a/${aid}`]) await audit(cara, path);
        } finally { await cara.context().close(); }
      });
      await step(`a professor's course pages have no WCAG 2.1 AA violations (${scheme})`, async () => {
        const ben = await as(b, "ben@forge.test", undefined, { colorScheme: scheme });
        try {
          for (const path of [`/c/${cid}/course`, `/c/${cid}/course?tab=grades`, `/c/${cid}/course?tab=attendance`, `/c/${cid}/course?tab=discussions`, `/c/${cid}/course/a/${aid}`]) await audit(ben, path);
        } finally { await ben.context().close(); }
      });
    }
    await step("the log-in page has no WCAG 2.1 AA violations", async () => {
      const ctx = await b.newContext();
      const page = await ctx.newPage();
      try { await audit(page, "/login"); } finally { await ctx.close(); }
    });
  } finally {
    psql(`delete from public.communities where id = '${cid}'`);
  }
  await b.close();
  summary();
})();
