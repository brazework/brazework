const { chromium } = require("playwright-core");
const BASE = process.env.BASE || "http://localhost:3200";
const OUT = require("path").join(__dirname, ".results");
require("fs").mkdirSync(OUT, { recursive: true });
const results = [];
async function step(name, fn, page) {
  const t = Date.now();
  try { await fn(); results.push(["PASS", name, Date.now() - t]); console.log("PASS", name); }
  catch (e) { results.push(["FAIL", name, Date.now() - t, e.message.split("\n")[0]]); console.log("FAIL", name, "→", e.message.split("\n")[0].slice(0, 1200)); if (page) await page.screenshot({ path: `${OUT}/fail-${name.replace(/\W+/g, "-").slice(0, 40)}.png` }).catch(() => {}); }
}
// E2E_NO_GPU=1 draws in software, as CI does: run it when something moves (components/light/calm.ts).
// Uses your installed Chrome (no browser download). Set E2E_BROWSER=chromium to use Playwright's.
// Every page in every spec is watched for Content-Security-Policy violations (something the policy in
// next.config.ts blocked); summary() fails the spec if there were any, so a too-strict policy can't ship.
const cspViolations = [];
function watchCsp(page) {
  page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy|Refused to (load|connect|frame|execute|apply)/i.test(m.text())) cspViolations.push(`${new URL(page.url() || "about:blank").pathname}: ${m.text().slice(0, 220)}`); });
}
async function browser() {
  const b = await chromium.launch({ ...(process.env.E2E_BROWSER === "chromium" ? {} : { channel: "chrome" }), ...(process.env.E2E_NO_GPU ? { args: ["--disable-gpu", "--enable-unsafe-swiftshader"] } : {}) });
  const newContext = b.newContext.bind(b);
  b.newContext = async (opts) => { const ctx = await newContext(opts); ctx.on("page", watchCsp); return ctx; };
  return b;
}
// Logging in happens outside any step, so a slow sign-in on a busy CI machine would end the whole spec:
// try twice, and if both fail, say what the login page showed.
async function as(b, email, viewport = { width: 1440, height: 950 }, opts = {}) {
  for (let attempt = 1; ; attempt++) {
    const ctx = await b.newContext({ viewport, ...opts });
    const page = await ctx.newPage();
    page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message));
    try {
      await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
      await page.fill('input[name="email"]', email); await page.fill('input[name="password"]', "forge-test-pass-1");
      await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 }), page.click('button[type="submit"]')]);
      await closeTour(page);
      return page;
    } catch (e) {
      const shown = await page.locator('[role="alert"]').first().textContent({ timeout: 1000 }).catch(() => "");
      await ctx.close();
      if (attempt >= 2) throw new Error(`logging in as ${email} failed twice (${e.message.split("\n")[0]}${shown ? `; the page said: ${shown}` : ""})`);
      console.log(`retrying login for ${email}: ${e.message.split("\n")[0]}`);
    }
  }
}
// The tour locks the page while it runs (FIX-236), so close it before doing anything else. The tour
// says on <html> when it has decided (data-tour-state: "pending" or "none"); wait for that rather than
// a fixed delay, then close the card if one is coming (it starts on the feed).
async function closeTour(page) {
  const state = await page.waitForFunction(() => document.documentElement.dataset.tourState, null, { timeout: 15000 }).then((h) => h.jsonValue()).catch(() => "none");
  const t = page.getByRole("button", { name: "Close tour" });
  if (state === "pending") await t.waitFor({ timeout: 5000 }).catch(() => {});
  if (await t.isVisible().catch(() => false)) {
    await t.click();
    await page.locator("[data-tour-lock]").waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
  }
}
// Navigate, then wait until React has hydrated the page (its root element carries React props),
// so typing behaves like a person who waits a beat.
async function go(page, path) {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await page.waitForFunction(() => { const el = document.querySelector("main input, main textarea, main button"); return !el || Object.keys(el).some((k) => k.startsWith("__reactProps")); }, null, { timeout: 15000 }).catch(() => {});
}
// On your own Portfolio the wall leads, and the tools for each project and result are under it, folded.
async function openEdit(page) {
  // The Portfolio folds (edit-fold.tsx): the editing one is #edit-work; the signed results fold comes first on the page now.
  const fold = (await page.locator("#edit-work").count()) ? page.locator("#edit-work") : page.locator(".sa-edit").first();
  if (!(await fold.count()) || (await fold.evaluate((d) => d.open))) return;
  await hydrated(fold.locator("> summary"));
  await fold.locator("> summary").click();
}
// Open every folded milestone log on a profile (FIX-240), for steps that check what's inside one.
async function openLogs(page) {
  await openEdit(page);
  const shut = page.locator("[data-milestone-log] > button[aria-expanded='false']");
  for (let n = await shut.count(); n > 0; n--) { await shut.first().click(); }
}
// Wait until React is attached to this element (streamed parts of a page hydrate after the rest).
async function hydrated(locator) {
  await locator.waitFor();
  await locator.evaluate((el) => new Promise((ok) => { const t = setInterval(() => { if (Object.keys(el).some((k) => k.startsWith("__reactProps"))) { clearInterval(t); ok(); } }, 50); }));
}
function summary() {
  if (cspViolations.length) {
    const seen = [...new Set(cspViolations)];
    results.push(["FAIL", "no Content-Security-Policy violations", 0, seen[0]]);
    console.log(`FAIL no Content-Security-Policy violations → ${seen.length} blocked:\n  ${seen.slice(0, 8).join("\n  ")}`);
  }
  const f = results.filter((r) => r[0] === "FAIL"); console.log(`\n${results.length - f.length}/${results.length} passed`); for (const r of f) console.log("  FAIL", r[1], "→", (r[3] || "").slice(0, 200)); }
// The small tools of a project or a result are behind its "⋯" (components/app/tool-menu.tsx): open it first.
async function openTools(row) {
  await hydrated(row.getByRole("button", { name: /^More for / }).last());
  await row.getByRole("button", { name: /^More for / }).last().click();
}

// /signup asks where you're headed first (components/auth/goal-start.tsx). Tests about what comes after skip it.
async function toSignup(page) {
  await go(page, "/signup");
  const skip = page.getByRole("button", { name: "I'm not sure yet" });
  await hydrated(skip);
  await skip.click();
  await page.getByRole("heading", { name: "Create your account" }).waitFor({ timeout: 20000 });
  await hydrated(page.locator('input[name="email"]'));
}
// Settings save by themselves: a note says so, with Undo.
async function saved(page) { await page.locator(".st-note").getByText(/saved|on|off/i).first().waitFor({ timeout: 15000 }); await page.waitForTimeout(700); }
// A 3D part turns only once it's asked for (Josh, 2026-12-31): its file button opens the viewer. Nothing to click = already open.
async function openModel(scope) {
  const b = scope.getByRole("button", { name: /\.(stl|step|stp|glb|gltf|3mf|obj)\b/i }).first();
  if (await b.count()) await b.click();
}
// One finger, one swipe up, from (x, y): down, twelve moves, up. Real touch events, so what the page does with a touch decides if it scrolls.
async function swipeUp(page, x, y, by) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, at) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at == null ? [] : [{ x, y: at }] });
  await touch("touchStart", y);
  for (let i = 1; i <= 12; i++) { await touch("touchMove", y - (by * i) / 12); await page.waitForTimeout(16); }
  await touch("touchEnd");
  await cdp.detach();
}

module.exports = { swipeUp, openModel, saved, toSignup, openTools, openEdit, BASE, step, browser, as, go, openLogs, closeTour, hydrated, summary, results };
