// The marketing pages, signed out, on a laptop and a phone. The homepage is told as films the scroll plays: one piece of
// work goes from Build it to Prove it to Own it, then the page you send, any kind of work, Torch, and who it's for. What
// you type in the hero goes with you to sign-up. The page always scrolls: a film's stage stays in view while its track
// passes, and never holds the scroll itself (BRA-118). Every line of every film fits its screen, on short phones too; light
// first; with reduced motion nothing plays or pins and every word is there. Then /schools, /for, /ai, /pricing and /plus.
const { BASE, step, browser, hydrated, summary } = require("./lib.cjs");
// The page keeps loading (the 3D stage, the iPhone), so lib.cjs's go() (which waits for network
// idle) timed out on CI now and then (2026-11-30). Here, wait for the page's load event, then for
// React to hydrate, as go() does.
async function go(page, path) {
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForFunction(() => { const el = document.querySelector("main input, main textarea, main button"); return !el || Object.keys(el).some((k) => k.startsWith("__reactProps")); }, null, { timeout: 15000 }).catch(() => {});
}
async function filmAt(page, id, p) {
  await page.evaluate(([id, p]) => {
    const f = document.getElementById(id), r = f.getBoundingClientRect();
    scrollTo({ top: r.top + scrollY + (r.height - innerHeight) * p, behavior: "instant" });
  }, [id, p]);
  await settled(page);
}
// The films ease to where the page is: wait until every line has stopped changing, however slow the machine.
async function settled(page) {
  const look = () => page.evaluate(() => [...document.querySelectorAll("[data-in], [data-fill]")].map((n) => n.style.opacity + n.style.getPropertyValue("--p")).join() + scrollY);
  let was = "", same = 0;
  for (let i = 0; i < 60 && same < 3; i++) { await page.waitForTimeout(120); const now = await look(); same = now === was ? same + 1 : 0; was = now; }
}
// The lines of a film a reader can see and use right now.
const onNow = (page, id) => page.locator(`#${id} .film-act`).evaluateAll((acts) => acts.map((a, i) => (Number(getComputedStyle(a).opacity) > 0.9 && !a.inert ? i : -1)).filter((i) => i >= 0));

const LEARNING = /\bcourses?\b|\bgrad(e|es|ed|ing)\b|gradebook|quiz|attendance|rubric/i;

(async () => {
  const b = await browser();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 950 } });
  const page = await ctx.newPage();
  page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message));
  const BUILD = "Thrust stand calibrated to 0.4 percent";

  await step("hero: it opens on the pain and the fix, and what you type goes with you to sign-up", async () => {
    await go(page, "/");
    await page.getByRole("heading", { level: 1, name: "Interviews should be about the work." }).waitFor();
    await page.locator("#top").getByText("Brazework tells your engineers what to ask a job candidate, based on work the candidate has already done.", { exact: true }).waitFor();
    // Not a learning platform (founders, 2026-11-29, BRA-8): no courses, grades, quizzes or attendance anywhere on the page.
    if (await page.locator("main").getByText(LEARNING).count()) throw new Error("the landing page still sells a learning platform");
    await page.locator("#top").getByText("Example work, people and answers").waitFor();
    const box = page.locator("#hero-build");
    await hydrated(box);
    await box.fill(BUILD);
    await page.locator("#top").getByRole("button", { name: "Start your record" }).click();
    await page.waitForURL((u) => u.pathname === "/signup" && u.searchParams.get("build") === BUILD, { timeout: 20000 });
  }, page);

  await step("what Brazework is: three steps for people who build, and one press shows the same for companies", async () => {
    await go(page, "/");
    const what = page.locator("#what");
    await what.getByRole("heading", { name: "What is Brazework?" }).waitFor();
    for (const h of ["Save what you built", "Someone who saw it signs", "Share one link"]) await what.getByRole("heading", { name: h }).waitFor();
    if ((await what.getByRole("link", { name: "Start your record" }).getAttribute("href")) !== "/signup") throw new Error("the first step doesn't lead to sign-up");
    // The cards are the visitor's: their work and a name show up signed, and the work goes along to sign-up.
    const box = what.getByLabel("What did you build?");
    await hydrated(box);
    await box.fill(BUILD);
    await what.getByLabel("Type a name to sign it").fill("Ada Park");
    await what.getByText("Signed by Ada Park").waitFor();
    if ((await what.getByText(BUILD, { exact: true }).count()) < 2) throw new Error("the typed work doesn't show on the other cards");
    if (new URL(await what.getByRole("link", { name: "Start your record" }).getAttribute("href"), BASE).searchParams.get("build") !== BUILD) throw new Error("the typed work doesn't go along to sign-up");
    await what.getByRole("button", { name: "I’m hiring" }).click();
    await what.getByText("What happens at checkout when the price call fails?").waitFor();
    await what.getByRole("button", { name: "Mechanical", exact: true }).click();
    await what.getByText("Why move the hole instead of using thicker plate?", { exact: false }).waitFor();
    for (const h of ["Send an applicant one link", "They show their work", "Read a clear report"]) await what.getByRole("heading", { name: h }).waitFor();
    if ((await what.getByRole("link", { name: "See it for companies" }).getAttribute("href")) !== "/companies") throw new Error("companies aren't led to /companies");
  }, page);

  await step("the page runs the film, the page you send, what it is, any work, Torch, who saw it, who it's for, questions, the pilot and the end", async () => {
    await go(page, "/");
    const order = await page.locator("main section[id], main .film[id]").evaluateAll((els) => els.filter((el) => !el.parentElement.closest("section[id], .film[id]")).map((el) => el.id));
    if (order.join(",") !== "top,reply,what,kinds,with,torch,compare,for,faq,pilot,finale") throw new Error(`the page runs ${order.join(", ")}`);
  }, page);

  await step("the film: the 3D draws, the scroll plays Build it, Prove it and Own it one at a time, and what isn't on screen can't be reached", async () => {
    await page.waitForFunction(() => ["ready", "failed"].includes(document.querySelector("#top .film-canvas")?.getAttribute("data-state") ?? ""), null, { timeout: 30000 });
    if ((await page.locator("#top .film-canvas").getAttribute("data-state")) === "ready" && !(await page.locator("#top .film-canvas canvas").count())) throw new Error("ready, but no canvas");
    for (const [p, n, h] of [[0, 0, "Interviews should be about the work."], [0.245, 1, "Build it."], [0.6, 2, "Prove it."], [0.95, 3, "Own it."]]) {
      await filmAt(page, "top", p);
      const on = await onNow(page, "top");
      if (on.join() !== String(n)) throw new Error(`at ${p} the acts showing are ${on.join() || "none"}, not ${n}`);
      const says = (await page.locator("#top .film-act").nth(n).locator("h1, h2").innerText()).replace(/\s+/g, " ");
      if (says !== h) throw new Error(`at ${p} it says ${says}`);
    }
    // The bar's own links land on the right line.
    for (const [id, n] of [["build", 1], ["how", 2], ["work", 3]]) {
      await page.evaluate((id) => { document.documentElement.style.scrollBehavior = "auto"; location.hash = ""; location.hash = id; }, id);
      await page.waitForTimeout(900);
      if ((await onNow(page, "top")).join() !== String(n)) throw new Error(`#${id} lands on ${(await onNow(page, "top")).join() || "nothing"}`);
    }
    if (page.errs.length) throw new Error(page.errs[0]);
  }, page);

  await step("Prove it: the name writes itself as you scroll, and only then does it say Signed", async () => {
    const pen = () => page.locator("#top .ff-sheet").evaluate((f) => ({ p: Number(getComputedStyle(f.querySelector(".ff-pen")).getPropertyValue("--p")), lit: f.querySelector(".ff-stamp").hasAttribute("data-lit") }));
    await filmAt(page, "top", 0.48);
    const before = await pen();
    if (before.p > 0.05 || before.lit) throw new Error(`it's signed before anyone signs (${JSON.stringify(before)})`);
    await filmAt(page, "top", 0.62);
    const after = await pen();
    if (after.p < 0.99 || !after.lit) throw new Error(`it isn't signed at the end (${JSON.stringify(after)})`);
    for (const t of ["Prof. Dana Ruiz", "Robotics professor"]) await page.locator("#top .ff-sheet").getByText(t, { exact: true }).waitFor();
  }, page);

  await step("Own it: the piece has a link of its own, and nothing asks for a feature that isn't live", async () => {
    await filmAt(page, "top", 0.95);
    await page.locator("#top").getByText("brazework.com/v/8f2k4q").waitFor();
    if (await page.locator("main").getByText(/opportunit/i).count()) throw new Error("the page offers opportunities, which aren't live yet");
  }, page);

  await step("the page you send: five applications with no reply, then one signed page, and no promise of a reply", async () => {
    const sec = page.locator("#reply"), lit = (s) => sec.locator(s).evaluate((e) => e.hasAttribute("data-lit"));
    await filmAt(page, "reply", 0.42);
    if ((await onNow(page, "reply")).join() !== "0") throw new Error("the applications aren't showing");
    if ((await sec.locator(".rp-sent li").evaluateAll((els) => els.filter((e) => /No reply/.test(e.innerText) && Number(getComputedStyle(e.lastElementChild).opacity) > 0.95).length)) !== 5) throw new Error("expected five with no reply");
    await filmAt(page, "reply", 0.54);
    if (await lit(".ff-stamp")) throw new Error("it says Signed before anyone signs");
    await filmAt(page, "reply", 1);
    if ((await onNow(page, "reply")).join() !== "1" || !(await lit(".ff-stamp"))) throw new Error("it never gets signed");
    await sec.getByText("Nobody can promise you a reply.", { exact: false }).waitFor();
  }, page);

  await step("any kind of work: five real open projects, each credited, linked, and never passed off as a member's", async () => {
    const wall = page.locator("#kinds"), links = wall.locator("a[href^='https://']");
    await wall.scrollIntoViewIfNeeded();
    if ((await links.count()) !== 5) throw new Error(`expected five projects, found ${await links.count()}`);
    await wall.getByText(/They aren.t Brazework members/).waitFor();
    for (const img of await page.locator("#kinds img, #for img").all()) {
      await img.scrollIntoViewIfNeeded();
      if (!(await img.evaluate((e) => (e.complete ? e.naturalWidth > 0 : new Promise((r) => { e.onload = () => r(true); e.onerror = () => r(false); }))))) throw new Error("a photo didn't load");
    }
  }, page);

  await step("who saw it: a résumé, LinkedIn and a signature in three lines, lit in turn, and how they work together", async () => {
    const sec = page.locator("#compare");
    const lit = () => sec.locator("h2 > span").evaluateAll((els) => els.map((e) => Number(getComputedStyle(e).getPropertyValue("--p"))));
    if ((await sec.locator("h2").innerText()).replace(/\s+/g, " ").trim() !== "A résumé says it. LinkedIn repeats it. A signature backs it up.") throw new Error("the three lines changed");
    await filmAt(page, "compare", 0.2);
    const early = await lit();
    if (early[0] < 0.95 || early[2] > 0.05) throw new Error(`the lines don't light in turn (${early})`);
    await filmAt(page, "compare", 1);
    if ((await lit()).some((x) => x < 0.99)) throw new Error("the lines aren't all lit at the end");
    await sec.getByText(/Someone who saw the work signs it.*Put the link on LinkedIn or your résumé/).waitFor();
    // Beside the LMS, never against it (BRA-8).
    if (await sec.getByText(/Blackboard|Canvas/).count()) throw new Error("the comparison pits Brazework against an LMS");
  }, page);

  await step("Torch: your work goes in, it finds the proof, gets it signed and does what you ask next, only things it can do today", async () => {
    const torch = page.locator("#torch");
    for (const [p, h] of [[0.02, "Meet Torch, your career engine."], [0.38, "It finds the proof."], [0.68, "It gets it signed."], [0.85, "It keeps things moving."]]) {
      await filmAt(page, "torch", p);
      const on = await onNow(page, "torch"), says = on.length === 1 ? (await torch.locator(".film-act").nth(on[0]).locator("h2, h3").innerText()).replace(/\s+/g, " ") : on.join();
      if (says !== h) throw new Error(`at ${p} it says ${says || "nothing"}, not ${h}`);
    }
    await filmAt(page, "torch", 0.68);
    if (!(await torch.locator(".ff-stamp[data-lit]").count())) throw new Error("the written result never says Signed");
    await filmAt(page, "torch", 0.98);
    const said = new Set();
    for (const job of ["Ask someone to sign", "Write up a project", "Find a club"]) {
      await torch.getByRole("button", { name: job }).click();
      await page.waitForFunction((j) => document.querySelector("#torch .ff-ask [aria-pressed=true]")?.textContent === j, job, { timeout: 4000 });
      said.add(await torch.locator(".tf-said").innerText());
    }
    if (said.size !== 3) throw new Error("two jobs get the same answer");
    if ((await torch.getByRole("link", { name: /Use it from Claude or ChatGPT/ }).getAttribute("href")) !== "/ai") throw new Error("the Torch section doesn't link to /ai");
  }, page);

  await step("who it's for: students, professionals and clubs, each with where to start; companies get a line", async () => {
    const sec = page.locator("#for");
    for (const h of ["Students", "Professionals", "Clubs"]) await sec.getByRole("heading", { name: h, exact: true }).waitFor();
    // Professionals start from the "Next job" goal, so sign-up and the app begin where they are.
    if ((await sec.getByRole("link", { name: /Start as a professional/ }).getAttribute("href")) !== "/signup?goal=job") throw new Error("the professionals card doesn't start sign-up for work");
    await sec.getByRole("link", { name: /Bring your club/ }).click();
    await page.locator("#pilot").getByRole("heading", { name: /Bring your club or team/ }).waitFor();
    if ((await page.locator("#pilot").getByRole("button", { name: "Club", pressed: true }).count()) !== 1) throw new Error("the form doesn't start on Club");
    await go(page, "/");
    await page.locator("#for").getByRole("link", { name: "See how a work check works" }).click();
    await page.waitForURL(/\/companies$/, { timeout: 15000 });
    await page.getByRole("heading", { level: 1 }).first().waitFor();
    await go(page, "/");
  }, page);

  await step("plain answers: someone who already works finds theirs, and the answers open and close", async () => {
    const sec = page.locator("#faq");
    const q = sec.getByText("I already have a job. Is this for me?", { exact: true });
    await q.click();
    await sec.getByText(/coworker, manager or client signs it/).waitFor();
    await sec.getByText("What does Torch do?", { exact: true }).click();
    await sec.getByText(/It never signs or verifies work/).waitFor();
  }, page);

  await step("no prices on the landing page: they're on /pricing", async () => {
    if (/\$\d/.test(await page.locator("main:visible").innerText())) throw new Error("the landing page shows a price");
    const cost = page.locator("#faq").getByText("What does it cost?", { exact: true });
    await cost.click();
    await page.locator("#faq").getByRole("link", { name: "the pricing page" }).waitFor();
  }, page);

  await step("the landing stays within fourteen reading screens beside its films, and nothing holds the scroll", async () => {
    await go(page, "/");
    const { height, films } = await page.evaluate(() => ({ height: document.documentElement.scrollHeight, films: [...document.querySelectorAll(".film")].reduce((n, f) => n + f.offsetHeight - innerHeight, 0) }));
    if (height - films > 950 * 14) throw new Error(`the page is ${height - films}px without its films' distance, more than fourteen screens`);
    if (await page.locator(".bw-scroll-track[data-scroll-active]").count()) throw new Error("a scene still locks the scroll");
    // One turn of the wheel moves the page by what was asked, in the middle of a film as anywhere (BRA-118).
    for (const id of ["top", "reply", "torch", "compare", "finale"]) {
      await filmAt(page, id, 0.5);
      const before = await page.evaluate(() => scrollY);
      await page.mouse.move(700, 500); await page.mouse.wheel(0, 400); await page.waitForTimeout(500);
      const moved = (await page.evaluate(() => scrollY)) - before;
      if (Math.abs(moved - 400) > 40) throw new Error(`in #${id} a 400px scroll moved the page ${moved}px`);
    }
  }, page);

  await step("the end: the finished machine, and what you typed goes with you to sign-up", async () => {
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = "auto"; location.hash = "start"; });
    await page.waitForTimeout(900);
    const fin = page.locator("#finale"), box = page.locator("#start-build");
    await fin.getByRole("heading", { name: /Do the work\.\s*Get it signed\.\s*Send it\./ }).waitFor();
    await box.fill(BUILD);
    await fin.getByText("That’s your first piece. Next, someone who saw it signs.").waitFor();
    await fin.getByRole("button", { name: "Get it signed" }).click();
    await page.waitForURL((u) => u.pathname === "/signup" && u.searchParams.get("build") === BUILD, { timeout: 20000 });
  }, page);


  await step("for schools: the foot of the homepage leads to /schools, with each office's outcome and the tour", async () => {
    await go(page, "/");
    await page.locator("footer").getByRole("link", { name: "For schools" }).click();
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
  // An iPhone with a Dynamic Island (BRA-80): with its safe areas (59 pt at the top, 34 at the home
  // indicator) every scene's heading still starts below the bar, Torch's included, and the strip
  // behind the island takes the ink of a dark section under the bar.
  await step("phones: the build box is full size, every line of every film fits between the bar and the edge, and nothing scrolls sideways", async () => {
    await go(phone, "/");
    const box = await phone.locator("#hero-build").boundingBox();
    if (!box || box.height < 44) throw new Error(`the build box is ${box && Math.round(box.height)}px tall`);
    // A tall phone, one with its browser's bars showing, and a small one.
    for (const [width, height] of [[390, 844], [390, 664], [360, 640]]) {
      const p = await (await b.newContext({ viewport: { width, height }, screen: { width, height: 800 }, isMobile: true, hasTouch: true })).newPage();
      for (const path of ["/"]) {
        await go(p, path);
        const films = await p.evaluate(() => [...document.querySelectorAll(".film")].map((f, i) => { f.dataset.n = i; return { id: f.id, acts: [...f.querySelectorAll(".film-act")].map((a) => [Number(a.dataset.in), Math.min(1, Number(a.dataset.out))]) }; }));
        for (const [i, f] of films.entries()) for (const [k, [from, to]] of (f.acts.length ? f.acts : [[0.8, 1]]).entries()) {
          const r = await p.evaluate(async ([i, k, at, flat]) => {
            const f = document.querySelector(`.film[data-n="${i}"]`), t = f.getBoundingClientRect();
            if (getComputedStyle(f.querySelector(".film-stage")).position !== "sticky") return null; // laid out plainly: it scrolls
            scrollTo({ top: t.top + scrollY + (t.height - innerHeight) * at, behavior: "instant" });
            await new Promise((r) => setTimeout(r, 350));
            const bar = document.querySelector("header nav").getBoundingClientRect().bottom, act = flat ? f.querySelector(".film-stage") : f.querySelectorAll(".film-act")[k];
            const boxes = [...act.querySelectorAll("h1, h2, p, figure, form, button, li")].filter((e) => !e.closest(".ks-row") && getComputedStyle(e).display !== "none").map((e) => e.getBoundingClientRect()).filter((q) => q.height);
            return { above: Math.round(bar - Math.min(...boxes.map((q) => q.top))), below: Math.round(Math.max(...boxes.map((q) => q.bottom)) - innerHeight) };
          }, [i, k, k === 0 && f.acts.length > 1 ? 0 : from + (to - from) * 0.8, !f.acts.length]);
          if (r && (r.above > 0 || r.below > 0)) throw new Error(`${path} at ${width}x${height}: #${f.id} line ${k + 1} doesn't fit (${JSON.stringify(r)})`);
        }
        if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error(`${path} scrolls sideways at ${width}px`);
      }
      await p.context().close();
    }
  }, phone);

  await step("phone: every photo of the work fits the screen, and Torch answers a tap", async () => {
    await go(phone, "/");
    const out = await phone.locator("#kinds a").evaluateAll((els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; }).length);
    if (out) throw new Error(`${out} photos run off the screen`);
    await filmAt(phone, "torch", 0.95);
    await phone.locator("#torch").getByRole("button", { name: "Find a club" }).tap();
    await phone.locator("#torch").getByText(/The Robotics Society/).waitFor();
  }, phone);

  for (const [reader, name] of [[page, "desktop"], [phone, "iPhone"]]) {
    await step(`${name}: the homepage never scrolls sideways`, async () => {
      await go(reader, "/");
      for (const p of [0, 0.38, 0.9]) {
        await filmAt(reader, "torch", p);
        if (await reader.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error(`it overflows ${p} into Torch`);
      }
      await reader.locator("footer").scrollIntoViewIfNeeded();
      if (await reader.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error("the scroll story overflows horizontally");
    }, reader);
  }

  await step("short phone: Torch reads down the page, all of it there and nothing cut off", async () => {
    const compact = await (await b.newContext({ viewport: { width: 320, height: 568 }, screen: { width: 320, height: 568 }, isMobile: true, hasTouch: true })).newPage();
    try {
      await go(compact, "/");
      const cut = await compact.evaluate(() => [...document.querySelectorAll("#torch :is(h2, h3, .film-p, button, .ff-sheet)")].filter((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < 0 || Number(getComputedStyle(e.closest(".film-act")).opacity) < 0.99; }).map((e) => e.textContent.slice(0, 40)));
      if (cut.length) throw new Error(`cut off or hidden: ${cut.join(" | ")}`);
      await compact.locator("#torch").getByRole("button", { name: "Ask someone to sign" }).tap();
      await compact.locator("#torch").getByText(/wrote the ask/).waitFor();
    } finally { await compact.context().close(); }
  }, phone);

  await step("iPhone with a notch: every scene clears the bar, and the strip behind the island matches the section under it", async () => {
    const cdp = await phone.context().newCDPSession(phone);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 59, bottom: 34, left: 0, right: 0 } });
    try {
      await go(phone, "/");
      // The hero's words and box clear the bar and the home indicator.
      const heroFits = await phone.evaluate(() => {
        const h = document.querySelector("#top h1").getBoundingClientRect(), f = document.querySelector("#top form").getBoundingClientRect();
        return h.top >= document.querySelector("header").getBoundingClientRect().bottom && f.bottom <= innerHeight - 34;
      });
      if (!heroFits) throw new Error("the hero is under the navigation or home indicator on a notched iPhone");
      for (const [id, line] of [["build", "#top .film-act h2"], ["compare", "#compare h2"], ["torch", "#torch .film-act :is(h2, h3)"], ["start", "#finale h2"]]) {
        // Arriving at a section (a link, or the bar's own links) puts its heading below the bar.
        await phone.evaluate((id) => document.getElementById(id).scrollIntoView({ block: "start", behavior: "instant" }), id);
        await settled(phone);
        const r = await phone.evaluate((line) => {
          const bar = document.querySelector("header nav[aria-label=Main]").getBoundingClientRect().bottom;
          const h = [...document.querySelectorAll(line)].find((e) => Number(getComputedStyle(e.closest(".film-act") ?? e).opacity) > 0.5).getBoundingClientRect().top;
          return { bar: Math.round(bar), h: Math.round(h) };
        }, line);
        if (r.h < r.bar) throw new Error(`#${id}'s heading is under the bar on a notched iPhone (${JSON.stringify(r)})`);
      }
      // One ground all the way down, so the phone's own bar takes the page's colour and keeps it.
      const bar = () => phone.evaluate(() => [...document.querySelectorAll("meta[name=theme-color]")].map((m) => m.content).join());
      await filmAt(phone, "compare", 0.5);
      const first = await bar();
      await filmAt(phone, "finale", 0.5);
      if (!first || (await bar()) !== first) throw new Error(`the phone's bar changes colour down the page: ${first} then ${await bar()}`);
    } finally {
      await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 0, bottom: 0, left: 0, right: 0 } }).catch(() => {});
      await cdp.detach().catch(() => {});
    }
  }, phone);

  await step("light by default, even on a dark device; dark once picked, on the landing page, /pricing and /schools", async () => {
    const look = {};
    for (const [name, saved] of [["first visit", null], ["picked dark", "dark"]]) {
      const ctx = await b.newContext({ viewport: { width: 1440, height: 950 }, colorScheme: "dark" });
      if (saved) await ctx.addInitScript((t) => localStorage.setItem("forge-theme", t), saved);
      const p = await ctx.newPage();
      await go(p, "/");
      // One ground, films included, which follows the theme.
      const home = await p.evaluate(() => [".bw", "#what [data-state], #what article, #what .bw-what-switch"].map((q) => getComputedStyle(document.querySelector(q)).backgroundColor).concat(getComputedStyle(document.querySelector("#what h2")).color));
      await p.goto(BASE + "/pricing", { waitUntil: "networkidle" });
      look[name] = home.concat(await p.evaluate(() => getComputedStyle(document.body).backgroundColor));
      await p.goto(BASE + "/schools", { waitUntil: "networkidle" });
      look[name].push(await p.evaluate(() => getComputedStyle(document.body).backgroundColor));
      await ctx.close();
    }
    for (let i = 0; i < 5; i++) if (look["first visit"][i] === look["picked dark"][i]) throw new Error(`part ${i} looks the same in both themes: ${look["first visit"][i]}`);
    if (look["first visit"][0] !== "rgb(246, 240, 234)") throw new Error(`a first visit on a dark device isn't light: ${look["first visit"][0]}`);
    if (look["first visit"][4] !== "rgb(247, 247, 245)") throw new Error(`/schools doesn't start light: ${look["first visit"][4]}`);
    if (look["first visit"][3] !== "rgb(247, 247, 245)") throw new Error(`/pricing doesn't start light: ${look["first visit"][3]}`);
  }, page);

  // Next keeps a page you've left in the document, hidden: its styles must not colour the next one.
  await step("leaving the homepage: the next page looks the same as when you open it directly", async () => {
    const seen = (p) => p.evaluate(() => { const show = (e) => { const s = getComputedStyle(e); return [s.backgroundColor, s.color].join(); }; const f = [...document.querySelectorAll("footer")].find((e) => e.checkVisibility()); return [getComputedStyle(document.documentElement).backgroundColor, show(document.body), f ? show(f) : "", f?.querySelector("a") ? show(f.querySelector("a")) : ""].join(" | "); });
    for (const theme of ["light", "dark"]) for (const to of ["/companies", "/pricing", "/schools", "/signup"]) {
      const ctx = await b.newContext({ viewport: { width: 1440, height: 950 }, reducedMotion: "reduce" });
      await ctx.addInitScript((t) => localStorage.setItem("forge-theme", t), theme);
      const p = await ctx.newPage();
      try {
        await p.goto(BASE + to, { waitUntil: "networkidle" });
        const direct = await seen(p);
        await go(p, "/");
        await p.locator(`a[href^="${to}"]:visible`).first().click();
        await p.waitForURL((u) => u.pathname === to, { timeout: 15000 });
        await p.waitForFunction(() => !("front" in document.documentElement.dataset), null, { timeout: 5000 });
        await p.waitForTimeout(600);
        const after = await seen(p);
        if (after !== direct) throw new Error(`${to} in ${theme} mode changes after the homepage: ${direct} then ${after}`);
      } finally { await ctx.close(); }
    }
  }, page);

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
    await page.waitForFunction(() => document.querySelector("#plan-tab-checks")?.getAttribute("aria-selected") === "true" && Math.abs(document.getElementById("pricing-companies").closest("section").getBoundingClientRect().top) < 3, null, { timeout: 10000 });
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
  await step("the homepage and short marketing pages end at the footer in light and dark mode", async () => {
    for (const [theme, viewport] of [["light", { width: 1440, height: 950 }], ["dark", { width: 390, height: 844 }]]) {
      const ctx = await b.newContext({ viewport, reducedMotion: "reduce" });
      try {
        await ctx.addInitScript((t) => localStorage.setItem("forge-theme", t), theme);
        const p = await ctx.newPage();
        for (const route of ["/", "/book", "/request-school"]) {
          await go(p, route);
          await p.locator("footer").getByRole("link", { name: "Back to top" }).waitFor();
          const result = await p.evaluate((route) => {
            const root = document.documentElement;
            const footer = document.querySelector("footer");
            const footerEnd = footer.getBoundingClientRect().bottom + scrollY;
           
            return {
              gap: root.scrollHeight - footerEnd,
              canvas: getComputedStyle(root).backgroundColor,
              // The homepage's footer stands on the page's own ground.
              ink: getComputedStyle(route === "/" ? footer.closest(".bw") : footer).backgroundColor,
              topTargets: document.querySelectorAll("#site-top").length,
            };
          }, route);
          if (Math.abs(result.gap) > 2 || result.canvas !== result.ink || result.topTargets !== 1) {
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
    await still.waitForFunction(() => ["ready", "failed"].includes(document.querySelector("#top .film-canvas")?.getAttribute("data-state") ?? ""), null, { timeout: 30000 });
    if (await still.locator("[data-pinned], [data-scroll-active]").count()) throw new Error("a scene still pins with reduced motion");
    if (await still.evaluate(() => [...document.querySelectorAll(".pin-stage, .film-stage")].some((p) => getComputedStyle(p).position === "sticky"))) throw new Error("a scene still locks with reduced motion");
    // Every line of every film is there to read, finished, without scrolling it into being.
    const missing = await still.evaluate(() => [...document.querySelectorAll(".film-act, .film [data-in]")].filter((e) => !e.closest("[aria-hidden=true]") && Number(getComputedStyle(e).opacity) < 0.99 || e.closest("[inert]")).map((e) => e.innerText.slice(0, 40)));
    if (missing.length) throw new Error(`hidden with reduced motion: ${missing.join(" | ")}`);
    await still.locator("#top").getByText("Made our robot arm 2.3 seconds faster per part").first().waitFor();
    await still.locator("#torch").getByRole("button", { name: "Find a club" }).click();
    await still.locator("#torch").getByText(/The Robotics Society/).waitFor({ timeout: 3000 });
    await still.locator("#start-build").fill("Ran 40 compression tests on printed lattices");
    await still.locator("#finale").getByText(/That’s your first piece/).waitFor({ timeout: 3000 });
    if (reducedErrors.length) throw new Error(reducedErrors[0]);
  }, still);

  await step("reduced motion: /pricing and /plus don't lock, and every plan sits side by side with its button", async () => {
    await still.goto(BASE + "/pricing", { waitUntil: "networkidle" });
    if (await still.locator("[data-pinned], [role=tab]").count()) throw new Error("/pricing still locks with reduced motion");
    for (const label of ["Start a pilot", "Book a call", "Talk to us", "Start your record", "See Plus", "Bring your club", "Set up your company", "Tell us what you're working on", "Sponsor a chapter"]) await still.locator("main").getByRole("link", { name: label }).waitFor({ timeout: 5000 });
    await still.goto(BASE + "/plus", { waitUntil: "networkidle" });
    if (await still.evaluate(() => getComputedStyle(document.querySelector(".scene-plus .scene-pin")).position === "sticky")) throw new Error("/plus still locks with reduced motion");
  }, still);

  await b.close();
  summary();
})();

