// The landing page (schools first and the landing journey since 2026-11-26): short, with the product
// window as the hero. Signed out, on a laptop and a phone: typing a build makes it the milestone and
// carries it into sign-up; three acts follow it, one per line of the headline (Build it: the student
// logs it; Prove it: the professor verifies it and the school counts it; Own it: it goes to LinkedIn and
// a recruiter finds it); a club
// build is verified by its officer; every build draws in 3D in Render, Section and Stress; on a laptop
// the views play as you scroll; what the others can't show; the band for schools and /schools; who
// it's for and where each starts; the pilot form; the page stays short; with reduced motion, nothing
// pins or waits on an animation.
const { BASE, step, browser, hydrated, summary } = require("./lib.cjs");
// The landing hero keeps loading as its examples cycle, so lib.cjs's go() (which waits for network
// idle) timed out on CI now and then (2026-11-30, on several steps). Here, wait for the page's load
// event, then for React to hydrate, as go() does.
async function go(page, path) {
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForFunction(() => { const el = document.querySelector("main input, main textarea, main button"); return !el || Object.keys(el).some((k) => k.startsWith("__reactProps")); }, null, { timeout: 15000 }).catch(() => {});
}

(async () => {
  const b = await browser();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 950 } });
  const page = await ctx.newPage();
  page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message));
  const BUILD = "Thrust stand calibrated to 0.4 percent";
  const tabs = () => page.getByRole("tablist", { name: "Follow one project" });
  const selected = async () => (await tabs().getByRole("tab", { selected: true }).innerText()).split("\n")[0].trim();
  const view = (id) => page.locator(`#hero-view-${id}`);

  await step("hero: what you type is the milestone in the product window, and it goes with you to sign-up", async () => {
    await go(page, "/");
    await hydrated(page.locator("#hero-build"));
    // The example builds take turns on a timer until the visitor picks one or types; pick the arm.
    await page.getByRole("group", { name: "Example builds" }).getByRole("button", { name: "Robot arm", exact: true }).click();
    await page.locator("#hero-build").fill(BUILD);
    await page.locator("#hero-card").getByText(BUILD).waitFor();
    // The robot arm leads: a class milestone, logged under its class.
    await page.locator("#hero-card").getByText(/ME 482 Robotics · Fall 2026 · Benchtop cobot arm/).waitFor();
    await page.locator("#top").getByText("New: Brazework for schools").waitFor();
    // Not a learning platform (founders, 2026-11-29, BRA-8): no courses, grades, quizzes or attendance anywhere on the page.
    if (await page.locator("main").getByText(/\bcourses?\b|\bgrad(e|es|ed|ing)\b|gradebook|quiz|attendance|rubric/i).count()) throw new Error("the landing page still sells a learning platform");
    const href = await page.locator("#top").getByRole("link", { name: /Get it verified/ }).getAttribute("href");
    if (new URL(href, BASE).searchParams.get("build") !== BUILD) throw new Error(`the button doesn't carry the build: ${href}`);
    if ((await tabs().getByRole("tab").count()) !== 3) throw new Error("expected three acts");
    if ((await selected()) !== "Build it") throw new Error(`the hero opens on ${await selected()}`);
  }, page);

  await step("hero: the professor verifies it and the school counts it, then it goes everywhere and a recruiter finds it", async () => {
    await page.locator("#hero-card").getByRole("button", { name: "Ask Prof. Dana Ruiz to verify" }).click();
    await view("verify").getByText(BUILD).waitFor();
    for (const who of ["Maya Chen", "Noah Feld", "Tara Singh"]) await view("verify").getByRole("list", { name: "Teammates" }).getByText(who).waitFor();
    const button = view("verify").getByRole("button", { name: "Verify as Prof. Dana Ruiz" });
    if (await button.isVisible()) await button.click().catch(() => {}); // it may finish by itself first
    await view("verify").getByRole("status").getByText(/Verified by Prof\. Dana Ruiz, ME 482, Fall 2026/).waitFor({ timeout: 8000 });
    await view("verify").getByText("Counted by the School of Engineering").waitFor();
    await view("verify").getByText("ABET outcome 1 · Solving complex problems").waitFor();
    await view("verify").getByText("129 verified").waitFor({ timeout: 8000 });

    await tabs().getByRole("tab", { name: /Own it/ }).click();
    await view("everywhere").getByRole("button", { name: "Add to LinkedIn" }).click();
    await view("everywhere").getByText("Added to LinkedIn").waitFor();
    await view("everywhere").getByText(/brazework\.com\/v\//).waitFor();
    for (const place of ["LinkedIn", "Résumé", "Any application"]) await view("everywhere").getByRole("list", { name: "Where it goes" }).getByText(place, { exact: true }).waitFor();
    await view("everywhere").getByText(BUILD).waitFor();
    await view("everywhere").getByText("Viewed by Pratt & Whitney").waitFor({ timeout: 8000 });
    await view("everywhere").getByText(/robotics, motion planning, verified/).waitFor();
    // The caption says what is example data.
    await page.locator("#top").getByText(/Example projects and people/).waitFor();
  }, page);

  await step("hero: the example builds take turns on a timer, and picking one stops it", async () => {
    await go(page, "/");
    await hydrated(page.locator("#hero-build"));
    const builds = page.getByRole("group", { name: "Example builds" });
    const shown = () => builds.getByRole("button", { pressed: true }).innerText();
    // Whichever build is showing when we look (a slow machine may already be past the first), the
    // next one takes over within one turn.
    const first = await shown();
    await page.waitForFunction((was) => document.querySelector('[aria-label="Example builds"] [aria-pressed="true"]')?.textContent !== was, first, { timeout: 9000 });
    await builds.getByRole("button", { name: "Drone", exact: true }).click();
    await page.waitForTimeout(6500);
    if ((await shown()) !== "Drone") throw new Error(`after picking Drone the hero moved on to ${await shown()}`);
  }, page);

  await step("hero: every build draws in 3D in its three views (software ones name theirs), and a club build is verified by its officer", async () => {
    await go(page, "/");
    await page.waitForFunction(() => ["ready", "failed"].includes(document.querySelector("#cad-stage")?.getAttribute("data-state") ?? ""), null, { timeout: 30000 });
    const drew = (await page.locator("#cad-stage").getAttribute("data-state")) === "ready";
    if (drew && !(await page.locator("#cad-stage canvas").count())) throw new Error("ready, but no canvas");
    const builds = page.getByRole("group", { name: "Example builds" });
    const chips = ["Robot arm", "Formula SAE", "Rover autonomy", "Neural network", "Drone", "Truss bridge", "Circuit board", "Backend cluster", "Rocket avionics"];
    const names = { "Rover autonomy": ["Render", "Inside", "Cost map"], "Neural network": ["Render", "Layers", "Activations"], "Backend cluster": ["Render", "Inside", "Load"] };
    if ((await builds.getByRole("button").count()) !== chips.length) throw new Error("expected nine example builds");
    for (const chip of chips) {
      await builds.getByRole("button", { name: chip, exact: true }).click();
      if ((await builds.getByRole("button", { name: chip, exact: true }).getAttribute("aria-pressed")) !== "true") throw new Error(`${chip} isn't marked as the build`);
      const modes = names[chip] ?? ["Render", "Section", "Stress"];
      for (const k of [1, 2, 0]) {
        await page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { name: modes[k], exact: true }).click();
        const on = await page.getByRole("radiogroup", { name: "View" }).getByRole("radio", { checked: true }).allInnerTexts();
        if (on.length !== 1 || !on[0].includes(modes[k])) throw new Error(`${chip}: after ${modes[k]}, the views marked are ${on.join(", ")}`);
      }
      if (drew) await page.locator("#cad-stage .cad-callout").first().waitFor({ state: "attached" });
      if (page.errs.length) throw new Error(`${chip}: ${page.errs[0]}`);
    }
    await builds.getByRole("button", { name: "Drone", exact: true }).click();
    await page.locator("#hero-card").getByText(/Aerial Robotics Club · 5-inch inspection quad/).waitFor();
    await tabs().getByRole("tab", { name: /Prove it/ }).click();
    await view("verify").getByRole("status").getByText(/Verified by A\. Novak, president, Aerial Robotics Club/).waitFor({ timeout: 8000 });
    // A software build's proof is its code, linked from GitHub.
    await tabs().getByRole("tab", { name: /Build it/ }).click();
    await builds.getByRole("button", { name: "Neural network", exact: true }).click();
    await page.locator("#hero-card").getByText("GitHub repo").waitFor();
  }, page);

  await step("hero: on a laptop it pins and plays the views as you scroll, and clicking a view scrolls to it", async () => {
    await go(page, "/");
    await hydrated(page.locator("#hero-build"));
    const run = await page.evaluate(() => { const el = document.getElementById("top"); return { top: el.offsetTop, length: el.offsetHeight - innerHeight }; });
    if (run.length < 400) throw new Error(`the hero has no scroll run (${run.length}px)`);
    for (const [p, name] of [[0.5, "Prove it"], [0.99, "Own it"], [0.05, "Build it"]]) {
      await page.evaluate((y) => window.scrollTo(0, y), Math.round(run.top + run.length * p));
      await page.waitForFunction((n) => document.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.includes(n), name, { timeout: 5000 });
      const box = await tabs().boundingBox();
      if (!box || box.y < 0 || box.y > 950) throw new Error(`at ${p} of the run the window isn't on screen (${box && box.y})`);
    }
    await tabs().getByRole("tab", { name: /Prove it/ }).click();
    await page.waitForFunction((r) => Math.abs(scrollY - (r.top + (r.length * 1.5) / 3)) < 40, run, { timeout: 5000 });
    if ((await selected()) !== "Prove it") throw new Error(`after scrolling to Prove it, ${await selected()} is selected`);
  }, page);

  await step("the proof behind your LinkedIn: a résumé, LinkedIn on its own, and LinkedIn with Brazework, straight after the hero", async () => {
    await go(page, "/");
    const order = await page.locator("main > section").evaluateAll((els) => els.map((el) => el.id));
    if (order.join(",") !== "top,how,torch,for,schools,compare,faq,pilot,start") throw new Error(`the page runs ${order.join(", ")}`);
    const sec = page.locator("#compare");
    await sec.getByRole("heading", { name: /The proof behind your LinkedIn/ }).waitFor();
    for (const h of ["A résumé", "LinkedIn on its own", "LinkedIn with Brazework"]) await sec.getByRole("heading", { name: h, exact: true }).waitFor();
    await sec.getByText("The professor, club or sponsor who saw it").waitFor();
    await sec.getByText("Sponsors sign off results by email and meet the team").waitFor();
    // Beside the LMS, never against it (BRA-8).
    if (await sec.getByText(/Blackboard|Canvas/).count()) throw new Error("the comparison still pits Brazework against an LMS");
  }, page);

  await step("for schools: the band names each office's outcome, marks what's still being built, and leads to /schools", async () => {
    const band = page.locator("#schools");
    await band.getByRole("heading", { name: /verified by the people who saw it/ }).waitFor();
    for (const h of ["A public showcase", "Placement data", "Capstone sponsors", "Club engagement"]) await band.getByRole("heading", { name: h, exact: true }).waitFor();
    if ((await band.getByText("With pilot schools").count()) !== 1) throw new Error("the band should mark the one outcome still being built");
    // Prices live on /pricing: the band says how a school is priced and links there.
    await band.getByText(/Priced per school, never per student or club/).waitFor();
    if ((await band.getByRole("link", { name: "See pricing" }).getAttribute("href")) !== "/pricing") throw new Error("the band doesn't link to /pricing");
    if (await band.getByText(/\$\d/).count()) throw new Error("the band still lists prices");
    await band.getByRole("link", { name: /See what schools get/ }).click();
    await page.waitForURL(/\/schools$/, { timeout: 15000 });
    await page.getByRole("heading", { level: 1, name: /Your students' best work, verified and seen/ }).waitFor();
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
    await portal.getByRole("button", { name: /Team Atlas/ }).click();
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

  await step("how it works: three steps that are the same for everyone, then Torch: pick an example, scroll it from one sentence to a yes", async () => {
    const sec = page.locator("#how");
    for (const h of ["Log what you built", "Someone who saw it signs it", "It's yours for good"]) await sec.getByRole("heading", { name: h, exact: true }).waitFor();
    for (const who of ["Your professor", "Your club", "Your coworker", "A client"]) await sec.getByText(who, { exact: true }).waitFor();
    const torch = page.locator("#torch");
    await torch.getByRole("heading", { name: "Nothing is saved until you say yes" }).waitFor();
    if ((await torch.getByRole("link", { name: /Use it from Claude or ChatGPT/ }).getAttribute("href")) !== "/ai") throw new Error("the Torch section doesn't link to /ai");
    // Pick the work example, scroll to the last step, and say yes: the screen answers, and sends nothing.
    await torch.getByRole("group", { name: "Try it with" }).getByRole("button", { name: "Something from work" }).click();
    // The last step's screen shows only while that step sits in the middle of the screen, so a plain
    // click() can't answer it reliably. When its first try misses on a slow runner (the screen still
    // sliding in), Playwright retries with the button scrolled to the bottom of the screen. That moves
    // the story back a step and hides the button, and the click waits out its 30 s (CI, five times
    // between 2026-11-28 and 12-01, always parked on step 3). So: center the last step, let its screen
    // settle, click the button where it is without Playwright's retry scrolling (force), and go again
    // if no answer shows. The answer showing proves the real mouse click landed on the button.
    const yes = torch.getByRole("button", { name: "Yes, save it" });
    const answered = torch.locator("[role=status]").filter({ hasText: /R\. Okoro was asked to sign\. \(An example: nothing is sent from this page\.\)/ });
    for (let i = 0; i < 5 && !(await answered.isVisible()); i++) {
      await torch.locator("li[data-k='3']").evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
      if (!(await yes.waitFor({ state: "visible", timeout: 4000 }).then(() => true, () => false))) continue;
      await yes.evaluate((el) => Promise.all(el.closest(".iphone-page").getAnimations().map((a) => a.finished))).catch(() => {});
      await yes.click({ force: true, timeout: 3000 }).catch(() => {});
      await answered.waitFor({ timeout: 2000 }).catch(() => {});
    }
    await answered.waitFor();
    // A real iPhone 17 Pro (iphone.tsx): a 402 × 874 pt screen, and the Dynamic Island opens to say it was saved.
    const phone = await torch.locator("figure.iphone").evaluate((f) => {
      const s = f.querySelector(".iphone-screen").getBoundingClientRect();
      return { ratio: s.width / s.height, island: f.querySelector(".iphone-island").dataset.phase, says: f.querySelector(".iphone-island").textContent };
    });
    if (Math.abs(phone.ratio - 402 / 874) > 0.003) throw new Error(`the iPhone's screen isn't to scale (${phone.ratio.toFixed(4)})`);
    if (phone.island !== "alert" || !/Saved to your record/.test(phone.says)) throw new Error(`the Dynamic Island didn't open on save (${phone.island})`);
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
    await sec.getByText(/coworker, tech lead or client signs it/).waitFor();
    await sec.getByText("What does Torch do?", { exact: true }).click();
    await sec.getByText(/It never signs anything/).waitFor();
  }, page);

  await step("no prices on the landing page: they're on /pricing, and schools talk to us", async () => {
    if (/\$\d/.test(await page.locator("main:visible").innerText())) throw new Error("the landing page shows a price");
    const cost = page.locator("#faq").getByText("What does it cost?", { exact: true });
    await cost.click();
    await page.locator("#faq").getByRole("link", { name: "the pricing page" }).waitFor();
  }, page);

  // Sections pin and play as you scroll on a laptop (the hero, how it works and the comparison;
  // premium pass 2026-11-27), Torch's story scrolls past its screen, and since 2026-12-01 who it's for,
  // the band for schools and the finale are scroll-locked scenes (globals.css .scene), so the page runs
  // longer than it reads: the cap is twenty screens.
  await step("the page stays within twenty laptop screens, with sections that play as you scroll", async () => {
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    if (h > 950 * 20) throw new Error(`the page is ${h}px tall, more than twenty screens`);
    // Each scene locks, and by its end everything on it has arrived: the last card dealt, the last
    // outcome lit, the last line welded.
    for (const [id, last] of [["for", ".for-card:last-child"], ["schools", ".school-tile:last-child"], ["start", ".finale-line:last-child"]]) {
      const end = await page.evaluate(([id, last]) => new Promise((done) => {
        const s = document.getElementById(id);
        scrollTo(0, s.offsetTop + s.offsetHeight - innerHeight - 2);
        setTimeout(() => { const pin = s.querySelector(".scene-pin"), el = s.querySelector(last); done({ pin: getComputedStyle(pin).position, top: Math.round(pin.getBoundingClientRect().top), opacity: getComputedStyle(el).opacity, color: getComputedStyle(el).color }); }, 400);
      }), [id, last]);
      if (end.pin !== "sticky" || Math.abs(end.top) > 2) throw new Error(`#${id} doesn't lock in place (${JSON.stringify(end)})`);
      if (end.opacity !== "1" || end.color === "rgba(0, 0, 0, 0)") throw new Error(`#${id} hasn't finished playing at its end (${JSON.stringify(end)})`);
    }
    for (const sel of ["#top[data-pinned]", "#how [data-pinned]", "#compare[data-pinned]"]) if (!(await page.locator(sel).count())) throw new Error(`${sel.split(" ")[0].replace("[data-pinned]", "")} doesn't pin on a laptop`);
    await page.locator("#how").getByRole("button", { name: /It's yours for good/ }).click();
    await page.waitForFunction(() => document.querySelector("#how [data-step]")?.getAttribute("data-step") === "2", null, { timeout: 5000 });
  }, page);

  await step("a page for each: students, professionals and clubs, each told as a scroll story, linked from who it's for", async () => {
    // The landing hero keeps loading as its examples cycle, so "network idle" may never come within
    // the timeout; wait for the page to load and its heading instead (CI went red on 2026-11-30).
    const open = async (p) => { await page.goto(BASE + p, { waitUntil: "load" }); };
    await open("/");
    for (const [who, path, h1, cta] of [["students", "/for/students", /Your work, signed by the people who saw it/, "/signup"], ["professionals", "/for/professionals", /What you ship, signed by the people you ship it with/, "/signup?goal=job"], ["clubs", "/for/clubs", /Run your club\. Stand behind what it builds/, "/#pilot"]]) {
      if ((await page.locator("#for").getByRole("link", { name: `How it works for ${who}` }).getAttribute("href")) !== path) throw new Error(`the ${who} card doesn't link to ${path}`);
      await open(path);
      await page.getByRole("heading", { level: 1, name: h1 }).waitFor();
      if ((await page.locator("#top").getByRole("link").first().getAttribute("href")) !== cta) throw new Error(`${path}: the first button doesn't lead to ${cta}`);
      const steps = page.locator("li[data-k]");
      const n = await steps.count();
      if (n < 4) throw new Error(`${path}: ${n} steps in the story`);
      await steps.nth(n - 1).evaluate((el) => el.scrollIntoView({ block: "center" }));
      await page.waitForFunction(() => document.querySelectorAll("figure > div:not([inert])").length === 1, null, { timeout: 5000 });
      if (/\$\d/.test(await page.locator("main:visible").innerText())) throw new Error(`${path} shows a price`);
      await open("/");
      await page.locator("#for").waitFor();
    }
  }, page);

  await step("phone: /for/clubs keeps its screen under the nav while the steps scroll, with nothing sideways", async () => {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
    await go(p, "/for/clubs");
    // On a phone the step being read is the one whose words sit just under the iPhone (sticky-story.tsx).
    await p.locator("li[data-k='2']").evaluate((el) => {
      const st = document.querySelector(".story-stage");
      for (let i = 0; i < 3; i++) scrollTo(0, scrollY + el.getBoundingClientRect().top - (parseFloat(getComputedStyle(st).top) + st.offsetHeight) + 40);
    });
    // The iPhone rises into place on a scroll-driven animation (globals.css .iphone-arrive), which the
    // browser samples on its next frame: measure after two, or a jump can read where it came from.
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const fig = await p.locator("figure").boundingBox();
    if (!fig || fig.y < 60 || fig.y > 120) throw new Error(`the screen isn't held under the nav (top at ${fig && Math.round(fig.y)}px)`);
    await p.locator("figure > div:not([inert])").getByText("Asked to verify").waitFor({ timeout: 5000 });
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error("/for/clubs scrolls sideways on a phone");
    await p.context().close();
  }, page);

  await step("the AI guide: a signed-out visitor follows the footer to /ai and finds the setup, what to ask, the rules and all 20 fields", async () => {
    await go(page, "/");
    await page.locator("footer").getByRole("link", { name: "Connect your AI" }).click();
    await page.waitForURL(/\/ai$/, { timeout: 15000 });
    await page.getByRole("heading", { level: 1, name: /Your AI fills in your record/ }).waitFor();
    for (const h of ["Set it up in two minutes", "What to ask", "What it never does", "Your field"]) await page.getByRole("heading", { name: h, exact: true }).waitFor();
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

  // A phone: the build box is full size, the window keeps its height through every view, nothing scrolls sideways.
  const phone = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  await step("phone: the build box is a full-size field, the hero holds its height through all three acts, and nothing scrolls sideways", async () => {
    await go(phone, "/");
    const box = await phone.locator("#hero-build").boundingBox();
    if (!box || box.height < 44) throw new Error(`the build box is ${box && Math.round(box.height)}px tall`);
    const hero = phone.locator("#top");
    const before = Math.round((await hero.boundingBox()).height);
    await phone.getByRole("group", { name: "Example builds" }).getByRole("button", { name: "Drone" }).click();
    for (const name of ["Prove it", "Own it"]) {
      await phone.getByRole("tablist", { name: "Follow one project" }).getByRole("tab", { name: new RegExp(name) }).click();
      if (name === "Prove it") await phone.locator("#hero-view-verify").getByRole("status").getByText(/Verified by A\. Novak, president, Aerial Robotics Club/).waitFor({ timeout: 8000 });
      const after = Math.round((await hero.boundingBox()).height);
      if (Math.abs(after - before) > 2) throw new Error(`the hero changed height on ${name}: ${before} to ${after}px`);
      if (await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error(`phone has horizontal overflow on ${name}`);
    }
  }, phone);

  await step("phone: the window rides a rail under the nav, and scrolling plays Build it, Prove it and Own it", async () => {
    await go(phone, "/");
    await hydrated(phone.locator("#hero-build"));
    const rail = await phone.evaluate(() => {
      const r = document.querySelector(".hero-rail"), st = r?.firstElementChild;
      if (!r || !st || !r.hasAttribute("data-rail")) return null;
      return { top: r.getBoundingClientRect().top + scrollY, t0: parseFloat(getComputedStyle(st).top), length: r.offsetHeight - st.offsetHeight };
    });
    if (!rail || rail.length < 300) throw new Error(`the hero has no rail on a phone (${JSON.stringify(rail)})`);
    for (const [p, name] of [[0.5, "Prove it"], [0.95, "Own it"], [0.05, "Build it"]]) {
      await phone.evaluate((y) => window.scrollTo(0, y), Math.round(rail.top - rail.t0 + rail.length * p));
      await phone.waitForFunction((n) => document.querySelector('#top [role="tab"][aria-selected="true"]')?.textContent?.includes(n), name, { timeout: 5000 });
      const top = await phone.evaluate(() => Math.round(document.querySelector(".hero-rail-stick").getBoundingClientRect().top));
      if (Math.abs(top - rail.t0) > 2) throw new Error(`at ${p} of the rail the window isn't under the nav (${top}px)`);
    }
    if (await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error("phone has horizontal overflow on the rail");
  }, phone);

  // On a phone, How it works and the comparison lock as decks (2026-12-01; globals.css "Phone scenes"):
  // by the end of each, the last card has slid up over the others and the first has settled back.
  await step("phone: How it works and the comparison lock as decks, each card sliding over the last", async () => {
    await go(phone, "/");
    for (const id of ["how", "compare"]) {
      const r = await phone.evaluate((id) => new Promise((done) => {
        const s = document.getElementById(id);
        scrollTo(0, s.offsetTop + s.offsetHeight - innerHeight - 2);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const pin = s.querySelector(".scene-pin"), cards = [...s.querySelectorAll(".deck-card")];
          const a = pin.getBoundingClientRect(), f = cards[0].getBoundingClientRect(), l = cards[cards.length - 1].getBoundingClientRect();
          done({ pin: getComputedStyle(pin).position, top: Math.round(a.top), lastOnScreen: l.top >= a.top && l.bottom <= a.bottom, stacked: Math.abs(l.top - f.top) < 40, firstOpacity: Number(getComputedStyle(cards[0]).opacity) });
        }));
      }), id);
      if (r.pin !== "sticky" || Math.abs(r.top) > 2) throw new Error(`#${id} doesn't lock on a phone (${JSON.stringify(r)})`);
      if (!r.lastOnScreen || !r.stacked || r.firstOpacity > 0.6) throw new Error(`#${id}'s deck hasn't played to its end (${JSON.stringify(r)})`);
    }
    if (await phone.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error("phone has horizontal overflow on the decks");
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
  // theme toggle is saved and wins. The hero, the band for schools and /schools follow that choice.
  await step("light by default, even on a dark device; dark once picked, on the landing page and /schools", async () => {
    const look = {};
    for (const [name, saved] of [["first visit", null], ["picked dark", "dark"]]) {
      const ctx = await b.newContext({ viewport: { width: 1440, height: 950 }, colorScheme: "dark" });
      if (saved) await ctx.addInitScript((t) => localStorage.setItem("forge-theme", t), saved);
      const p = await ctx.newPage();
      await p.goto(BASE + "/", { waitUntil: "networkidle" });
      const home = await p.evaluate(() => ["top", "schools"].map((id) => getComputedStyle(document.getElementById(id)).backgroundColor).concat(getComputedStyle(document.querySelector("#hero-h")).color));
      await p.goto(BASE + "/schools", { waitUntil: "networkidle" });
      look[name] = home.concat(await p.evaluate(() => getComputedStyle(document.body).backgroundColor));
      await ctx.close();
    }
    for (let i = 0; i < 4; i++) if (look["first visit"][i] === look["picked dark"][i]) throw new Error(`part ${i} looks the same in both themes: ${look["first visit"][i]}`);
    if (look["first visit"][0] !== "rgb(247, 247, 245)") throw new Error(`a first visit on a dark device isn't light: ${look["first visit"][0]}`);
    if (look["first visit"][3] !== "rgb(247, 247, 245)") throw new Error(`/schools doesn't start light: ${look["first visit"][3]}`);
  }, page);

  // Reduced motion: nothing pins, plays or waits.
  const still = await (await b.newContext({ viewport: { width: 1440, height: 950 }, reducedMotion: "reduce" })).newPage();
  const reducedErrors = [];
  still.on("pageerror", (error) => reducedErrors.push(error.message));
  await step("reduced motion: the hero doesn't pin, and each view shows its end state as soon as it opens", async () => {
    await still.goto(BASE + "/", { waitUntil: "networkidle" });
    await hydrated(still.locator("#hero-build"));
    if (await still.locator("[data-pinned]").count()) throw new Error("a section still pins with reduced motion");
    if (await still.evaluate(() => [...document.querySelectorAll(".scene-pin")].some((p) => getComputedStyle(p).position === "sticky"))) throw new Error("a scene still locks with reduced motion");
    const run = await still.evaluate(() => { const el = document.getElementById("top"); return el.offsetHeight - el.firstElementChild.offsetHeight; });
    if (Math.abs(run) > 2) throw new Error(`the hero still has a scroll run (${run}px)`);
    const t = still.getByRole("tablist", { name: "Follow one project" });
    await t.getByRole("tab", { name: /Prove it/ }).click();
    await still.locator("#hero-view-verify").getByRole("status").getByText(/Verified by Prof\. Dana Ruiz/).waitFor({ timeout: 3000 });
    await t.getByRole("tab", { name: /Own it/ }).click();
    await still.locator("#hero-view-everywhere").getByText("Viewed by Pratt & Whitney").waitFor({ timeout: 3000 });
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
