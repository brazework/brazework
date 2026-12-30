// Shared by the two landing journeys (s-landing.cjs, sa-landing-phones.cjs): opening a page that keeps
// loading, moving a scroll film, and what a reader can see and use right now.
const { BASE } = require("./lib.cjs");
// The page keeps loading (the 3D stage, the iPhone), so lib.cjs's go() (which waits for network
// idle) timed out on CI now and then (2026-11-30). Here, wait for the page's load event, then for
// React to hydrate, as go() does.
async function go(page, path) {
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForFunction(() => { const el = document.querySelector("main input, main textarea, main button"); return !el || Object.keys(el).some((k) => k.startsWith("__reactProps")); }, null, { timeout: 15000 }).catch(() => {});
}
// Use the track's original position. A sticky scene's current position moves with the viewport.
async function within(page, id, p) {
  await page.evaluate(([id, p]) => {
    const scene = document.getElementById(id);
    const track = scene.parentElement.closest(".bw-scroll-track");
    const top = (track ?? scene).getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + Math.max(0, scene.offsetHeight - innerHeight) * p, behavior: "instant" });
  }, [id, p]);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

// Put a film (components/film) at a share of the way through, and let what the scroll plays settle.
async function filmAt(page, id, p) {
  await page.evaluate(([id, p]) => {
    const f = document.getElementById(id), r = f.getBoundingClientRect();
    scrollTo({ top: r.top + scrollY + (r.height - innerHeight) * p, behavior: "instant" });
  }, [id, p]);
  await page.waitForTimeout(700);
  await settled(page);
}
// GitHub's machines draw the 3D in software, a few frames a second, so a fixed wait can end mid-move.
// Settled means: five frames in a row in which nothing the scroll plays has changed.
const settled = (page) => page.evaluate(() => new Promise((ok, no) => {
  const end = performance.now() + 20000;
  const look = () => [...document.querySelectorAll(".film :is([data-in],[data-fill],[data-on])")].map((n) => `${n.style.opacity}${n.style.transform}${n.style.getPropertyValue("--p")}${n.hasAttribute("data-lit")}`).join();
  let was = look(), same = 0;
  const frame = () => {
    const is = look(); same = is === was ? same + 1 : 0; was = is;
    if (same >= 5) ok(); else if (performance.now() > end) no(new Error("the film never settles")); else requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}));
// The lines of a film a reader can see and use right now.
const onNow = (page, id) => page.locator(`#${id} .film-act`).evaluateAll((acts) => acts.map((a, i) => (Number(getComputedStyle(a).opacity) > 0.9 && !a.inert ? i : -1)).filter((i) => i >= 0));

// Bring the section entrance into view before clicking its original controls.
async function tap(page, id, loc) {
  await within(page, id, 0);
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  if (!b) throw new Error(`#${id}: nothing to click`);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
const LEARNING = /\bcourses?\b|\bgrad(e|es|ed|ing)\b|gradebook|quiz|attendance|rubric/i;

module.exports = { go, within, filmAt, settled, onNow, tap, LEARNING };
