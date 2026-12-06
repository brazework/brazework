// The landing page (redesign 2026-12): Brazework's own line told as a journey, engineering-led for
// the first schools. Signed out, on a laptop and a phone: what you type in the hero goes with you to
// sign-up; Build it, the 3D build with its views and proof; Prove it, the person who saw it approves
// it by typing their name and it becomes their signature; Own it, every kind of work on one record;
// Torch on the iPhone; who it's for; the band for schools and /schools; why it counts; the pilot
// form; the numbered visuals follow scroll in both directions (BRA-92); the reading layout stays within fourteen
// screens outside the extra distance for animations; light first; with reduced motion, nothing plays by itself or waits on an animation.
const { BASE, step, browser, hydrated, summary } = require("./lib.cjs");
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

async function scrollStep(page, selector, index, count) {
  const scene = page.locator(selector);
  await page.waitForFunction((selector) => document.querySelector(selector)?.parentElement.hasAttribute("data-scroll-active"), selector);
  // Measured again on each try: on a slow runner the page can still move under the scroll (images and
  // fonts landing), so one measurement can put it on the wrong step. Same step, same 5 seconds in all.
  const atStep = ([selector, index]) => document.querySelector(selector)?.getAttribute("data-step") === String(index);
  const deadline = Date.now() + 5000;
  for (let reached = false; !reached;) {
    await scene.evaluate((el, point) => {
      const track = el.parentElement, css = getComputedStyle(track);
      const distance = parseFloat(css.getPropertyValue("--scene-travel"));
      const top = parseFloat(css.getPropertyValue("--scene-top"));
      scrollTo({ top: track.getBoundingClientRect().top + scrollY - top + distance * point, behavior: "instant" });
    }, (index + 0.5) / count);
    const left = deadline - Date.now();
    if (left <= 0) throw new Error(`${selector} didn't reach step ${index + 1} in 5 seconds`);
    reached = await page.waitForFunction(atStep, [selector, index], { timeout: Math.min(1000, left) }).then(() => true, () => false);
  }
  const pinned = await scene.evaluate((el) => Math.abs(el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).top)) < 2);
  if (!pinned) throw new Error(`${selector} moved off its sticky position during step ${index + 1}`);
}

// Bring the section entrance into view before clicking its original controls.
async function tap(page, id, loc) {
  await within(page, id, 0);
  const b = await loc.boundingBox();
  if (!b) throw new Error(`#${id}: nothing to click`);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
}
const LEARNING = /\bcourses?\b|\bgrad(e|es|ed|ing)\b|gradebook|quiz|attendance|rubric/i;

(async () => {
  const b = await browser();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 950 } });
  const page = await ctx.newPage();
  page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message));
  const BUILD = "Thrust stand calibrated to 0.4 percent";

  await step("hero: Build it, Prove it, Own it, and what you type goes with you to sign-up", async () => {
    await go(page, "/");
    await page.getByRole("heading", { level: 1, name: /Build it\. Prove it\.\s*Own it\./ }).waitFor();
    // Not a learning platform (founders, 2026-11-29, BRA-8): no courses, grades, quizzes or attendance anywhere on the page.
    if (await page.locator("main").getByText(LEARNING).count()) throw new Error("the landing page still sells a learning platform");
    await page.locator("#top").getByText("Example work and people").waitFor();
    const box = page.locator("#hero-build");
    await hydrated(box);
    await box.fill(BUILD);
    await page.locator("#top").getByRole("button", { name: "Start your record" }).click();
    await page.waitForURL((u) => u.pathname === "/signup" && u.searchParams.get("build") === BUILD, { timeout: 20000 });
  }, page);

  await step("the page runs Build it, Prove it, Own it, then Torch, who it's for, schools, why it counts, questions, the pilot and the end", async () => {
    await go(page, "/");
    const order = await page.locator("main > section, main > .bw-scroll-track > section").evaluateAll((els) => els.map((el) => el.id));
    if (order.join(",") !== "top,build,how,work,torch,for,schools,compare,faq,pilot,start") throw new Error(`the page runs ${order.join(", ")}`);
  }, page);

  await step("Build it: the 3D build draws, the views also respond to direct controls, and each example carries its proof and who signed it", async () => {
    const sec = page.locator("#build");
    await sec.getByRole("heading", { name: "Show what you built." }).waitFor();
    await within(page, "build", 0.1);
    await page.waitForFunction(() => ["ready", "failed"].includes(document.querySelector("#cad-stage")?.getAttribute("data-state") ?? ""), null, { timeout: 30000 });
    if ((await page.locator("#cad-stage").getAttribute("data-state")) === "ready" && !(await page.locator("#cad-stage canvas").count())) throw new Error("ready, but no canvas");
    const builds = sec.getByRole("group", { name: "Example builds" });
    if ((await builds.getByRole("button").count()) !== 7) throw new Error("expected seven example builds");
    const views = sec.getByRole("radiogroup", { name: "View", exact: true });
    // The first view is ready at the entrance to the scene.
    await within(page, "build", 0);
    await views.getByRole("radio", { name: "Render", checked: true }).waitFor({ timeout: 5000 });
    const box = await page.locator("#cad-stage").boundingBox();
    if (!box || box.y < 0 || box.y + box.height > page.viewportSize().height) throw new Error("the build isn't on screen");
    // Every build draws in every view (the engine's section plane and stress field changed in BRA-77),
    // with no page errors; each view's control moves the model once.
    for (const chip of await builds.getByRole("button").all()) {
      await tap(page, "build", chip);
      for (const radio of await views.getByRole("radio").all()) {
        await tap(page, "build", radio);
        await page.waitForFunction((r) => r.getAttribute("aria-checked") === "true", await radio.elementHandle(), { timeout: 5000 });
      }
    }
    await tap(page, "build", builds.getByRole("button").first());
    await tap(page, "build", views.getByRole("radio", { name: "Section" }));
    await sec.getByRole("slider", { name: "Move the section plane" }).fill("0.3");
    await tap(page, "build", views.getByRole("radio", { name: "Stress" }));
    await sec.getByRole("slider", { name: "Change the load" }).fill("1.4");
    if (page.errs.length) throw new Error(page.errs[0]);
    await tap(page, "build", builds.getByRole("button", { name: "Drone", exact: true }));
    await page.locator("#build-card").getByText(/Signed by A\. Novak, president, Aerial Robotics Club/).waitFor();
    // Software names its own views, and its proof is the code.
    await tap(page, "build", builds.getByRole("button", { name: "Rover autonomy", exact: true }));
    await tap(page, "build", views.getByRole("radio", { name: "Inside" }));
    await page.waitForFunction(() => document.getElementById("build")?.dataset.step === "1", null, { timeout: 5000 });
    await page.locator("#build-card").getByText("GitHub repo").waitFor();
    if (page.errs.length) throw new Error(page.errs[0]);
  }, page);

  await step("Prove it: the professor approves it by typing their name, and it becomes their signature; a visitor can sign with their own", async () => {
    const sec = page.locator("#how");
    for (const h of ["Add the work and evidence", "Ask someone who saw it", "Keep it and share it"]) await sec.getByRole("heading", { name: h }).waitFor();
    await within(page, "how", 0);
    await sec.getByRole("button", { name: "Ask someone who saw it" }).click();
    const signed = sec.getByRole("status").filter({ hasText: /Approved and signed/ });
    await signed.waitFor({ timeout: 8000 });
    await signed.getByText("Dana Ruiz", { exact: true }).first().waitFor();
    // The signature writes itself in and nudges the line under it by a pixel; clicking mid-animation
    // made Playwright retry with the page scrolled past the scene (2026-12-03). Let it finish first.
    await signed.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished))).catch(() => {});
    await sec.getByRole("button", { name: "Try your own name" }).click();
    await sec.locator("#sign-name").fill("Sam Rivera");
    await sec.getByRole("button", { name: "Approve and sign" }).click();
    await signed.getByText("Sam Rivera", { exact: true }).first().waitFor();
    await signed.getByText("ME 482 professor").waitFor();
  }, page);

  await step("Own it: every kind of work on one record, a capstone signed by its sponsor", async () => {
    const kinds = page.getByRole("tablist", { name: "Kinds of work" });
    if ((await kinds.getByRole("tab").count()) !== 6) throw new Error("expected six kinds of work");
    await kinds.getByRole("tab", { name: "Capstones" }).click();
    await page.locator("#work-card").getByText("Signed by J. Park, Sponsor engineer, Halden Motorsport").waitFor({ timeout: 5000 });
    await page.locator("#work-card").getByText("torsion-rig-test.xlsx").waitFor();
  }, page);

  await step("the proof behind your LinkedIn: a résumé, LinkedIn on its own, and LinkedIn with Brazework", async () => {
    const sec = page.locator("#compare");
    await sec.getByRole("heading", { name: /Bring proof to your LinkedIn and résumé/ }).waitFor();
    for (const h of ["A résumé", "LinkedIn on its own", "LinkedIn with Brazework"]) await sec.getByRole("heading", { name: h, exact: true }).waitFor();
    await sec.getByText("The professor, sponsor or manager who saw it").waitFor();
    // Beside the LMS, never against it (BRA-8).
    if (await sec.getByText(/Blackboard|Canvas/).count()) throw new Error("the comparison still pits Brazework against an LMS");
  }, page);

  await step("for schools: the band names each office's outcome, marks what's still being built, and leads to /schools", async () => {
    const band = page.locator("#schools");
    await band.getByRole("heading", { name: /Help students leave with proof of their work/ }).waitFor();
    for (const h of ["A public showcase", "Placement data", "Sponsors and placement sites", "Club engagement"]) await band.getByRole("button", { name: new RegExp(h) }).waitFor();
    if ((await band.getByText(/with pilot schools/).filter({ visible: true }).count()) !== 1) throw new Error("the band should mark the one outcome still being built");
    // Prices live on /pricing: the band says how a school is priced and links there.
    await band.getByText(/Priced per school, never per student or club/).waitFor();
    if ((await band.getByRole("link", { name: "See pricing" }).getAttribute("href")) !== "/pricing") throw new Error("the band doesn't link to /pricing");
    if (await band.getByText(/\$\d/).count()) throw new Error("the band still lists prices");
    await band.getByRole("link", { name: /See what schools get/ }).click();
    await page.waitForURL(/\/schools$/, { timeout: 15000 });
    await page.getByRole("heading", { level: 1, name: /Help students leave with proof of their work/ }).waitFor();
    // No prices on /schools either (founders, 2026-11-27): a school talks to us, and /pricing lists them.
    if (/\$\d/.test(await page.locator("main:visible").innerText())) throw new Error("/schools shows a price");
    await page.getByText(/Your offices see counts, never a student's private work/).waitFor();
    // Each office's tab shows its own report (until 2026-12-01 admissions showed the ABET report).
    const offices = page.getByRole("tablist", { name: "Offices" });
    for (const [office, report] of [["Admissions", "Built at Demo University"], ["Career center", "Employers looking at your students"], ["Corporate relations", "Capstone sponsors this term"], ["Student life", "Clubs this semester"]]) {
      await offices.getByRole("tab", { name: new RegExp(office) }).click();
      await page.getByRole("tabpanel").filter({ hasText: `What the ${office.toLowerCase()} sees` }).getByText(report, { exact: true }).waitFor();
    }
    // Not a learning platform (BRA-8): /schools sells none of it.
    if (/\bcourses?\b|\bgrad(e|es|ed|ing)\b|gradebook|quiz|attendance|rubric/i.test(await page.locator("main:visible").innerText())) throw new Error("/schools still sells a learning platform");
    if ((await page.locator("#top").getByRole("link", { name: "Talk to us" }).getAttribute("href")) !== "#pilot") throw new Error("Talk to us doesn't lead to the form on the page");
    await page.locator("#pilot").getByRole("heading", { name: /Start a pilot at your school/ }).waitFor();
    // The portal is a tour the scroll plays (portal.tsx PortalTour, 2026-12-01): it locks, and partway
    // through, scrolling alone has opened Team Atlas's milestone, verified it and moved to the evidence.
    const portal = page.locator("#portal");
    const stop = async (k) => {
      await portal.evaluate((el, k) => scrollTo(0, el.offsetTop + ((el.offsetHeight - innerHeight) * (k + 0.5)) / 7), k);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    };
    if (!(await portal.getAttribute("data-pinned"))) throw new Error("the portal doesn't lock on a laptop");
    await stop(2);
    await portal.getByRole("status").filter({ hasText: /Verified by Prof\. Dana Ruiz/ }).waitFor({ timeout: 5000 });
    await stop(5);
    await portal.getByRole("tab", { name: /Evidence/, selected: true }).waitFor({ timeout: 5000 });
    await portal.getByText("29", { exact: true }).waitFor();
    // Then try it by hand from the first stop: a click makes the portal yours.
    await stop(0);
    await portal.getByRole("tabpanel").getByRole("button", { name: /Team Atlas/ }).click();
    await portal.getByRole("list", { name: "Outcomes" }).getByRole("button", { name: /SO 2 Engineering design/ }).waitFor();
    await portal.getByRole("button", { name: "Verify", exact: true }).click();
    await portal.getByRole("status").filter({ hasText: /Verified by Prof\. Dana Ruiz.*sent to Northbridge Automation to sign off/ }).waitFor();
    await portal.getByRole("tab", { name: /Showcase/ }).click();
    await portal.getByText("Cut the pick-and-place cycle from 9.4 to 7.1 seconds").waitFor();
    await portal.getByRole("tab", { name: /Sponsors/ }).click();
    await portal.getByText(/Results to sign off · met 3 students/).first().waitFor();
    await portal.getByRole("tab", { name: /Evidence/ }).click();
    await portal.getByText("29", { exact: true }).waitFor();
    if ((await portal.getByRole("list", { name: "Try it" }).getByText("(done)").count()) !== 3) throw new Error("the portal's guide didn't tick all three moves");
    await go(page, "/");
  }, page);


  await step("Torch on the iPhone: pick an example, review the draft, and see it in Record", async () => {
    const torch = page.locator("#torch");
    await torch.getByRole("heading", { name: "Save it when you’re ready" }).waitFor();
    if ((await torch.getByRole("link", { name: /Use it from Claude or ChatGPT/ }).getAttribute("href")) !== "/ai") throw new Error("the Torch section doesn't link to /ai");
    // Pick the work example. The keyboard should stay in the phone as review replaces the draft.
    await torch.getByRole("group", { name: "Try it with" }).getByRole("button", { name: "Something from work" }).click();
    const review = torch.getByRole("button", { name: "Review result" });
    const ask = torch.getByRole("button", { name: "Ask to sign", exact: true });
    const answered = torch.locator("[role=status]").filter({ hasText: /R\. Okoro was asked to sign\. \(An example: nothing is sent from this page\.\)/ });
    for (let i = 0; i < 5 && !(await answered.isVisible()); i++) {
      // Picking the fourth step holds it there (use-pin.ts, BRA-83).
      await torch.getByRole("button", { name: "Save it when you’re ready" }).click();
      await page.waitForFunction(() => document.getElementById("torch")?.getAttribute("data-step") === "3", null, { timeout: 5000 }).catch(() => {});
      if (!(await review.waitFor({ state: "visible", timeout: 4000 }).then(() => true, () => false))) continue;
      await review.evaluate((el) => Promise.all(el.closest(".iphone-page").getAnimations().map((a) => a.finished))).catch(() => {});
      await review.press("Enter", { timeout: 3000 });
      const cancel = torch.getByRole("button", { name: "Cancel", exact: true });
      await page.waitForFunction(() => document.activeElement?.textContent === "Cancel");
      await cancel.press("Tab");
      await page.waitForFunction(() => document.activeElement?.textContent === "Ask to sign");
      await ask.press("Enter");
      await answered.waitFor({ timeout: 2000 }).catch(() => {});
    }
    await answered.waitFor();
    // Check the 402 × 874 pt screen proportions and the native app’s idle island.
    const phone = await torch.locator("figure.iphone").evaluate((f) => {
      const s = f.querySelector(".iphone-screen").getBoundingClientRect();
      return { ratio: s.width / s.height, island: f.querySelector(".iphone-island").dataset.phase, says: f.querySelector(".iphone-island").textContent };
    });
    if (Math.abs(phone.ratio - 402 / 874) > 0.003) throw new Error(`the iPhone's screen isn't to scale (${phone.ratio.toFixed(4)})`);
    if (phone.island !== "idle" || phone.says) throw new Error("the Torch demo shows an extra Dynamic Island activity");
    await torch.getByRole("button", { name: "See signed example", exact: true }).click({ force: true });
    await torch.getByText("Signed by R. Okoro", { exact: true }).waitFor();
    await torch.getByText(/This is an example/).waitFor();
    await torch.getByRole("button", { name: "Return to Torch" }).click({ force: true });
    await answered.waitFor();
  }, page);

  await step("who it's for: students, professionals, clubs and schools, each with where to start; companies get a line", async () => {
    const sec = page.locator("#for");
    for (const h of ["Students", "Professionals", "Clubs", "Schools"]) await sec.getByRole("heading", { name: h, exact: true }).waitFor();
    // Professionals start from the "Next job" goal, so sign-up and the app begin where they are.
    if ((await sec.getByRole("link", { name: /Start as a professional/ }).getAttribute("href")) !== "/signup?goal=job") throw new Error("the professionals card doesn't start sign-up for work");
    await sec.getByRole("link", { name: /Bring your club/ }).click();
    await page.locator("#pilot").getByRole("heading", { name: /Start a pilot at your school/ }).waitFor();
    if ((await page.locator("#pilot").getByRole("button", { name: "School or department", pressed: true }).count()) !== 1) throw new Error("the pilot form doesn't start on School");
    await go(page, "/");
    await page.locator("#for").getByRole("link", { name: /Find people by signed work/ }).click();
    await page.waitForURL(/\/pricing#pricing-companies$/, { timeout: 15000 });
    await page.getByText("$15,000").first().waitFor();
    await go(page, "/");
  }, page);

  // A dean's request is saved and thanked (BRA-52: the founders also get an email, tests/sales-alert.test.ts).
  await step("a school asks for a pilot from /schools and is thanked by name", async () => {
    await go(page, "/schools#pilot");
    const form = page.locator("#pilot");
    await form.getByLabel("School and department").fill("E2E University, Mechanical Engineering");
    await form.getByLabel("Your name").fill("Dana Ruiz");
    await form.getByLabel("School email").fill(`dana.${Date.now()}@e2e-university.edu`);
    await form.getByLabel("Your role").fill("Capstone professor");
    await form.getByRole("button", { name: "Request a pilot" }).click();
    await form.getByRole("heading", { name: "Thanks, Dana." }).waitFor({ timeout: 15000 });
    await form.getByText(/E2E University, Mechanical Engineering's interest/).waitFor();
    await go(page, "/");
  }, page);

  await step("plain answers: someone who already works finds theirs, and the answers open and close", async () => {
    const sec = page.locator("#faq");
    const q = sec.getByText("I already have a job. Is this for me?", { exact: true });
    await q.click();
    await sec.getByText(/coworker, manager or client signs it/).waitFor();
    await sec.getByText("What does Torch do?", { exact: true }).click();
    await sec.getByText(/a person signs your work/).waitFor();
  }, page);

  await step("no prices on the landing page: they're on /pricing, and schools talk to us", async () => {
    if (/\$\d/.test(await page.locator("main:visible").innerText())) throw new Error("the landing page shows a price");
    const cost = page.locator("#faq").getByText("What does it cost?", { exact: true });
    await cost.click();
    await page.locator("#faq").getByRole("link", { name: "the pricing page" }).waitFor();
  }, page);


  await step("the landing stays within fourteen reading screens and a chosen step holds without scrolling", async () => {
    await go(page, "/");
    await page.waitForFunction(() => document.querySelectorAll(".bw-scroll-track[data-scroll-active]").length === 8);
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    const travel = await page.locator(".bw-scroll-track[data-scroll-active]").evaluateAll((tracks) => tracks.reduce((sum, track) => sum + parseFloat(getComputedStyle(track).getPropertyValue("--scene-travel")), 0));
    if (height - travel > 950 * 14) throw new Error(`the reading layout is ${height - travel}px tall, more than fourteen screens`);
    await scrollStep(page, "#how", 0, 3);
    await page.locator("#how").getByRole("button", { name: "Step 3 of 3" }).click();
    await page.waitForFunction(() => document.getElementById("how")?.getAttribute("data-step") === "2");
    await page.waitForTimeout(5500);
    if ((await page.locator("#how").getAttribute("data-step")) !== "2") throw new Error("a picked step didn't hold");
  }, page);

  await step("a page for each: students, professionals and clubs, each told as a scroll story, linked from who it's for", async () => {
    // The landing hero keeps loading as its examples cycle, so "network idle" may never come within
    // the timeout; wait for the page to load and its heading instead (CI went red on 2026-11-30).
    const open = async (p) => { await page.goto(BASE + p, { waitUntil: "load" }); };
    await open("/");
    for (const [who, path, h1, cta] of [["students", "/for/students", /Keep proof of what you built in school/, "/signup"], ["professionals", "/for/professionals", /Keep a record of what you shipped/, "/signup?goal=job"], ["clubs", "/for/clubs", /Give club members credit for what they build/, "/#pilot"]]) {
      if ((await page.locator("#for").getByRole("link", { name: `How it works for ${who}` }).getAttribute("href")) !== path) throw new Error(`the ${who} card doesn't link to ${path}`);
      await open(path);
      await page.getByRole("heading", { level: 1, name: h1 }).waitFor();
      if ((await page.locator("#top").getByRole("link").first().getAttribute("href")) !== cta) throw new Error(`${path}: the first button doesn't lead to ${cta}`);
      const steps = page.locator("li[data-k]");
      const n = await steps.count();
      if (n < 4) throw new Error(`${path}: ${n} steps in the story`);
      // The last step's button shows its screen (sticky-story.tsx).
      await steps.nth(n - 1).getByRole("button").click();
      await page.waitForFunction(() => document.querySelectorAll("figure > div:not([inert])").length === 1, null, { timeout: 5000 });
      if (/\$\d/.test(await page.locator("main:visible").innerText())) throw new Error(`${path} shows a price`);
      await open("/");
      await page.locator("#for").waitFor();
    }
  }, page);

  await step("phone: /for/clubs shows its iPhone under the nav, a dot picks a step, and nothing scrolls sideways", async () => {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
    await go(p, "/for/clubs");
    // The story plays by itself on screen and a dot picks a step (sticky-story.tsx; no lock since BRA-83).
    const story = p.locator("#story .pin");
    await story.waitFor();
    await p.locator("figure").scrollIntoViewIfNeeded();
    await p.getByRole("button", { name: /^Step 3:/ }).click();
    await p.waitForFunction(() => document.querySelector("#story .pin")?.getAttribute("data-step") === "2", null, { timeout: 5000 });
    await p.locator("figure").evaluate((f) => f.scrollIntoView({ block: "center" }));
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const fig = await p.locator("figure").boundingBox();
    if (!fig || fig.y < 60 || fig.y + fig.height > 844) throw new Error(`the iPhone isn't held on screen under the nav (top at ${fig && Math.round(fig.y)}px)`);
    await p.locator("figure > div:not([inert])").getByText("Asked to verify").waitFor({ timeout: 5000 });
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error("/for/clubs scrolls sideways on a phone");
    await p.context().close();
  }, page);

  await step("the AI guide: a signed-out visitor follows the footer to /ai and finds the setup, what to ask, the rules and all 20 fields", async () => {
    await go(page, "/");
    await page.locator("footer").getByRole("link", { name: "Connect your AI" }).click();
    await page.waitForURL(/\/ai$/, { timeout: 15000 });
    await page.getByRole("heading", { level: 1, name: /Let your AI draft the result/ }).waitFor();
    for (const h of ["Connect your assistant", "What to ask", "What stays in your control", "Examples by field"]) await page.getByRole("heading", { name: h, exact: true }).waitFor();
    await page.getByText(/\/api\/mcp$/).first().waitFor();
    // Ask your AI to set it up: one tap opens Claude or ChatGPT with the prompt, and the prompt can be read first.
    const ask = page.getByRole("region", { name: "Ask your AI to set it up" }).first();
    for (const [name, host] of [["Ask Claude", "https://claude.ai/new?q="], ["Ask ChatGPT", "https://chatgpt.com/?q="]]) {
      const href = (await ask.getByRole("link", { name }).getAttribute("href")) ?? "";
      if (!href.startsWith(host) || !decodeURIComponent(href).includes("/api/mcp") || /forge_|Bearer/.test(href)) throw new Error(`${name} link: ${href.slice(0, 120)}`);
    }
    await ask.getByText("Read the prompt").click();
    await ask.getByText(/add it only after I say yes/).waitFor();
    await ask.getByRole("button", { name: "Copy the prompt" }).click();
    await ask.getByRole("status").waitFor({ timeout: 5000 });
    await page.getByText("/start", { exact: true }).waitFor();
    const fields = await page.getByRole("navigation", { name: "Fields" }).getByRole("link").count();
    if (fields !== 20) throw new Error(`${fields} field links, expected 20`);
    await page.getByRole("navigation", { name: "Fields" }).getByRole("link", { name: "Medicine" }).click();
    await page.getByRole("heading", { name: "Medicine", exact: true }).waitFor();
    if (!(await page.locator("#medicine").isVisible())) throw new Error("the Medicine section isn't shown");
  }, page);

  await step("the page raised no errors", async () => { if (page.errs.length) throw new Error(page.errs[0]); }, page);


  // A phone: the box is full size, every scene's card starts under the nav and holds all of its
  // content, and nothing scrolls sideways.
  const phone = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  await step("phone: the build box is a full-size field, each scene fits its card under the nav, and nothing scrolls sideways", async () => {
    await go(phone, "/");
    const box = await phone.locator("#hero-build").boundingBox();
    if (!box || box.height < 44) throw new Error(`the build box is ${box && Math.round(box.height)}px tall`);
    for (const id of ["build", "how", "work", "schools"]) {
      await within(phone, id, 0.5);
      const r = await phone.evaluate((id) => {
        const st = document.querySelector(`#${id} .pin-stage`), t = st.getBoundingClientRect().top;
        let lo = 1e9, hi = 0;
        for (const k of st.querySelectorAll("h2, figure, [role=tablist], ol, p, button")) {
          const b = k.getBoundingClientRect();
          if (!b.height || k.closest("[aria-hidden=true], [inert]") || getComputedStyle(k).display === "none") continue;
          lo = Math.min(lo, b.top - t); hi = Math.max(hi, b.bottom - t);
        }
        return { lo: Math.round(lo), hi: Math.round(hi), h: st.offsetHeight };
      }, id);
      if (r.lo < 60 || r.hi > r.h) throw new Error(`#${id} doesn't fit on a phone (${JSON.stringify(r)})`);
    }
    if (await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error("the landing page scrolls sideways on a phone");
  }, phone);

  await step("phone: sections scroll in order, all examples fit, and Torch has native review controls", async () => {
    await go(phone, "/");
    const deck = phone.getByRole("tablist", { name: "Signed work" });
    if ((await deck.getByRole("tab").count()) !== 6) throw new Error("the signed work examples are missing");
    const fits = await deck.evaluate((tabs) => tabs.scrollWidth <= tabs.clientWidth);
    if (!fits) throw new Error("signed work examples need a sideways swipe");
    const torch = phone.locator("#torch");
    await scrollStep(phone, "#torch", 0, 4);
    await torch.getByRole("button", { name: "Step 4 of 4" }).tap();
    if (await torch.getAttribute("data-playing")) throw new Error("Torch autoplays on mobile");
    await torch.getByRole("button", { name: "Review result" }).tap();
    await torch.getByText("Add a milestone", { exact: true }).waitFor();
    await torch.getByText("Who saw it", { exact: true }).waitFor();
    await torch.getByRole("button", { name: "Ask to sign", exact: true }).tap();
    await torch.getByRole("status").filter({ hasText: "Prof. Iyer was asked to sign" }).waitFor();
    await torch.getByRole("button", { name: "See signed example" }).tap();
    await torch.getByText("Signed by Prof. Iyer", { exact: true }).waitFor();
  }, phone);

  await step("phone: Schools walks through all four offices before the pilot links", async () => {
    await go(phone, "/");
    const band = phone.locator("#schools");
    const journey = band.getByRole("list", { name: "What each school office gets" });
    const titles = await journey.getByRole("heading").allTextContents();
    if (titles.join("|") !== "A public showcase|Placement data|Sponsors and placement sites|Club engagement") throw new Error(`Schools stops are out of order: ${titles.join(", ")}`);
    await journey.getByRole("button", { name: "A public showcase" }).waitFor();
    const active = band.getByRole("group", { name: "Scene steps" }).locator("[aria-current=step]");
    const ink = await active.evaluate((button) => getComputedStyle(button).color);
    if (ink !== "rgb(15, 16, 18)") throw new Error(`the selected step loses its dark text on the white pill (${ink})`);
    for (const title of titles) await journey.getByRole("heading", { name: title, exact: true }).scrollIntoViewIfNeeded();
    await band.getByRole("link", { name: "Start a pilot" }).scrollIntoViewIfNeeded();
    if (await band.getAttribute("data-playing")) throw new Error("Schools should not autoplay on a phone");
  }, phone);

  for (const [reader, name] of [[page, "desktop"], [phone, "iPhone"]]) {
    await step(`${name}: each visual holds as scrolling advances and reverses its steps`, async () => {
      await go(reader, "/");
      for (const [selector, count] of [[".bw-showcase", 6], ["#build", 3], ["#how", 3], ["#work", 6], ["#torch", 4], ["#schools", 4], ["#compare", 3], ["#start", 3]]) {
        for (const index of [0, 1, count - 1, 0]) await scrollStep(reader, selector, index, count);
      }
      await reader.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await reader.locator("footer").scrollIntoViewIfNeeded();
      if (await reader.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error("the scroll story overflows horizontally");
    }, reader);
  }

  await step("the signed work deck stays in one frame below the bar and releases after all six examples", async () => {
    const compact = await (await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true })).newPage();
    try {
      for (const reader of [page, compact]) {
        await go(reader, "/");
        await reader.evaluate(() => document.fonts.ready);
        let position;
        for (const index of [0, 1, 2, 3, 4, 5, 4, 2, 0]) {
          await scrollStep(reader, ".bw-showcase", index, 6);
          const frame = await reader.evaluate(() => {
            const card = document.querySelector('.bw-deck-card[data-pos="0"]').getBoundingClientRect();
            const buttons = document.querySelector(".bw-showcase .bw-scene-count").getBoundingClientRect();
            const nav = document.querySelector("header").getBoundingClientRect();
            return { x: card.left, y: card.top, width: card.width, height: card.height,
              fits: card.top >= nav.bottom && card.left >= 0 && card.right <= innerWidth && card.bottom <= buttons.top && buttons.bottom <= innerHeight && buttons.right <= innerWidth };
          });
          if (!frame.fits) throw new Error(`hero card or controls are clipped in step ${index + 1}: ${JSON.stringify(frame)}`);
          if (position && ["x", "y", "width", "height"].some((key) => Math.abs(position[key] - frame[key]) > 1)) throw new Error(`hero card moved during step ${index + 1}`);
          position = frame;
        }
        await reader.evaluate(() => document.getElementById("build").scrollIntoView({ block: "start", behavior: "instant" }));
        const released = await reader.locator(".bw-showcase").evaluate((el) => el.getBoundingClientRect().top < parseFloat(getComputedStyle(el).top) - 10);
        if (!released) throw new Error("hero deck did not release into Build");
      }
    } finally { await compact.context().close(); }
  }, page);

  await step("short phone: the pinned Torch preview fits between the nav and the step controls", async () => {
    const compact = await (await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true })).newPage();
    try {
      await go(compact, "/");
      await scrollStep(compact, "#torch", 3, 4);
      const bounds = await compact.evaluate(() => {
        const preview = document.querySelector("#torch .bw-torch-phone").getBoundingClientRect();
        const nav = document.querySelector("header nav").getBoundingClientRect();
        const controls = document.querySelector("#torch .bw-scene-count").getBoundingClientRect();
        return { previewTop: preview.top, previewBottom: preview.bottom, navBottom: nav.bottom, controlsTop: controls.top, controlsBottom: controls.bottom, viewport: innerHeight };
      });
      if (bounds.previewTop < bounds.navBottom || bounds.previewBottom > bounds.controlsTop || bounds.controlsBottom > bounds.viewport) {
        throw new Error(`the pinned phone is clipped (${JSON.stringify(bounds)})`);
      }
      await compact.getByRole("button", { name: "Review result", exact: true }).tap();
      await compact.getByText("Add a milestone", { exact: true }).waitFor();
    } finally { await compact.context().close(); }
  }, phone);

  // An iPhone with a Dynamic Island (BRA-80): with its safe areas (59 pt at the top, 34 at the home
  // indicator) every scene's heading still starts below the bar, Torch's included, and the strip
  // behind the island takes the ink of a dark section under the bar.
  await step("iPhone with a notch: every scene clears the bar, and the strip behind the island matches the section under it", async () => {
    const cdp = await phone.context().newCDPSession(phone);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 59, bottom: 34, left: 0, right: 0 } });
    try {
      await go(phone, "/");
      await scrollStep(phone, ".bw-showcase", 5, 6);
      const heroFits = await phone.evaluate(() => {
        const card = document.querySelector('.bw-deck-card[data-pos="0"]').getBoundingClientRect();
        const nav = document.querySelector("header").getBoundingClientRect();
        const controls = document.querySelector(".bw-showcase .bw-scene-count").getBoundingClientRect();
        return card.top >= nav.bottom && controls.bottom <= innerHeight - 34;
      });
      if (!heroFits) throw new Error("the hero deck is under the navigation or home indicator on a notched iPhone");
      for (const id of ["build", "how", "work", "torch", "schools"]) {
        // Schools is a vertical journey on mobile; check its heading as the scene enters.
        await within(phone, id, 0);
        await phone.waitForTimeout(300);
        const r = await phone.evaluate((id) => {
          const bar = document.querySelector("header nav[aria-label=Main]").getBoundingClientRect().bottom;
          const h = document.querySelector(`#${id} h2`).getBoundingClientRect().top;
          return { bar: Math.round(bar), h: Math.round(h) };
        }, id);
        if (r.h < r.bar) throw new Error(`#${id}'s heading is under the bar on a notched iPhone (${JSON.stringify(r)})`);
      }
      await within(phone, "schools", 0.3);
      await phone.waitForFunction(() => document.documentElement.dataset.chrome === "ink", null, { timeout: 5000 });
      await within(phone, "build", 0.3);
      await phone.waitForFunction(() => !document.documentElement.dataset.chrome, null, { timeout: 5000 });
    } finally {
      await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 0, bottom: 0, left: 0, right: 0 } }).catch(() => {});
      await cdp.detach().catch(() => {});
    }
  }, phone);

  // /pricing as a journey (2026-12-02, pricing-tour.tsx): each audience locks and the scroll walks its
  // plans, the row of plans keeping every price in view; a plan taller than a phone rolls up to its button.
  await step("/pricing: each audience locks and scrolling walks its plans; tapping a plan goes to it", async () => {
    await go(page, "/pricing");
    await page.waitForFunction(() => document.querySelectorAll(".tier-run[data-pinned]").length === 3, null, { timeout: 20000 });
    const at = (id, k, within) => page.evaluate(([id, k, within]) => new Promise((done) => {
      const s = document.getElementById(id).closest("section");
      scrollTo(0, s.offsetTop + ((s.offsetHeight - innerHeight) * (k + within)) / s.querySelectorAll("[role=tab]").length);
      setTimeout(() => {
        const pin = s.querySelector(".tour-pin"), now = s.querySelector(".tier-card[data-state=now]");
        done({ pin: Math.round(pin.getBoundingClientRect().top), now: now.id, tab: s.querySelector("[role=tab][aria-selected=true]").id, opacity: getComputedStyle(now).opacity });
      }, 900);
    }), [id, k, within]);
    const campus = await at("pricing-schools", 2, 0.5);
    if (Math.abs(campus.pin) > 2 || campus.now !== "plan-campus" || campus.tab !== "plan-tab-campus" || campus.opacity !== "1") throw new Error(`schools doesn't lock on its third plan (${JSON.stringify(campus)})`);
    await page.locator("#plan-campus").getByRole("link", { name: "Talk to us" }).waitFor();
    await page.getByRole("tab", { name: /Department/ }).click();
    await page.locator("#plan-school").getByRole("link", { name: "Book a call" }).waitFor({ timeout: 5000 });
    // A link to an audience lands on its first plan, though the page grew when the scenes locked.
    await go(page, "/pricing#pricing-companies");
    await page.waitForFunction(() => document.querySelector("#plan-tab-starter")?.getAttribute("aria-selected") === "true" && Math.abs(document.getElementById("pricing-companies").closest("section").getBoundingClientRect().top) < 3, null, { timeout: 10000 });
  }, page);

  await step("phone: /pricing locks too, and the tall Department plan rolls up to its button", async () => {
    await go(phone, "/pricing");
    await phone.waitForFunction(() => document.querySelectorAll(".tier-run[data-pinned]").length === 3, null, { timeout: 20000 });
    const r = await phone.evaluate(() => new Promise((done) => {
      const s = document.getElementById("pricing-schools").closest("section");
      scrollTo(0, s.offsetTop + ((s.offsetHeight - innerHeight) * 1.92) / 3);
      setTimeout(() => {
        const stage = s.querySelector(".tier-stage").getBoundingClientRect(), cta = s.querySelector("#plan-school a:not(.hidden)").getBoundingClientRect();
        done({ now: s.querySelector(".tier-card[data-state=now]").id, ctaShown: cta.top >= stage.top && cta.bottom <= stage.bottom + 2, wide: document.documentElement.scrollWidth > innerWidth });
      }, 900);
    }));
    if (r.now !== "plan-school" || !r.ctaShown) throw new Error(`the Department plan doesn't roll to its button on a phone (${JSON.stringify(r)})`);
    if (r.wide) throw new Error("/pricing scrolls sideways on a phone");
  }, phone);

  // /plus as a journey (2026-12-02): the button first, then What Plus shows you locks and plays each
  // example, its Plus side lighting up, the second sliding over the first.
  for (const [p, size] of [[page, "laptop"], [phone, "phone"]]) await step(`/plus on a ${size}: the button up top, then the examples lock and play to the end`, async () => {
    await go(p, "/plus");
    await p.getByRole("link", { name: /Log in to join the waitlist|Log in to get Plus/ }).waitFor();
    const r = await p.evaluate(() => new Promise((done) => {
      const s = document.querySelector(".scene-plus");
      scrollTo(0, s.getBoundingClientRect().top + scrollY + s.offsetHeight - innerHeight - 2);
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
        const pin = s.querySelector(".scene-pin"), a = pin.getBoundingClientRect(), cards = [...s.querySelectorAll(".plus-card")];
        const last = cards[cards.length - 1].getBoundingClientRect(), lit = [...s.querySelectorAll(".plus-lit")].map((el) => Number(getComputedStyle(el).opacity));
        done({ pin: getComputedStyle(pin).position, top: Math.round(a.top), lastOnScreen: last.top >= a.top && last.bottom <= a.bottom, firstBack: Number(getComputedStyle(cards[0]).opacity) < 0.6, lit, wide: document.documentElement.scrollWidth > innerWidth });
      }, 300)));
    }));
    if (r.pin !== "sticky" || Math.abs(r.top) > 2) throw new Error(`What Plus shows you doesn't lock (${JSON.stringify(r)})`);
    if (!r.lastOnScreen || !r.firstBack || r.lit.some((o) => o < 0.99)) throw new Error(`the examples haven't played to the end (${JSON.stringify(r)})`);
    if (r.wide) throw new Error("/plus scrolls sideways");
  }, p);


  // Every screen starts light (Josh, 2026-11-27), even on a device set to dark; picking dark with the
  // theme toggle is saved and wins. The landing page and /schools follow that choice.
  await step("light by default, even on a dark device; dark once picked, on the landing page and /schools", async () => {
    const look = {};
    for (const [name, saved] of [["first visit", null], ["picked dark", "dark"]]) {
      const ctx = await b.newContext({ viewport: { width: 1440, height: 950 }, colorScheme: "dark" });
      if (saved) await ctx.addInitScript((t) => localStorage.setItem("forge-theme", t), saved);
      const p = await ctx.newPage();
      await go(p, "/");
      // The headline sits in the forge band, which is dark in both themes (BRA-96); the deck of signed
      // work under it follows the theme.
      const home = await p.evaluate(() => ["top", "work"].map((id) => getComputedStyle(document.getElementById(id)).backgroundColor).concat(getComputedStyle(document.querySelector(".bw-deck-card")).color));
      await p.goto(BASE + "/schools", { waitUntil: "networkidle" });
      look[name] = home.concat(await p.evaluate(() => getComputedStyle(document.body).backgroundColor));
      await ctx.close();
    }
    for (let i = 0; i < 4; i++) if (look["first visit"][i] === look["picked dark"][i]) throw new Error(`part ${i} looks the same in both themes: ${look["first visit"][i]}`);
    if (look["first visit"][0] !== "rgb(247, 247, 245)") throw new Error(`a first visit on a dark device isn't light: ${look["first visit"][0]}`);
    if (look["first visit"][3] !== "rgb(247, 247, 245)") throw new Error(`/schools doesn't start light: ${look["first visit"][3]}`);
  }, page);

  await step("the homepage and short marketing pages end at the footer in light and dark mode", async () => {
    for (const [theme, viewport] of [["light", { width: 1440, height: 950 }], ["dark", { width: 390, height: 844 }]]) {
      const ctx = await b.newContext({ viewport, reducedMotion: "reduce" });
      try {
        await ctx.addInitScript((t) => localStorage.setItem("forge-theme", t), theme);
        const p = await ctx.newPage();
        for (const route of ["/", "/book", "/request-school"]) {
          await go(p, route);
          await p.locator("footer").getByRole("link", { name: "Back to top" }).waitFor();
          const result = await p.evaluate(() => {
            const root = document.documentElement;
            const footer = document.querySelector("footer");
            const footerEnd = footer.getBoundingClientRect().bottom + scrollY;
            const finaleTrack = document.querySelector("#start.bw-finale")?.parentElement;
            return {
              gap: root.scrollHeight - footerEnd,
              canvas: getComputedStyle(root).backgroundColor,
              ink: getComputedStyle(footer).backgroundColor,
              finaleTrack: finaleTrack ? getComputedStyle(finaleTrack).backgroundColor : null,
              topTargets: document.querySelectorAll("#site-top").length,
            };
          });
          if (Math.abs(result.gap) > 2 || result.canvas !== result.ink || result.topTargets !== 1 || (route === "/" && result.finaleTrack !== result.ink)) {
            throw new Error(`${route} in ${theme} mode has an unfinished footer: ${JSON.stringify(result)}`);
          }
        }
      } finally {
        await ctx.close();
      }
    }
  }, page);

  // Reduced motion: nothing pins, plays or waits.
  const still = await (await b.newContext({ viewport: { width: 1440, height: 950 }, reducedMotion: "reduce" })).newPage();
  const reducedErrors = [];
  still.on("pageerror", (error) => reducedErrors.push(error.message));
  await step("reduced motion: no scene pins, and choosing a step shows its end state at once", async () => {
    await go(still, "/");
    if (await still.locator("[data-pinned], [data-scroll-active]").count()) throw new Error("a scene still pins with reduced motion");
    await still.getByRole("tablist", { name: "Signed work" }).getByRole("tab", { name: "Internship", exact: true }).click();
    await still.locator('.bw-deck-card[data-pos="0"]').getByText(/cut wing-panel inspection/).waitFor({ timeout: 3000 });
    if (await still.evaluate(() => [...document.querySelectorAll(".pin-stage")].some((p) => getComputedStyle(p).position === "sticky"))) throw new Error("a scene still locks with reduced motion");
    await still.locator("#how").getByRole("button", { name: /Ask someone who saw it/ }).click();
    await still.locator("#how").getByRole("status").filter({ hasText: /Approved and signed/ }).waitFor({ timeout: 3000 });
    await still.getByRole("tablist", { name: "Kinds of work" }).getByRole("tab", { name: "Internships" }).click();
    await still.locator("#work-card").getByText(/Signed by R\. Okoro, Staff engineer/).waitFor({ timeout: 3000 });
    const finale = still.locator("#start");
    await finale.getByRole("button", { name: "Step 2 of 3" }).click();
    await finale.getByText("Ran 40 compression tests on printed lattices", { exact: true }).waitFor({ timeout: 3000 });
    if (reducedErrors.length) throw new Error(reducedErrors[0]);
  }, still);

  await step("reduced motion: /pricing and /plus don't lock, and every plan sits side by side with its button", async () => {
    await still.goto(BASE + "/pricing", { waitUntil: "networkidle" });
    if (await still.locator("[data-pinned], [role=tab]").count()) throw new Error("/pricing still locks with reduced motion");
    for (const label of ["Start a pilot", "Book a call", "Talk to us", "Start your record", "See Plus", "Bring your club", "Start with one seat", "Book a pilot", "Sponsor a chapter"]) await still.locator("main").getByRole("link", { name: label }).waitFor({ timeout: 5000 });
    await still.goto(BASE + "/plus", { waitUntil: "networkidle" });
    if (await still.evaluate(() => getComputedStyle(document.querySelector(".scene-plus .scene-pin")).position === "sticky")) throw new Error("/plus still locks with reduced motion");
  }, still);

  await b.close();
  summary();
})();

