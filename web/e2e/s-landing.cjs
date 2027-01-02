// The marketing pages, signed out, on a laptop and a phone. The homepage opens on the pain and one piece of work that
// grows: what the visitor types becomes the work, a signature lands on it, a company asks, both say yes. Then who
// saw it, a story for builders and one for companies, Torch, any kind of work and who it's for. What you type
// in the hero goes with you to sign-up. The page always scrolls: a film's stage stays in view while its track passes, and
// never holds the scroll itself (BRA-118). Every line of every film fits its screen, on short phones too; light first;
// with reduced motion nothing plays or pins and every word is there. Then the pilot form, /ai, /pricing and /plus; the old /schools and /for pages lead home.
const { swipeUp, BASE, step, browser, hydrated, summary } = require("./lib.cjs");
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

  await step("hero: it opens on building and what it earns, with one thing to do; what you type at the end goes with you to sign-up", async () => {
    await go(page, "/");
    await page.getByRole("heading", { level: 1, name: "Build real work. Get it verified. Get the opportunities it earns." }).waitFor();
    await page.locator("#top").getByText(/Torch, our AI agent, finds where it can take you: an engineering role, a prize or a grant/).waitFor();
    // Not a learning platform (founders, 2026-11-29, BRA-8): no courses, grades, quizzes or attendance anywhere on the page.
    if (await page.locator("main").getByText(LEARNING).count()) throw new Error("the landing page still sells a learning platform");
    const does = await page.locator("#top .hv-say").locator("a, button, input").allInnerTexts(); if (does.join() !== "Start your record") throw new Error(`the hero offers ${does}`);
    if ((await page.locator("#top").getByRole("link", { name: "Start your record" }).getAttribute("href")) !== "/signup") throw new Error("the hero's button doesn't lead to sign-up");
    const box = page.locator("#start-build");
    await hydrated(box);
    await box.fill(BUILD);
    await page.locator("#finale").getByRole("button", { name: "Start your record" }).click();
    await page.waitForURL((u) => u.pathname === "/signup" && u.searchParams.get("build") === BUILD, { timeout: 20000 });
  }, page);

  await step("the opening: on one screen, a real build that's credited, linked and never passed off as a member's, and then the next", async () => {
    await go(page, "/");
    const top = page.locator("#top");
    if (!/^https:\/\/github\.com\/Nate711\//.test((await top.getByRole("link", { name: "Stanford Student Robotics, MIT", exact: true }).getAttribute("href")) ?? "")) throw new Error("the photo isn't credited to who took it");
    await top.getByText(/Not a Brazework member/).waitFor();
    if ((await top.getByRole("link", { name: "licence", exact: true }).getAttribute("href")) !== "/open/licenses/doggo.txt") throw new Error("the licence isn't linked");
    const tall = await page.evaluate(() => document.getElementById("top").offsetHeight - innerHeight); if (tall > 0) throw new Error(`the opening is ${tall}px taller than the screen`);
    const first = await top.locator(".hv-title").innerText();
    // With no graphics card (CI) the page holds still on the first photo, finished (components/light/calm.ts).
    if (await page.evaluate(() => "calm" in document.documentElement.dataset)) {
      await page.waitForTimeout(3000);
      if ((await top.locator(".hv-title").innerText()) !== first || !(await top.locator("img").first().isVisible())) throw new Error("holding still, the photo isn't there");
      return;
    }
    await page.waitForFunction((t) => document.querySelector(".hv-title")?.textContent !== t && document.querySelector(".hv-title").innerText !== t, first, { timeout: 25000 });
  }, page);

  await step("the page runs the opening, what work opens up, hiring in short, who saw it, builders, Torch, any work, companies, who it's for, questions, the pilot and the end", async () => {
    await go(page, "/");
    const order = await page.locator("main section[id], main .film[id]").evaluateAll((els) => els.filter((el) => !el.parentElement.closest("section[id], .film[id]")).map((el) => el.id));
    if (order.join(",") !== "top,openings,companies,compare,builders,torch,kinds,hiring,for,faq,pilot,finale") throw new Error(`the page runs ${order.join(", ")}`);
    // The bar's own links land on sections that exist.
    for (const id of ["record", "builders", "torch"]) if (!(await page.locator(`#${id}`).count())) throw new Error(`the bar links to #${id}, which isn't on the page`);
    if (page.errs.length) throw new Error(page.errs[0]);
  }, page);

  await step("what work opens up: three builders, each with what they built, who verified it, what came of it and why; examples, with no real company and no job board", async () => {
    await go(page, "/");
    const sec = page.locator("#openings"), seen = new Set();
    await hydrated(sec.getByRole("button", { name: "AI engineer", exact: true }));
    for (const who of ["Platform engineer", "Hardware engineer", "AI engineer"]) {
      await sec.getByRole("button", { name: who, exact: true }).click();
      await sec.getByText(/^Verified by /).waitFor(); await sec.getByText("Torch, on why it fits").waitFor();
      seen.add((await sec.locator("h3").allInnerTexts()).join());
    }
    if (seen.size !== 3) throw new Error("the builders tell the same story");
    await sec.getByText(/Example people, work and outcomes/).waitFor();
    const named = await page.locator("main").innerText().then((t) => /SpaceX|Cloudflare|Relativity|XPRIZE|Anduril|Stripe|Datadog/.exec(t)?.[0]); if (named) throw new Error(`the homepage names ${named}`);
  }, page);

  await step("both doors: builders from no reply to a yes, companies from a need to a hire, and no promise of a reply", async () => {
    const say = (id) => page.locator(`#${id} .st-ch h3`).allTextContents();
    if ((await say("builders")).join("|") !== "You applied. Nobody answered.|Send the work instead.|You say yes. Then you talk.") throw new Error(`builders read ${await say("builders")}`);
    if ((await say("hiring")).join("|") !== "Tell us what you need. Meet three people who’ve built something like it.|Or post a practice problem.|Meeting people is free. You pay when you hire.") throw new Error(`companies read ${await say("hiring")}`);
    if ((await page.locator("#builders .st-sent li").filter({ hasText: "No reply" }).count()) !== 4) throw new Error("expected four with no reply");
    await page.locator("#builders").getByText(/Nobody can promise you a reply/).waitFor();
    await page.locator("#hiring").getByText(/Torch suggests. People decide./).waitFor();
    for (const [id, name, to] of [["builders", "Start your record", "/signup"], ["hiring", "See how it works for companies", "/companies"], ["hiring", "Set up your company", "/signup?as=hiring"]]) if ((await page.locator(`#${id}`).getByRole("link", { name }).getAttribute("href")) !== to) throw new Error(`${name} doesn't lead to ${to}`);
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
    if ((await sec.locator("h2").innerText()).replace(/\s+/g, " ").trim() !== "A résumé says it. A profile repeats it. Your work shows it.") throw new Error("the three lines changed");
    await filmAt(page, "compare", 0.2);
    const early = await lit();
    if (early[0] < 0.95 || early[2] > 0.05) throw new Error(`the lines don't light in turn (${early})`);
    await filmAt(page, "compare", 1);
    if ((await lit()).some((x) => x < 0.99)) throw new Error("the lines aren't all lit at the end");
    await sec.getByText(/shows what’s backed up and what isn’t/).waitFor();
    // Beside the LMS, never against it (BRA-8).
    if (await sec.getByText(/Blackboard|Canvas/).count()) throw new Error("the comparison pits Brazework against an LMS");
  }, page);

  await step("Torch: your work goes in, it finds the proof, gets it signed and does what you ask next, only things it can do today", async () => {
    const torch = page.locator("#torch");
    for (const [p, h] of [[0.02, "Meet Torch."], [0.38, "It finds what you really did."], [0.68, "Then a person confirms it."], [0.85, "Then it finds where it can take you."]]) {
      await filmAt(page, "torch", p);
      const on = await onNow(page, "torch"), says = on.length === 1 ? (await torch.locator(".film-act").nth(on[0]).locator("h2, h3").innerText()).replace(/\s+/g, " ") : on.join();
      if (says !== h) throw new Error(`at ${p} it says ${says || "nothing"}, not ${h}`);
    }
    await filmAt(page, "torch", 0.68);
    if (!(await torch.locator(".ff-stamp[data-lit]").count())) throw new Error("the written result never says Signed");
    await filmAt(page, "torch", 0.98);
    const said = new Set();
    for (const job of ["Find where it fits", "Get it verified", "Write up a project", "Find a club"]) {
      await torch.getByRole("button", { name: job }).click();
      await page.waitForFunction((j) => document.querySelector("#torch .ff-ask [aria-pressed=true]")?.textContent === j, job, { timeout: 4000 });
      said.add(await torch.locator(".tf-said").innerText());
    }
    // What fits is real: each one goes to the organizer's own page.
    await torch.getByRole("button", { name: "Find where it fits" }).click();
    await torch.locator(".tf-fit").first().waitFor();
    // What you type is yours to play with, and goes nowhere.
    await filmAt(page, "torch", 0.38);
    await torch.getByLabel(/Type something you built/).fill("A glider that flew 40 metres");
    if (new URL(page.url()).search) throw new Error("what was typed for Torch left the box");
    if (said.size !== 4) throw new Error("two jobs get the same answer");
    if ((await torch.getByRole("link", { name: /Use it from Claude or ChatGPT/ }).getAttribute("href")) !== "/ai") throw new Error("the Torch section doesn't link to /ai");
  }, page);

  await step("who it's for: students, professionals and clubs, each with where to start; companies lead to /companies", async () => {
    const sec = page.locator("#for");
    for (const h of ["Students", "Professionals", "Clubs"]) await sec.getByRole("heading", { name: h, exact: true }).waitFor();
    // Professionals start from the "Next job" goal, so sign-up and the app begin where they are.
    if ((await sec.getByRole("link", { name: /Start as a professional/ }).getAttribute("href")) !== "/signup?goal=job") throw new Error("the professionals card doesn't start sign-up for work");
    await sec.getByRole("link", { name: /Bring your club/ }).click();
    await page.locator("#pilot").getByRole("heading", { name: /Bring your club or team/ }).waitFor();
    if ((await page.locator("#pilot").getByRole("button", { name: "Club", pressed: true }).count()) !== 1) throw new Error("the form doesn't start on Club");
    await go(page, "/");
    await page.locator("#hiring").getByRole("link", { name: "See how it works for companies" }).click();
    await page.waitForURL(/\/companies$/, { timeout: 15000 });
    await page.getByRole("heading", { level: 1 }).first().waitFor();
    await go(page, "/");
  }, page);

  await step("plain answers: someone who already works finds theirs, and the answers open and close", async () => {
    const sec = page.locator("#faq");
    const q = sec.getByText("I already have a job. Is this for me?", { exact: true });
    await q.click();
    await sec.getByText(/coworker, manager or client confirms it/).waitFor();
    await sec.getByText("What does Torch do?", { exact: true }).click();
    await sec.getByText(/It never signs or verifies work/).waitFor();
  }, page);

  await step("no prices on the landing page: they're on /pricing", async () => {
    if (await page.evaluate(() => [...document.querySelectorAll("main section")].some((x) => x.id !== "openings" && x.checkVisibility() && /\$\d/.test(x.innerText)))) throw new Error("the landing page shows a price");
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
    for (const id of ["top", "builders", "torch", "compare", "kinds"]) {
      await filmAt(page, id, 0.5);
      const before = await page.evaluate(() => scrollY);
      await page.mouse.move(700, 500); await page.mouse.wheel(0, 400); await page.waitForTimeout(500);
      const moved = (await page.evaluate(() => scrollY)) - before;
      if (Math.abs(moved - 400) > 40) throw new Error(`in #${id} a 400px scroll moved the page ${moved}px`);
    }
  }, page);

  await step("the end: three lines, and what you typed goes with you to sign-up", async () => {
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = "auto"; document.getElementById("finale").scrollIntoView({ block: "start" }); });
    await page.waitForTimeout(600);
    const fin = page.locator("#finale"), box = page.locator("#start-build");
    await fin.getByRole("heading", { name: /Build it\.\s*Get it verified\.\s*Go further\./ }).waitFor();
    await hydrated(box);
    await box.fill(BUILD);
    await fin.getByText("That’s your first piece. Next, what backs it up.").waitFor();
    await fin.getByRole("button", { name: "Start your record" }).click();
    await page.waitForURL((u) => u.pathname === "/signup" && u.searchParams.get("build") === BUILD, { timeout: 20000 });
  }, page);


  await step("the pilot form: a club asks and is thanked by name, nothing is offered to schools, and the old school pages lead home", async () => {
    await go(page, "/");
    if (await page.getByText(/for schools/i).count()) throw new Error("the page still has something for schools");
    await page.locator("footer").getByRole("link", { name: "Bring your club" }).click();
    await page.locator("#pilot").getByRole("heading", { name: /Bring your club or team/ }).waitFor();
    const form = page.locator("#pilot");
    if (await form.getByRole("button", { name: "School", exact: true }).count()) throw new Error("the form still has a School choice");
    await form.getByLabel("Club name").fill("E2E Rocketry Club");
    await form.getByLabel("Your name").fill("Dana Ruiz");
    await form.getByLabel("Club email").fill(`dana.${Date.now()}@e2e-university.edu`);
    await form.getByLabel("Your role").fill("President");
    // No prices on the homepage (founders, 2026-11-27): they talk to us, and /pricing lists them.
    if (await page.evaluate(() => [...document.querySelectorAll("main section")].some((x) => x.id !== "openings" && x.checkVisibility() && /\$\d/.test(x.innerText)))) throw new Error("the homepage shows a price");
    await form.getByRole("button", { name: "Get in touch" }).click();
    await form.getByRole("heading", { name: "Thanks, Dana." }).waitFor({ timeout: 15000 });
    await form.getByText(/E2E Rocketry Club's interest/).waitFor();
    // The old school pages lead home (next.config.ts redirects).
    for (const old of ["/schools", "/request-school"]) {
      await page.goto(BASE + old, { waitUntil: "load" });
      await page.waitForURL((u) => u.pathname === "/", { timeout: 15000 });
    }
  }, page);

  await step("who it's for leads to sign-up or the form, and the old /for pages lead home", async () => {
    await go(page, "/");
    const hrefs = await page.locator("#for a").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
    if (hrefs.length < 3 || hrefs.some((h) => !/^(\/signup|#pilot|\/companies|\/ai)/.test(h))) throw new Error(`who it's for links to ${hrefs.join(", ")}`);
    for (const old of ["/for/students", "/for/professionals", "/for/clubs"]) {
      await page.goto(BASE + old, { waitUntil: "load" });
      await page.waitForURL((u) => u.pathname === "/", { timeout: 15000 });
    }
  }, page);

  await step("the AI guide: a signed-out visitor follows the footer to /ai and finds the setup, what to ask, the rules and all 20 fields", async () => {
    await go(page, "/");
    await page.locator("footer").getByRole("link", { name: "Connect your AI" }).click();
    await page.waitForURL(/\/ai$/, { timeout: 15000 });
    await page.getByRole("heading", { level: 1, name: /Build with your AI/ }).waitFor();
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
  await step("phones: the hero's button is full size, every line of every film fits between the bar and the edge, and nothing scrolls sideways", async () => {
    await go(phone, "/");
    const box = await phone.locator("#top .bw-btn").boundingBox();
    if (!box || box.height < 44) throw new Error(`the hero's button is ${box && Math.round(box.height)}px tall`);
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

  await step("phone: every swipe moves the page, all the way down, and the menu gets out of the way when it does", async () => {
    await go(phone, "/");
    const held = await phone.evaluate(() => [...document.querySelectorAll("main *")].filter((e) => getComputedStyle(e).position === "sticky" && e.offsetHeight > innerHeight * 0.6).map((e) => e.closest("[id]")?.id));
    if (held.length) throw new Error(`the screen is held still in: ${held.join(", ")}`);
    await phone.getByRole("button", { name: "Open menu" }).tap();
    await phone.locator("#bw-menu").waitFor();
    const from = await phone.evaluate(() => scrollY);
    await swipeUp(phone, 190, 760, 260);
    await phone.waitForFunction((was) => scrollY - was > 150, from, { timeout: 5000 }).catch(async () => { throw new Error(`a swipe with the menu open moved the page ${await phone.evaluate((was) => Math.round(scrollY - was), from)}px of 260`); });
    await phone.locator("#bw-menu").waitFor({ state: "detached", timeout: 3000 });
  }, phone);

  await step("phone: type something you built, and Torch's sparks spell it out under the box", async () => {
    await phone.getByLabel(/Torch spells it out/).fill("A drone that lands itself");
    const spelled = phone.locator("#torch .tf-own canvas");
    await spelled.waitFor({ timeout: 5000 });
    const box = await spelled.boundingBox(), input = await phone.getByLabel(/Torch spells it out/).boundingBox();
    if (!box || box.height < 80 || box.y + box.height < input.y + input.height) throw new Error("nothing is drawn under the box");
    await phone.getByLabel(/Torch spells it out/).fill("");
    await spelled.waitFor({ state: "detached", timeout: 3000 });
  }, phone);

  await step("phone: every photo of the work fits the screen, and Torch answers a tap", async () => {
    await go(phone, "/");
    // They're a row you swipe: each one fits the screen whole once it's reached, and the row never widens the page.
    const out = await phone.locator("#kinds a").evaluateAll((els) => els.filter((e) => { e.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" }); const r = e.getBoundingClientRect(); return r.left < 0 || r.right > document.documentElement.clientWidth; }).length);
    if (out) throw new Error(`${out} photos can't be seen whole`);
    const size = await phone.evaluate(() => ({ wide: document.documentElement.scrollWidth - document.documentElement.clientWidth, screens: document.documentElement.scrollHeight / innerHeight }));
    if (size.wide > 0) throw new Error(`the page is ${size.wide}px wider than the phone`);
    if (size.screens > 14.9) throw new Error(`the homepage is ${size.screens.toFixed(1)} phone screens long`);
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
      await compact.locator("#torch").getByRole("button", { name: "Get it verified" }).tap();
      await compact.locator("#torch").getByText(/I wrote to the engineer who was on call/).waitFor();
    } finally { await compact.context().close(); }
  }, phone);

  await step("iPhone with a notch: every scene clears the bar, and the strip behind the island matches the section under it", async () => {
    const cdp = await phone.context().newCDPSession(phone);
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 59, bottom: 34, left: 0, right: 0 } });
    try {
      await go(phone, "/");
      // The hero's words and button clear the bar and the home indicator.
      const heroFits = await phone.evaluate(() => {
        const h = document.querySelector("#top h1").getBoundingClientRect(), f = document.querySelector("#top .hv-go").getBoundingClientRect();
        return h.top >= document.querySelector("header").getBoundingClientRect().bottom && f.bottom <= innerHeight - 34;
      });
      if (!heroFits) throw new Error("the hero is under the navigation or home indicator on a notched iPhone");
      for (const [id, line] of [["builders", "#builders h2"], ["hiring", "#hiring h2"], ["compare", "#compare h2"], ["torch", "#torch .film-act :is(h2, h3)"], ["finale", "#finale h2"]]) {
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

  await step("every public page is one colour from top to bottom: light by default, even on a dark device, and black once picked, with the switch on each", async () => {
    for (const [name, saved, ground] of [["first visit", null, "rgb(244, 244, 242)"], ["picked dark", "dark", "rgb(7, 7, 9)"]]) {
      const ctx = await b.newContext({ viewport: { width: 1440, height: 950 }, colorScheme: "dark" });
      if (saved) await ctx.addInitScript((t) => localStorage.setItem("forge-theme", t), saved);
      const p = await ctx.newPage();
      for (const path of ["/", "/companies", "/pricing", "/plus", "/engineers", "/ai", "/book"]) {
        await go(p, path);
        // No section has a ground of its own, so nothing jumps from black to light on the way down.
        const look = await p.evaluate(() => [getComputedStyle(document.documentElement).backgroundColor, [...document.querySelectorAll("#site-top, main, main > section, footer")].filter((e) => { const c = getComputedStyle(e).backgroundColor; return e.checkVisibility() && c !== "rgba(0, 0, 0, 0)" && c !== getComputedStyle(document.documentElement).backgroundColor; }).map((e) => `${e.id || e.tagName} ${getComputedStyle(e).backgroundColor}`).join()]);
        if (look[0] !== ground || look[1]) throw new Error(`${path}, ${name}: the ground is ${look[0]}, and these have their own: ${look[1] || "none"}`);
        if (!(await p.locator("header").getByRole("button", { name: /Switch to/ }).count())) throw new Error(`${path} has no light and dark switch`);
      }
      await ctx.close();
    }
  }, page);

  // Next keeps a page you've left in the document, hidden: its styles must not colour the next one.
  await step("leaving the homepage: the next page looks the same as when you open it directly", async () => {
    const seen = (p) => p.evaluate(() => { const show = (e) => { const s = getComputedStyle(e); return [s.backgroundColor, s.color].join(); }; const f = [...document.querySelectorAll("footer")].find((e) => e.checkVisibility()); return [getComputedStyle(document.documentElement).backgroundColor, show(document.body), f ? show(f) : "", f?.querySelector("a") ? show(f.querySelector("a")) : ""].join(" | "); });
    for (const theme of ["light", "dark"]) for (const to of ["/companies", "/pricing", "/plus", "/signup"]) {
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

  // /pricing (2026-12-31): one list, companies first, then people; every plan with its own button, and the words from lib/pricing.ts.
  await step("/pricing: companies first, then people; every plan has its button, and the switcher lands on each audience", async () => {
    await go(page, "/pricing");
    await page.getByRole("heading", { level: 1, name: /Meeting people is free/ }).waitFor();
    const order = await page.locator("main section[id^=audience-] h2").evaluateAll((els) => els.map((e) => e.textContent.trim()));
    if (order.join(",") !== "Companies,People") throw new Error(`the audiences run ${order.join(", ")}`);
    const plans = page.locator(".fp-plan");
    if ((await plans.count()) < 4) throw new Error(`only ${await plans.count()} plans`);
    for (const plan of await plans.all()) {
      if (!(await plan.locator(".fp-plan-cta a").count())) throw new Error(`a plan has no button: ${(await plan.locator("h3").textContent()) ?? ""}`);
      if (!/\S/.test((await plan.locator(".fp-plan-p").textContent()) ?? "")) throw new Error("a plan has no price line");
    }
    for (const [label, href] of [["Set up your company", "/signup?as=hiring"], ["Start your record", "/signup"], ["See Plus", "/plus"]]) {
      if (!(await page.locator("main").getByRole("link", { name: label }).count())) throw new Error(`no ${label} button`);
      if ((await page.locator("main").getByRole("link", { name: label }).first().getAttribute("href")) !== href) throw new Error(`${label} doesn't lead to ${href}`);
    }
    const sw = page.getByRole("navigation", { name: "Plans for" });
    await sw.getByRole("link", { name: "People" }).click();
    await page.waitForFunction(() => Math.abs(document.getElementById("pricing-builders").getBoundingClientRect().top) < 260, null, { timeout: 5000 });
    await page.getByText("Pricing questions").waitFor();
    if (await page.locator("[data-pinned], [role=tab]").count()) throw new Error("/pricing still locks a scene");
  }, page);

  await step("phone: /pricing reads down the page with every plan whole, and nothing scrolls sideways", async () => {
    await go(phone, "/pricing");
    await phone.getByRole("heading", { level: 1, name: /Meeting people is free/ }).waitFor();
    const r = await phone.evaluate(() => ({ wide: document.documentElement.scrollWidth > innerWidth, cut: [...document.querySelectorAll(".fp-plan")].filter((p) => { const b = p.getBoundingClientRect(); return b.left < 0 || b.right > innerWidth + 1; }).length }));
    if (r.wide) throw new Error("/pricing scrolls sideways on a phone");
    if (r.cut) throw new Error(`${r.cut} plans run off the screen`);
    const cta = phone.locator("#plan-" + (await phone.locator(".fp-plan").first().getAttribute("id")).replace("plan-", "")).locator(".fp-plan-cta a");
    await cta.scrollIntoViewIfNeeded();
    if (!(await cta.isVisible())) throw new Error("the first plan's button can't be reached");
  }, phone);

  // /plus (2026-12-31): the button up top, then what Plus shows, as plain cards; nothing locks the scroll.
  for (const [p, size] of [[page, "laptop"], [phone, "phone"]]) await step(`/plus on a ${size}: the button up top, then the examples, and nothing locks`, async () => {
    await go(p, "/plus");
    await p.getByRole("link", { name: /Log in to join the waitlist|Log in to get Plus/ }).waitFor();
    await p.getByRole("heading", { name: /What Plus shows you/ }).waitFor();
    const r = await p.evaluate(() => ({ cards: document.querySelectorAll(".plus-card").length, sticky: [...document.querySelectorAll("main *")].some((el) => getComputedStyle(el).position === "sticky" && el.closest(".plus-buy, .plus-card")), wide: document.documentElement.scrollWidth > innerWidth }));
    if (r.cards < 2) throw new Error(`${r.cards} example cards`);
    if (r.sticky) throw new Error("/plus still locks");
    if (r.wide) throw new Error("/plus scrolls sideways");
    if (/\$\d/.test(await p.locator("main").innerText()) === false) throw new Error("/plus says no price");
  }, p);


  // Every screen starts light (Josh, 2026-11-27), even on a device set to dark; picking dark with the
  // theme toggle is saved and wins. The landing page and the pages around it follow that choice.
  await step("the homepage and short marketing pages end at the footer in light and dark mode", async () => {
    for (const [theme, viewport] of [["light", { width: 1440, height: 950 }], ["dark", { width: 390, height: 844 }]]) {
      const ctx = await b.newContext({ viewport, reducedMotion: "reduce" });
      try {
        await ctx.addInitScript((t) => localStorage.setItem("forge-theme", t), theme);
        const p = await ctx.newPage();
        for (const route of ["/", "/book", "/companies"]) {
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
              ink: [footer, footer.closest(".bw")].filter(Boolean).map((e) => getComputedStyle(e).backgroundColor).find((c) => c !== "rgba(0, 0, 0, 0)") ?? getComputedStyle(root).backgroundColor,
              lit: !!document.querySelector("body > .lit canvas"),
              topTargets: document.querySelectorAll("#site-top").length,
            };
          }, route);
          if (Math.abs(result.gap) > 2 || result.canvas !== result.ink || !result.lit || result.topTargets !== 1) {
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
    if (await still.evaluate(() => [...document.querySelectorAll(".pin-stage, .film-stage")].some((p) => getComputedStyle(p).position === "sticky"))) throw new Error("a scene still locks with reduced motion");
    // Every line of every film is there to read, finished, without scrolling it into being.
    const missing = await still.evaluate(() => [...document.querySelectorAll(".film-act, .film [data-in]")].filter((e) => !e.closest("[aria-hidden=true]") && Number(getComputedStyle(e).opacity) < 0.99 || e.closest("[inert]")).map((e) => e.innerText.slice(0, 40)));
    if (missing.length) throw new Error(`hidden with reduced motion: ${missing.join(" | ")}`);
    await still.locator("#record img[data-on]").waitFor({ timeout: 10000 });
    await still.locator("#torch").getByRole("button", { name: "Find a club" }).click();
    await still.locator("#torch").getByText(/The Robotics Society/).waitFor({ timeout: 3000 });
    await still.locator("#start-build").fill("Ran 40 compression tests on printed lattices");
    await still.locator("#finale").getByText(/That’s your first piece/).waitFor({ timeout: 3000 });
    if (reducedErrors.length) throw new Error(reducedErrors[0]);
  }, still);

  await step("reduced motion: /pricing and /plus don't lock, and every plan sits side by side with its button", async () => {
    await still.goto(BASE + "/pricing", { waitUntil: "networkidle" });
    if (await still.locator("[data-pinned], [role=tab]").count()) throw new Error("/pricing still locks with reduced motion");
    for (const label of ["Set up your company", "Talk to us", "Start your record", "See Plus", "Bring your club", "Sponsor a chapter"]) await still.locator("main").getByRole("link", { name: label, exact: true }).first().waitFor({ timeout: 5000 });
    await still.goto(BASE + "/plus", { waitUntil: "networkidle" });
    if (await still.evaluate(() => [...document.querySelectorAll("main *")].some((el) => getComputedStyle(el).position === "sticky" && el.closest(".plus-buy, .plus-card")))) throw new Error("/plus still locks with reduced motion");
  }, still);

  await b.close();
  summary();
})();

