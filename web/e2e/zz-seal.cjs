// The seal on a signature (docs/seal.md): it checks out as signed, holds with only our public key, says what changed when a
// result changes, and is never given out for private work. Needs PROOF_SEAL_KEY on the server (serve.sh makes a throwaway one).
const { execSync } = require("child_process");
const { verify } = require("crypto");
const { BASE, step, browser, summary } = require("./lib.cjs");
const psql = (sql) => execSync("docker exec -i forge-e2e-db psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -qtA", { input: sql }).toString().trim();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const b = await browser(), page = await (await b.newContext()).newPage();
  const check = async () => {
    await page.goto(`${BASE}/v/m1`, { waitUntil: "networkidle" });
    const button = page.getByRole("button", { name: "Check this signature" });
    await button.waitFor({ timeout: 20000 }); await wait(800); await button.click();
    const said = page.locator("[data-seal=ok],[data-seal=changed]");
    await said.waitFor({ timeout: 20000 });
    return { state: await said.getAttribute("data-seal"), text: await said.innerText() };
  };
  await step("signatures are sealed, and one that hasn't changed says so, signed out", async () => {
    const no = await fetch(`${BASE}/api/cron/seals`);
    if (no.status !== 401) throw new Error("the cron ran without its secret: " + no.status);
    const r = await fetch(`${BASE}/api/cron/seals`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET || "cron_forge_e2e"}` } });
    if (r.status !== 200) throw new Error("sealing: " + r.status);
    const x = await check();
    if (x.state !== "ok") throw new Error(x.text);
  }, page);
  await step("it holds outside Brazework, with only our public key", async () => {
    const s = await (await fetch(`${BASE}/api/seals/m1`)).json(), { keys } = await (await fetch(`${BASE}/.well-known/brazework-seal-keys.json`)).json();
    if (!verify(null, Buffer.from(s.body), keys.find((k) => k.id === s.key_id).pem, Buffer.from(s.signature, "base64"))) throw new Error("it doesn't check out");
  }, page);
  await step("change what was signed, and it says exactly what changed", async () => {
    const was = psql("select title from public.milestones where id = 'm1'");
    psql("set session_replication_role = replica; update public.milestones set title = 'Static fire at 12 kN' where id = 'm1';");
    try { await wait(11000); const x = await check(); if (x.state !== "changed" || !/title|12 kN/i.test(x.text)) throw new Error(x.text); }
    finally { psql(`set session_replication_role = replica; update public.milestones set title = '${was.replace(/'/g, "''")}' where id = 'm1';`); }
  }, page);
  await step("private work gives out no seal", async () => { const r = await fetch(`${BASE}/api/seals/m3`); if (r.status !== 404) throw new Error("status " + r.status); });
  await b.close();
  summary();
})();
