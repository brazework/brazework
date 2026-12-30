// The landing pages, second half (the first is s-landing.cjs; split so each finishes sooner): every line of every
// film on phones, a notched iPhone, the companies deck, /pricing and /plus, old school links, light and dark,
// and reduced motion.
const { BASE, step, browser, hydrated, summary } = require("./lib.cjs");
const { go, within, filmAt, settled, onNow, tap } = require("./landing-lib.cjs");

(async () => {
  const b = await browser();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 950 } });
  const page = await ctx.newPage();
  page.errs = []; page.on("pageerror", (e) => page.errs.push(e.message));

  // A phone: the box is full size, every scene's card starts under the nav and holds all of its
  // content, and nothing scrolls sideways.
  const phone = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  await step("phones: the build box is full size, every line of every film fits between the bar and the edge, and nothing scrolls sideways", async () => {
    await go(phone, "/");
    const box = await phone.locator("#hero-build").boundingBox();
    if (!box || box.height < 44) throw new Error(`the build box is ${box && Math.round(box.height)}px tall`);
    // A tall phone, one with its browser's bars showing, and a small one.
    for (const [width, height] of [[390, 844], [390, 664], [360, 640]]) {
      const p = await (await b.newContext({ viewport: { width, height }, screen: { width, height: 800 }, isMobile: true, hasTouch: true })).newPage();
      for (const path of ["/", "/for/students", "/for/professionals", "/for/clubs", "/companies", "/engineers", "/ai", "/plus", "/pricing"]) {
        await go(p, path);
        const films = await p.evaluate(() => [...document.querySelectorAll(".film")].map((f, i) => { f.dataset.n = i; return { id: f.id, acts: [...f.querySelectorAll(".film-act")].map((a) => [Number(a.dataset.in), Math.min(1, Number(a.dataset.out))]) }; }));
        for (const [i, f] of films.entries()) for (const [k, [from, to]] of (f.acts.length ? f.acts : [[0.8, 1]]).entries()) {
          const plays = await p.evaluate(async ([i, at]) => {
            const f = document.querySelector(`.film[data-n="${i}"]`), t = f.getBoundingClientRect();
            if (getComputedStyle(f.querySelector(".film-stage")).position !== "sticky") return false; // laid out plainly: it scrolls
            scrollTo({ top: t.top + scrollY + (t.height - innerHeight) * at, behavior: "instant" });
            await new Promise((r) => setTimeout(r, 350));
            return true;
          }, [i, k === 0 && f.acts.length > 1 ? 0 : from + (to - from) * 0.8]);
          if (plays) await settled(p);
          const r = plays && await p.evaluate(([i, k, flat]) => {
            const f = document.querySelector(`.film[data-n="${i}"]`), bar = document.querySelector("header nav").getBoundingClientRect().bottom, act = flat ? f.querySelector(".film-stage") : f.querySelectorAll(".film-act")[k];
            const boxes = [...act.querySelectorAll("h1, h2, p, figure, form, button, li")].filter((e) => !e.closest(".ks-row") && getComputedStyle(e).display !== "none").map((e) => e.getBoundingClientRect()).filter((q) => q.height);
            return { above: Math.round(bar - Math.min(...boxes.map((q) => q.top))), below: Math.round(Math.max(...boxes.map((q) => q.bottom)) - innerHeight) };
          }, [i, k, !f.acts.length]);
          if (r && (r.above > 0 || r.below > 0)) throw new Error(`${path} at ${width}x${height}: #${f.id} line ${k + 1} doesn't fit (${JSON.stringify(r)})`);
        }
        if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error(`${path} scrolls sideways at ${width}px`);
      }
      await p.context().close();
    }
  }, phone);

  await step("phone: any kind of work is a row to swipe, and Torch answers a tap", async () => {
    await go(phone, "/");
    // Any kind of work is a row to swipe on a phone, and says so by showing part of the next.
    const row = await phone.locator("#kinds .ks-view").evaluate((v) => ({ swipes: v.scrollWidth > v.clientWidth, second: v.querySelectorAll(".ks-sheet")[1].getBoundingClientRect().left }));
    if (!row.swipes || row.second > 390) throw new Error(`the row of work doesn't look swipeable (${JSON.stringify(row)})`);
    await filmAt(phone, "torch", 0.95);
    await phone.locator("#torch").getByRole("button", { name: "Go after an opportunity" }).tap();
    await phone.locator("#torch").getByText(/Acme Robotics/).waitFor();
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

  await step("/companies: the deck of cards stays in one frame below the bar through every example", async () => {
    const compact = await (await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true })).newPage();
    try {
      for (const reader of [page, compact]) {
        await go(reader, "/companies");
        await reader.evaluate(() => document.fonts.ready);
        const tabs = reader.locator(".bw-showcase [role=tab]"), n = await tabs.count();
        let was;
        for (const index of [...Array(n).keys(), 1, 0]) {
          await tabs.nth(index).click();
          await reader.waitForFunction((i) => document.querySelector(".bw-showcase").dataset.step === String(i), index, { timeout: 5000 });
          const frame = await reader.evaluate(() => { const c = document.querySelector('.bw-showcase .bw-deck-card[data-pos="0"]').getBoundingClientRect(); return { x: c.left, right: c.right, width: c.width, height: c.height, wide: innerWidth }; });
          if (frame.x < 0 || frame.right > frame.wide) throw new Error(`the card is off screen in example ${index + 1}: ${JSON.stringify(frame)}`);
          if (was && ["x", "width", "height"].some((key) => Math.abs(was[key] - frame[key]) > 1)) throw new Error(`the card changed size in example ${index + 1}`);
          was = frame;
        }
      }
    } finally { await compact.context().close(); }
  }, page);

  await step("short phone: Torch reads down the page, all of it there and nothing cut off", async () => {
    const compact = await (await b.newContext({ viewport: { width: 320, height: 568 }, screen: { width: 320, height: 568 }, isMobile: true, hasTouch: true })).newPage();
    try {
      await go(compact, "/");
      const cut = await compact.evaluate(() => [...document.querySelectorAll("#torch :is(h2, h3, .film-p, button, .ff-sheet)")].filter((e) => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < 0 || Number(getComputedStyle(e.closest(".film-act")).opacity) < 0.99; }).map((e) => e.textContent.slice(0, 40)));
      if (cut.length) throw new Error(`cut off or hidden: ${cut.join(" | ")}`);
      await compact.locator("#torch").getByRole("button", { name: "Get my work signed" }).tap();
      await compact.locator("#torch").getByText(/wrote the ask/).waitFor();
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
      // The hero's words and box clear the bar and the home indicator.
      const heroFits = await phone.evaluate(() => {
        const h = document.querySelector("#top h1").getBoundingClientRect(), f = document.querySelector("#top form").getBoundingClientRect();
        return h.top >= document.querySelector("header").getBoundingClientRect().bottom && f.bottom <= innerHeight - 34;
      });
      if (!heroFits) throw new Error("the hero is under the navigation or home indicator on a notched iPhone");
      for (const [id, line] of [["build", "#top .film-act h2"], ["opportunities", "#opportunities h2"], ["torch", "#torch .film-act :is(h2, h3)"], ["start", "#finale h2"]]) {
        // Arriving at a section (a link, or the bar's own links) puts its heading below the bar.
        await phone.evaluate((id) => document.getElementById(id).scrollIntoView({ block: "start", behavior: "instant" }), id);
        await phone.waitForTimeout(300);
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
      await filmAt(phone, "opportunities", 0.5);
      const first = await bar();
      await filmAt(phone, "finale", 0.5);
      if (!first || (await bar()) !== first) throw new Error(`the phone's bar changes colour down the page: ${first} then ${await bar()}`);
    } finally {
      await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 0, bottom: 0, left: 0, right: 0 } }).catch(() => {});
      await cdp.detach().catch(() => {});
    }
  }, phone);

  // /pricing (the localhost version's, 2026-12-28): companies first with no figures, then people; a tap
  // on an audience brings its heading out from under the bar.
  for (const [p, size] of [[page, "laptop"], [phone, "phone"]]) await step(`/pricing on a ${size}: companies start with a pilot, people are free, and the switch goes to each`, async () => {
    await go(p, "/pricing");
    await p.getByRole("heading", { level: 1, name: "Free for the people who do the work." }).waitFor();
    const companies = p.locator("#audience-companies"), people = p.locator("#audience-builders");
    if (/\$\d/.test(await companies.innerText())) throw new Error("companies see a figure");
    if ((await companies.getByRole("link", { name: "Set up your company" }).getAttribute("href")) !== "/signup?as=hiring") throw new Error("setting up a company goes to the wrong place");
    await people.getByText("$0", { exact: true }).waitFor();
    await p.getByRole("navigation", { name: "Plans for" }).getByRole("link", { name: "People" }).click();
    await p.waitForTimeout(800);
    const r = await p.evaluate(() => ({ bar: document.querySelector("header nav[aria-label=Main]").getBoundingClientRect().bottom, h: document.getElementById("pricing-builders").getBoundingClientRect().top, wide: document.documentElement.scrollWidth > innerWidth }));
    if (r.h < r.bar) throw new Error(`the People heading is under the bar (${JSON.stringify(r)})`);
    if (r.wide) throw new Error("/pricing scrolls sideways");
  }, p);

  await step("schools are gone: the old addresses go home, and the public pages don't mention them", async () => {
    for (const path of ["/schools", "/request-school", "/showcase/demo.edu", "/plan", "/plan/an-old-emailed-link"]) { await go(page, path); if (new URL(page.url()).pathname !== "/") throw new Error(`${path} went to ${page.url()}`); }
    for (const path of ["/", "/companies", "/pricing", "/engineers", "/for/clubs"]) { await go(page, path); if (/for schools|your campus|school or department/i.test(await page.locator("body").innerText())) throw new Error(`${path} still talks to schools`); }
  }, page);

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
  // theme toggle is saved and wins. The landing page and /pricing follow that choice.
  await step("light by default, even on a dark device; dark once picked, on the landing page and /pricing", async () => {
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
      await ctx.close();
    }
    for (let i = 0; i < 4; i++) if (look["first visit"][i] === look["picked dark"][i]) throw new Error(`part ${i} looks the same in both themes: ${look["first visit"][i]}`);
    if (look["first visit"][0] !== "rgb(246, 240, 234)") throw new Error(`a first visit on a dark device isn't light: ${look["first visit"][0]}`);
    if (look["first visit"][3] !== "rgb(247, 247, 245)") throw new Error(`/pricing doesn't start light: ${look["first visit"][3]}`);
  }, page);

  await step("the homepage and short marketing pages end at the footer in light and dark mode", async () => {
    for (const [theme, viewport] of [["light", { width: 1440, height: 950 }], ["dark", { width: 390, height: 844 }]]) {
      const ctx = await b.newContext({ viewport, reducedMotion: "reduce" });
      try {
        await ctx.addInitScript((t) => localStorage.setItem("forge-theme", t), theme);
        const p = await ctx.newPage();
        for (const route of ["/", "/book"]) {
          await go(p, route);
          await p.locator("footer").getByRole("link", { name: "Back to top" }).waitFor();
          const result = await p.evaluate(() => {
            const root = document.documentElement;
            const footer = document.querySelector("footer");
            const footerEnd = footer.getBoundingClientRect().bottom + scrollY;
            return {
              gap: root.scrollHeight - footerEnd,
              canvas: getComputedStyle(root).backgroundColor,
              // The footer stands on the page's own ground, so the ground has to match what shows past the end.
              ink: getComputedStyle(footer.closest(".bw")).backgroundColor,
              topTargets: document.querySelectorAll("#site-top").length,
            };
          });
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
    await still.locator("#top").getByRole("button", { name: "Has she run a budget?" }).click();
    await still.locator("#top").getByText("Nothing signed shows that yet.").waitFor({ timeout: 3000 });
    await still.locator("#start-build").fill("Ran 40 compression tests on printed lattices");
    await still.locator("#finale").getByText(/That’s your first piece/).waitFor({ timeout: 3000 });
    if (reducedErrors.length) throw new Error(reducedErrors[0]);
  }, still);

  await step("reduced motion: /pricing and /plus don't lock, and every plan sits side by side with its button", async () => {
    await still.goto(BASE + "/pricing", { waitUntil: "networkidle" });
    if (await still.locator("[data-pinned], [role=tab]").count()) throw new Error("/pricing still locks with reduced motion");
    for (const label of ["Set up your company", "Book a pilot", "Sponsor a chapter", "Start your record", "See Plus", "Bring your club"]) await still.locator("main").getByRole("link", { name: label }).first().waitFor({ timeout: 5000 });
    await still.goto(BASE + "/plus", { waitUntil: "networkidle" });
    if (await still.evaluate(() => getComputedStyle(document.querySelector(".scene-plus .scene-pin")).position === "sticky")) throw new Error("/plus still locks with reduced motion");
  }, still);

  await step("the pages raised no errors", async () => { if (page.errs.length) throw new Error(page.errs[0]); }, page);

  await b.close();
  summary();
})();

