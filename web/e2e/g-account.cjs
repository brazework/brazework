// Your data: download everything, then delete the account (and it's really gone, files included: BRA-42).
const fs = require("fs");
const { BASE, step, browser, as, go, summary } = require("./lib.cjs");
const SB = `http://localhost:${process.env.E2E_GATEWAY_PORT || 54321}`;
(async () => {
  const K = fs.readFileSync(`${__dirname}/.anon-key`, "utf8").trim();
  const SERVICE = fs.readFileSync(`${__dirname}/.service-key`, "utf8").trim();
  const email = `leaving${Date.now() % 100000}@mit.edu`;
  // A fresh member (the local stack confirms emails at once), onboarded.
  const r = await fetch(`${SB}/auth/v1/signup`, { method: "POST", headers: { apikey: K, "content-type": "application/json" },
    body: JSON.stringify({ email, password: "forge-test-pass-1", data: { firstName: "Lee", lastName: "Leaving", birthday: "2004-01-01", accountType: "student" } }) });
  const j = await r.json();
  await fetch(`${SB}/rest/v1/profiles?id=eq.${j.user.id}`, { method: "PATCH", headers: { apikey: K, authorization: `Bearer ${j.access_token}`, "content-type": "application/json" },
    body: JSON.stringify({ headline: "Mechanical engineering", field: "Engineering", interests: ["Aerospace", "Mechanical Design", "Embedded Systems"], onboarded: true }) });
  const stamp = Date.now() % 100000;
  const as_me = { apikey: K, authorization: `Bearer ${j.access_token}` };
  const rest = async (table, body) => {
    const res = await fetch(`${SB}/rest/v1/${table}`, { method: "POST", headers: { ...as_me, "content-type": "application/json", prefer: "return=representation" }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
    return (await res.json())[0];
  };
  const upload = async (bucket, rel) => {
    const res = await fetch(`${SB}/storage/v1/object/${bucket}/${rel}`, { method: "POST", headers: { ...as_me, "content-type": "application/pdf" }, body: "%PDF-1.4 leaving" });
    if (!res.ok) throw new Error(`upload ${bucket}/${rel}: ${res.status}`);
  };
  // Whether a file is still in Storage, asked with the server's key (a signed link exists only for a file that's there).
  const stored = async (bucket, rel) => (await fetch(`${SB}/storage/v1/object/sign/${bucket}/${rel}`, { method: "POST", headers: { apikey: SERVICE, authorization: `Bearer ${SERVICE}`, "content-type": "application/json" }, body: JSON.stringify({ expiresIn: 60 }) })).ok;
  const post = await rest("posts", { body: `Leaving soon ${stamp}`, kind: "update" });
  // A file on a project of theirs, and one attached to a post.
  const project = await rest("projects", { title: `Leaving rig ${stamp}`, summary: "A test stand I'm taking with me." });
  const projectFile = `${project.id}/leaving${stamp}.pdf`, postFile = `${post.id}/leaving${stamp}.pdf`;
  await upload("project-files", projectFile);
  await rest("project_files", { project_id: project.id, kind: "file", name: "rig.pdf", path: projectFile, size: 16 });
  await upload("post-files", postFile);
  await rest("post_files", { post_id: post.id, kind: "file", name: "notes.pdf", path: postFile, size: 16 });
  if (!(await stored("project-files", projectFile)) || !(await stored("post-files", postFile))) throw new Error("setup: the files didn't upload");

  const b = await browser();
  const me = await as(b, email);
  await step("Download my data has your posts", async () => {
    const res = await me.request.get(`${BASE}/api/export`);
    if (!res.ok()) throw new Error(`export ${res.status()}`);
    if (!/attachment; filename="brazework-export-/.test(res.headers()["content-disposition"] ?? "")) throw new Error("not a download");
    const data = await res.json();
    if (data.account?.email !== email) throw new Error("wrong account");
    if (!data.posts?.some((p) => p.body === `Leaving soon ${stamp}`)) throw new Error("post missing from export");
  }, me);
  await step("delete needs DELETE typed, then deletes the account", async () => {
    await go(me, "/settings#data");
    const btn = me.getByRole("button", { name: "Delete my account" });
    if (await btn.isEnabled()) throw new Error("delete should be disabled until DELETE is typed");
    await me.fill("#delete-confirm", "DELETE");
    await btn.click();
    await me.waitForURL((u) => u.pathname === "/", { timeout: 20000 });
  }, me);
  await step("the account is gone: logging in fails", async () => {
    const t = await fetch(`${SB}/auth/v1/token?grant_type=password`, { method: "POST", headers: { apikey: K, "content-type": "application/json" }, body: JSON.stringify({ email, password: "forge-test-pass-1" }) });
    if (t.ok) throw new Error("login still works");
  }, me);
  await step("their project's files and post attachments are gone from Storage", async () => {
    if (await stored("project-files", projectFile)) throw new Error(`project-files/${projectFile} is still stored`);
    if (await stored("post-files", postFile)) throw new Error(`post-files/${postFile} is still stored`);
  }, me);
  console.log("page errors:", me.errs.slice(0, 3));
  summary(); await b.close();
})();
