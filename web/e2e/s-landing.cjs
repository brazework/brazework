// The landing pages (the scroll films, 2026-12-29): one piece of work told as a journey the scroll plays, on a
// laptop and a phone, signed out. What you type in the hero goes with you to sign-up; Build it, Prove it, Own
// it; any kind of work; Torch, the agent; the opportunity it answers; who saw it; who it's for; the pilot
// form. The page always scrolls: a film's stage stays in view while its track passes, and never holds the scroll
// itself (BRA-118). Every line of every film fits its screen, on short phones too. The reading layout stays within
// fourteen screens outside the films' own distance; light first; with reduced motion nothing plays or pins and
// every word is there. The 3D build people turn, cut and load (home/build-scene.tsx) is on /for/students.
// Phones, the short pages, light and dark, and reduced motion are in sa-landing-phones.cjs.
const { BASE, step, browser, hydrated, summary } = require("./lib.cjs");
const { go, within, filmAt, settled, onNow, tap, LEARNING } = require("./landing-lib.cjs");

(async () => {
  const b = await browser();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 950 } });
  const page = await ctx.newPage();
  page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message));
  const BUILD = "Thrust stand calibrated to 0.4 percent";

  await step("hero: it opens on the pain and the fix, and what you type goes with you to sign-up", async () => {
    await go(page, "/");
    await page.getByRole("heading", { level: 1, name: "Applying and hearing nothing?" }).waitFor();
    await page.locator("#top").getByText("Send proof they can check.", { exact: true }).waitFor();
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
    await what.getByText("Now it’s slow, not down. What changes?").waitFor();
    await what.getByRole("button", { name: "Mechanical", exact: true }).click();
    await what.getByText("Where did the crack begin, and how could you tell?").waitFor();
    for (const h of ["Send candidates one link", "Torch asks about their work", "Walk in knowing what to ask"]) await what.getByRole("heading", { name: h }).waitFor();
    if ((await what.getByRole("link", { name: "See it for companies" }).getAttribute("href")) !== "/companies") throw new Error("companies aren't led to /companies");
  }, page);

  await step("the page runs the film, the page you send, what it is, any work, Torch, opportunities, who saw it, who it's for, questions, the pilot and the end", async () => {
    await go(page, "/");
    const order = await page.locator("main section[id], main .film[id]").evaluateAll((els) => els.filter((el) => !el.parentElement.closest("section[id], .film[id]")).map((el) => el.id));
    if (order.join(",") !== "top,reply,what,kinds,with,torch,opportunities,compare,for,faq,pilot,finale") throw new Error(`the page runs ${order.join(", ")}`);
  }, page);

  await step("the film: the 3D draws, the scroll plays Build it, Prove it and Own it one at a time, and what isn't on screen can't be reached", async () => {
    await page.waitForFunction(() => ["ready", "failed"].includes(document.querySelector("#top .film-canvas")?.getAttribute("data-state") ?? ""), null, { timeout: 30000 });
    if ((await page.locator("#top .film-canvas").getAttribute("data-state")) === "ready" && !(await page.locator("#top .film-canvas canvas").count())) throw new Error("ready, but no canvas");
    for (const [p, n, h] of [[0, 0, "Applying and hearing nothing?"], [0.245, 1, "Build it."], [0.45, 2, "Prove it."], [0.95, 3, "Own it."]]) {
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
      await settled(page);
      if ((await onNow(page, "top")).join() !== String(n)) throw new Error(`#${id} lands on ${(await onNow(page, "top")).join() || "nothing"}`);
    }
    if (page.errs.length) throw new Error(page.errs[0]);
  }, page);

  await step("Prove it: the name writes itself as you scroll, and only then does it say Signed", async () => {
    const pen = () => page.locator("#top .ff-sheet").evaluate((f) => ({ p: Number(getComputedStyle(f.querySelector(".ff-pen")).getPropertyValue("--p")), lit: f.querySelector(".ff-stamp").hasAttribute("data-lit") }));
    await filmAt(page, "top", 0.362);
    const before = await pen();
    if (before.p > 0.05 || before.lit) throw new Error(`it's signed before anyone signs (${JSON.stringify(before)})`);
    await filmAt(page, "top", 0.457);
    const after = await pen();
    if (after.p < 0.99 || !after.lit) throw new Error(`it isn't signed at the end (${JSON.stringify(after)})`);
    for (const t of ["Prof. Dana Ruiz", "Robotics professor"]) await page.locator("#top .ff-sheet").getByText(t, { exact: true }).waitFor();
  }, page);

  await step("Own it: ask the example record, every answer names who signed, and what nobody signed gets no answer", async () => {
    await filmAt(page, "top", 0.95);
    const ask = page.locator("#top").getByRole("group", { name: "Ask this example record" }), answer = page.locator("#top .ff-answer");
    // The scroll asks them itself, one after another.
    for (const [p, a] of [[0.55, /Ask it one/], [0.65, /Dana Ruiz/], [0.76, /J\. Park/], [0.95, /Nothing signed shows that yet/]]) {
      await filmAt(page, "top", p);
      await page.waitForFunction((src) => new RegExp(src).test(document.querySelector("#top .ff-answer").innerText), a.source, { timeout: 4000 });
    }
    for (const [q, a] of [["Can she make a machine faster?", /Signed by Prof\. Dana Ruiz/], ["Has she worked with a team?", /Signed by J\. Park/], ["Has she run a budget?", /Nothing signed shows that yet\..*never guesses/s]]) {
      await ask.getByRole("button", { name: q }).click();
      await page.waitForFunction(([src, f]) => new RegExp(src, f).test(document.querySelector("#top .ff-answer").innerText), [a.source, a.flags], { timeout: 4000 });
    }
    if (await answer.getByText(/Signed by/).count()) throw new Error("an answer nothing shows still names a signer");
  }, page);

  await step("the page you send: five applications with no reply, then one signed page a team can answer, and no promise of one", async () => {
    const sec = page.locator("#reply"), lit = (s) => sec.locator(s).evaluate((e) => e.hasAttribute("data-lit"));
    await filmAt(page, "reply", 0.34);
    if ((await onNow(page, "reply")).join() !== "0") throw new Error("the applications aren't showing");
    if ((await sec.locator(".rp-sent li").evaluateAll((els) => els.filter((e) => /No reply/.test(e.innerText) && Number(getComputedStyle(e.lastElementChild).opacity) > 0.95).length)) !== 5) throw new Error("expected five with no reply");
    await filmAt(page, "reply", 0.58);
    if ((await onNow(page, "reply")).join() !== "1") throw new Error("the page to send isn't showing");
    if ((await lit(".ff-stamp")) || (await lit(".rp-yes"))) throw new Error("it's answered before it's signed");
    await filmAt(page, "reply", 1);
    if (!(await lit(".ff-stamp")) || !(await lit(".rp-yes"))) throw new Error("it never gets signed and answered");
    await sec.getByText("Nobody can promise you a reply.", { exact: false }).waitFor();
  }, page);

  await step("opportunities: what they ask for beside the signed work that shows it, the gap said plainly, and nothing sent until you send it", async () => {
    await filmAt(page, "opportunities", 0.97);
    const sec = page.locator("#opportunities");
    await sec.getByRole("heading", { name: "Pick an opportunity. Your work answers it." }).waitFor();
    if ((await sec.locator("li").count()) !== 3 || (await sec.locator("li[data-open]").count()) !== 1) throw new Error("expected three needs, one of them open");
    await sec.locator("li[data-open]").getByText(/Nothing signed shows this yet/).waitFor();
    const unseen = await sec.locator("[data-in]").evaluateAll((els) => els.filter((e) => Number(getComputedStyle(e).opacity) < 0.95).length);
    if (unseen) throw new Error(`${unseen} parts haven't arrived by the end`);
    await sec.getByText("Nothing is sent until you send it.", { exact: false }).waitFor();
    // The same six sign-up asks about. Picking one changes what they ask for, the note and who writes back.
    const goals = sec.getByRole("group", { name: /Pick an opportunity/ }).getByRole("button");
    if ((await goals.allInnerTexts()).join() !== "An internship,A job,A research lab,Grad school,A competition,Funding") throw new Error("the opportunities aren't sign-up's six: " + (await goals.allInnerTexts()).join());
    const seen = new Set();
    for (let i = 0; i < 6; i++) {
      await goals.nth(i).click();
      const board = await sec.locator(".os-board").innerText(), note = await sec.locator(".film-typed").innerText();
      if (note !== (await sec.locator(".film-typed").getAttribute("data-words"))) throw new Error("the note doesn't match the opportunity: " + note);
      if ((await sec.locator("li[data-open]").count()) !== 1) throw new Error("the gap isn't said plainly");
      seen.add(board + note);
    }
    if (seen.size !== 6) throw new Error("two opportunities show the same thing");
    await goals.first().click();
  }, page);

  await step("any kind of work: eight signed examples, and the scroll brings the last one into view", async () => {
    const sec = page.locator("#kinds");
    if ((await sec.locator(".ks-sheet").count()) !== 8) throw new Error("expected eight kinds of work");
    if (await sec.locator(".ks-sheet").evaluateAll((els) => els.some((e) => !/Signed by/.test(e.innerText)))) throw new Error("a kind of work has no signer");
    await filmAt(page, "kinds", 1);
    const last = await sec.locator(".ks-sheet").last().boundingBox();
    if (last.x < 0 || last.x + last.width > 1440) throw new Error(`the last sheet is off screen (${Math.round(last.x)})`);
  }, page);

  await step("who saw it: a résumé, LinkedIn and Brazework in three lines, lit in turn, and how they work together", async () => {
    const sec = page.locator("#compare");
    const lit = () => sec.locator("h2 > span").evaluateAll((els) => els.map((e) => Number(getComputedStyle(e).getPropertyValue("--p"))));
    if ((await sec.locator("h2").innerText()).replace(/\s+/g, " ").trim() !== "A résumé says it. LinkedIn repeats it. Brazework proves it.") throw new Error("the three lines changed");
    await filmAt(page, "compare", 0.27);
    const early = await lit();
    if (early[0] < 0.95 || early[2] > 0.05) throw new Error(`the lines don't light in turn (${early})`);
    await filmAt(page, "compare", 1);
    if ((await lit()).some((x) => x < 0.99)) throw new Error("the lines aren't all lit at the end");
    await sec.getByText(/Someone who saw the work signs it.*Put the link on LinkedIn or your résumé/).waitFor();
    // Beside the LMS, never against it (BRA-8).
    if (await sec.getByText(/Blackboard|Canvas/).count()) throw new Error("the comparison pits Brazework against an LMS");
  }, page);

  await step("Torch: your work goes in, it finds the proof, gets it signed and goes after an opportunity", async () => {
    const torch = page.locator("#torch");
    for (const [p, h] of [[0.02, "Meet Torch, your agent."], [0.38, "It finds the proof."], [0.66, "It gets it signed."], [0.8, "It goes after the opportunity."]]) {
      await filmAt(page, "torch", p);
      const on = await onNow(page, "torch"), says = on.length === 1 ? (await torch.locator(".film-act").nth(on[0]).locator("h2, h3").innerText()).replace(/\s+/g, " ") : on.join();
      if (says !== h) throw new Error(`at ${p} it says ${says || "nothing"}, not ${h}`);
    }
    await filmAt(page, "torch", 0.66);
    if (!(await torch.locator(".ff-stamp[data-lit]").count())) throw new Error("the written result never says Signed");
    // The scroll asks it things one after another, and so can the visitor.
    for (const [p, a] of [[0.8, /Acme Robotics/], [0.85, /inspects in one pass/], [0.91, /wrote the ask/], [0.98, /Cut robot arm cycle time/]]) {
      await filmAt(page, "torch", p);
      await page.waitForFunction((src) => new RegExp(src).test(document.querySelector("#torch .ff-answer").innerText), a.source, { timeout: 4000 });
    }
    await torch.getByRole("button", { name: "Build my résumé" }).click();
    await torch.getByText(/Signed by Prof\. Dana Ruiz/).waitFor();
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
    await page.locator("#for").getByRole("link", { name: /Know what to ask every candidate/ }).click();
    await page.waitForURL(/\/companies$/, { timeout: 15000 });
    await page.getByRole("heading", { level: 1, name: "Know what to ask." }).waitFor();
    await go(page, "/");
  }, page);

  await step("who it's for: companies see a question to ask, and can press for another", async () => {
    const ask = page.locator("#for .bw-hire-q");
    const first = await ask.innerText();
    await page.locator("#for").getByRole("button", { name: "Show another" }).click();
    await page.waitForFunction((was) => document.querySelector("#for .bw-hire-q")?.textContent !== was, first, { timeout: 5000 });
  }, page);

  await step("/companies opens on its film: two that look the same, one with nothing in it; then a card to flip through and each step of an interview", async () => {
    await go(page, "/companies");
    const top = page.locator("#top");
    if ((await top.getByRole("link").first().getAttribute("href")) !== "/signup?as=hiring") throw new Error("the first button doesn't set up a company");
    for (const [p, h] of [[0, "Know what to ask."], [0.42, "Two résumés. The same robot arm."], [0.66, "So take the work apart."], [1, "Now you know where to dig."]]) {
      await filmAt(page, "top", p);
      const on = await onNow(page, "top");
      const says = on.length === 1 ? (await top.locator(".film-act").nth(on[0]).locator(".film-h").innerText()).replace(/\s+/g, " ") : `${on.length} lines`;
      if (says !== h) throw new Error(`at ${p} it says ${says}`);
    }
    await top.getByText("Torch never scores anyone.", { exact: false }).waitFor();
    const tab = page.getByRole("tablist", { name: "Kinds of work" }).getByRole("tab", { name: "Mechanical" });
    await hydrated(tab);
    await tab.click();
    await page.waitForFunction(() => document.querySelector(".bw-showcase [role=tab][aria-selected=true]")?.textContent?.includes("Mechanical"));
    if ((await page.locator(".bw-showcase article:not([inert])").count()) !== 1) throw new Error("more than one card shows at once");
    const how = page.locator("#how");
    await how.getByRole("button", { name: "Your engineer gets one page", exact: true }).click();
    await how.locator(".bw-demo-card[data-show]").getByText("Ask this first").waitFor();
    if ((await how.locator(".bw-demo-card[data-show]").count()) !== 1) throw new Error("more than one step shows at once");
  }, page);

  await step("/companies: the visitor runs the interview: the answers open, a right and a wrong pick both say who did the work, and the next field starts fresh", async () => {
    await go(page, "/companies");
    const room = page.locator("#ai");
    await room.getByText("Both sound right so far.", { exact: false }).waitFor();
    if (await room.getByText("cut them off at 800 ms", { exact: false }).count()) throw new Error("the second answers show before anyone asks");
    // The names stand over their own answers.
    for (const k of [0, 1]) {
      const [name, says] = await Promise.all([room.locator(`.rm-head[data-side="${k}"]`).boundingBox(), room.locator(`.rm-a[data-side="${k}"]`).first().boundingBox()]);
      if (Math.abs(name.x - says.x) > 3) throw new Error(`candidate ${k}'s name is ${Math.round(name.x - says.x)}px off its answers`);
    }
    await room.getByRole("button", { name: /Now it’s slow, not down/ }).click();
    await room.getByText("cut them off at 800 ms", { exact: false }).waitFor();
    if (!(await page.evaluate(() => document.activeElement?.closest("#ai .rm-row")))) throw new Error("focus is lost when a question opens");
    await room.getByRole("button", { name: "Candidate B", exact: true }).click();
    await room.getByText("You got it. Candidate B did the work.", { exact: false }).waitFor();
    await room.getByText("That spike is the day I got the timeout wrong", { exact: false }).waitFor();
    await room.getByRole("button", { name: "Try mechanical" }).click();
    await room.getByText("Both sound right so far.", { exact: false }).waitFor();
    await room.getByRole("button", { name: "Candidate B", exact: true }).click();
    await room.getByText("It was Candidate A.", { exact: false }).waitFor();
  }, page);

  await step("/companies: every field has its question, and job seekers' parts live on /engineers", async () => {
    const fields = page.locator("#fields");
    const keys = await fields.getByRole("button").all();
    if (keys.length < 17) throw new Error(`only ${keys.length} fields`);
    const seen = new Set();
    for (const k of keys) { await k.click(); seen.add(await fields.locator(".fa-ask").innerText()); }
    if (seen.size !== keys.length) throw new Error(`${keys.length} fields but ${seen.size} questions`);
    if (await page.getByText("Looking for your next opportunity?", { exact: false }).count()) throw new Error("/companies talks to job seekers");
    await go(page, "/engineers");
    await page.getByRole("heading", { name: /Show your work once/ }).waitFor();
    // The example card is dark on white: its style went missing once and it couldn't be read.
    const bg = await page.locator("section[aria-label='The card you keep'] .bw-sheet").evaluate((el) => getComputedStyle(el).backgroundColor);
    if (!/^rgb\(25\d, 2[45]\d, 2[45]\d\)$/.test(bg)) throw new Error(`the example card's background is ${bg}`);
    await go(page, "/");
  }, page);

  await step("plain answers: someone who already works finds theirs, and the answers open and close", async () => {
    const sec = page.locator("#faq");
    const q = sec.getByText("I already have a job. Is this for me?", { exact: true });
    await q.click();
    await sec.getByText(/coworker, manager or client signs it/).waitFor();
    await sec.getByText("What does Torch do?", { exact: true }).click();
    await sec.getByText(/only a person can sign/).waitFor();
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
    for (const id of ["top", "reply", "opportunities", "compare", "finale"]) {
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

  await step("/for/students: the 3D build draws, the views respond to direct controls, and each example carries its proof and who signed it", async () => {
    await go(page, "/for/students");
    const sec = page.locator("#build");
    await sec.getByRole("heading", { name: "Show what you built." }).waitFor();
    const views = sec.getByRole("radiogroup", { name: "View", exact: true });
    await sec.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => ["ready", "failed"].includes(document.querySelector("#cad-stage")?.getAttribute("data-state") ?? ""), null, { timeout: 30000 });
    if ((await page.locator("#cad-stage").getAttribute("data-state")) === "ready" && !(await page.locator("#cad-stage canvas").count())) throw new Error("ready, but no canvas");
    const builds = sec.getByRole("group", { name: "Example builds" });
    if ((await builds.getByRole("button").count()) !== 7) throw new Error("expected seven example builds");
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
    await tap(page, "build", builds.getByRole("button", { name: "Drone", exact: true }));
    await page.locator("#build-card").getByText(/Signed by A\. Novak, president, Aerial Robotics Club/).waitFor();
    // Software names its own views, and its proof is the code.
    await tap(page, "build", builds.getByRole("button", { name: "Rover autonomy", exact: true }));
    await tap(page, "build", views.getByRole("radio", { name: "Inside" }));
    await page.waitForFunction(() => document.getElementById("build")?.dataset.step === "1", null, { timeout: 5000 });
    await page.locator("#build-card").getByText("GitHub repo").waitFor();
    if (page.errs.length) throw new Error(page.errs[0]);
  }, page);

  await step("a page for each: students, professionals and clubs, each told as a scroll story, linked from who it's for", async () => {
    // The landing hero keeps loading as its examples cycle, so "network idle" may never come within
    // the timeout; wait for the page to load and its heading instead (CI went red on 2026-11-30).
    const open = async (p) => { await page.goto(BASE + p, { waitUntil: "load" }); };
    await open("/");
    for (const [who, path, h1, cta] of [["students", "/for/students", /Keep proof of what you built/, "/signup"], ["professionals", "/for/professionals", /Keep a record of what you shipped/, "/signup?goal=job"], ["clubs", "/for/clubs", /Give club members credit for what they build/, "/#pilot"]]) {
      if ((await page.locator("#for").getByRole("link", { name: `How it works for ${who}` }).getAttribute("href")) !== path) throw new Error(`the ${who} card doesn't link to ${path}`);
      await open(path);
      await page.getByRole("heading", { level: 1, name: h1 }).waitFor();
      if ((await page.locator("#top").getByRole("link").first().getAttribute("href")) !== cta) throw new Error(`${path}: the first button doesn't lead to ${cta}`);
      const steps = page.locator("li[data-k]");
      const n = await steps.count();
      if (n < 4) throw new Error(`${path}: ${n} steps in the story`);
      // The last step's button shows its screen (sticky-story.tsx).
      await steps.nth(n - 1).getByRole("button").click();
      await page.waitForFunction(() => document.querySelectorAll("#story figure > div:not([inert])").length === 1, null, { timeout: 5000 });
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
    await p.locator("#story figure").scrollIntoViewIfNeeded();
    await p.getByRole("button", { name: /^Step 3:/ }).click();
    await p.waitForFunction(() => document.querySelector("#story .pin")?.getAttribute("data-step") === "2", null, { timeout: 5000 });
    await p.locator("#story figure").evaluate((f) => f.scrollIntoView({ block: "center" }));
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const fig = await p.locator("#story figure").boundingBox();
    if (!fig || fig.y < 60 || fig.y + fig.height > 844) throw new Error(`the iPhone isn't held on screen under the nav (top at ${fig && Math.round(fig.y)}px)`);
    await p.locator("#story figure > div:not([inert])").getByText("Asked to verify").waitFor({ timeout: 5000 });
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
    const copy = ask.getByRole("button", { name: "Copy the prompt" });
    await hydrated(copy); // the footer link is a full page load, and a tap before React is ready is lost
    await copy.click();
    await ask.getByRole("status").waitFor({ timeout: 5000 });
    await page.getByText("/start", { exact: true }).waitFor();
    const fields = await page.getByRole("navigation", { name: "Fields" }).getByRole("link").count();
    if (fields !== 20) throw new Error(`${fields} field links, expected 20`);
    await page.getByRole("navigation", { name: "Fields" }).getByRole("link", { name: "Medicine" }).click();
    await page.getByRole("heading", { name: "Medicine", exact: true }).waitFor();
    if (!(await page.locator("#medicine").isVisible())) throw new Error("the Medicine section isn't shown");
  }, page);

  await step("the page raised no errors", async () => { if (page.errs.length) throw new Error(page.errs[0]); }, page);

  await b.close();
  summary();
})();
