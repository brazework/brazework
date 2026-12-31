// A stand-in for Stripe on this computer, so buying Plus can be clicked through with no account and no money (local only; the
// app refuses STRIPE_API_BASE in production). Run: PORT=3190 APP=http://localhost:3180 WHSEC=whsec_local node e2e/stripe-standin.cjs
// It answers the few calls lib/billing.ts makes and sends the app signed events, as Stripe does. It isn't Stripe: a run in
// Stripe's own test mode is still needed before Plus is sold.
const http = require("http"), { createHmac, randomBytes } = require("crypto");
const PORT = +(process.env.PORT || 3190), APP = process.env.APP || "http://localhost:3180", WHSEC = process.env.WHSEC || "whsec_local";
const sessions = {}, subs = {}, id = (p) => `${p}_${randomBytes(9).toString("hex")}`, now = () => Math.floor(Date.now() / 1000);
const nest = (body) => { const o = {}; for (const [k, v] of new URLSearchParams(body)) { const parts = k.replace(/\]/g, "").split("["); let at = o; parts.forEach((p, i) => { at = i === parts.length - 1 ? (at[p] = v, at) : (at[p] ??= {}); }); } return o; };
async function tell(type, object) {
  const body = JSON.stringify({ id: id("evt"), type, data: { object } }), t = now(), v1 = createHmac("sha256", WHSEC).update(`${t}.${body}`).digest("hex");
  const r = await fetch(`${APP}/api/billing/webhook`, { method: "POST", body, headers: { "stripe-signature": `t=${t},v1=${v1}` } }).catch((e) => ({ status: e.message, text: async () => "" }));
  console.log(type, r.status, await r.text());
}
const inv = (s) => ({ id: id("in"), parent: { subscription_details: { subscription: s.id } } });
const page = (title, inner) => `<!doctype html><meta name=viewport content="width=device-width"><title>${title}</title><style>body{font:17px/1.5 system-ui;max-width:30rem;margin:12vh auto;padding:0 1.5rem;color:#1d1a16;background:#f3f1ed}button{display:block;width:100%;min-height:3rem;margin:.6rem 0;border:1px solid #bbb;border-radius:2rem;background:#fff;font:inherit;font-weight:600;cursor:pointer}button.go{background:#111;color:#fff}small{color:#666}</style><p><small>A stand-in for Stripe, on this computer only. No money moves.</small></p><h1>${title}</h1>${inner}`;
const form = (action, label, go) => `<form method=post action="${action}"><button class="${go ? "go" : ""}">${label}</button></form>`;
const esc = (x) => String(x).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
http.createServer((req, res) => {
  let body = ""; req.on("data", (d) => (body += d)); req.on("end", async () => {
    const u = new URL(req.url, "http://x"), p = u.pathname, json = (x, s = 200) => { res.writeHead(s, { "content-type": "application/json" }); res.end(JSON.stringify(x)); };
    const html = (x) => { res.writeHead(200, { "content-type": "text/html" }); res.end(x); }, to = (x) => { res.writeHead(303, { location: x }); res.end(); };
    let m;
    if (p.startsWith("/v1/") && !/^Bearer (sk|rk)_test_/.test(req.headers.authorization || "")) return json({ error: { message: "Bad key." } }, 401);
    if (p === "/v1/checkout/sessions" && req.method === "POST") { const f = nest(body), s = { id: id("cs_test"), object: "checkout.session", status: "open", payment_status: "unpaid", ...f }; s.url = `http://localhost:${PORT}/pay/${s.id}`; sessions[s.id] = s; return json(s); }
    if ((m = p.match(/^\/v1\/checkout\/sessions\/(\w+)$/))) return sessions[m[1]] ? json(sessions[m[1]]) : json({ error: { message: "No such session." } }, 404);
    if ((m = p.match(/^\/v1\/subscriptions\/(\w+)$/))) { const s = subs[m[1]]; if (!s) return json({ error: { message: "No such subscription." } }, 404); if (req.method === "DELETE") { s.status = "canceled"; json(s); return tell("customer.subscription.deleted", s); } return json(s); }
    if (p === "/v1/billing_portal/sessions") { const f = nest(body); return json({ url: `http://localhost:${PORT}/portal/${f.customer}?back=${encodeURIComponent(f.return_url)}` }); }
    if ((m = p.match(/^\/pay\/(\w+)$/)) && sessions[m[1]]) { const s = sessions[m[1]], year = /year|annual/.test(s.line_items[0].price); return html(page(year ? "Plus, $96 a year" : "Plus, $12 a month", form(`/paid/${s.id}`, "Pay with a test card", true) + form(`/declined/${s.id}`, "Try a card that's declined") + `<p><a href="${esc(s.cancel_url)}">Go back</a></p>`)); }
    if ((m = p.match(/^\/declined\/(\w+)$/))) return html(page("Your card was declined", "<p>Nothing was charged.</p>" + `<p><a href="/pay/${m[1]}">Try another card</a></p>`));
    if ((m = p.match(/^\/paid\/(\w+)$/)) && sessions[m[1]]) {
      const s = sessions[m[1]], year = /year|annual/.test(s.line_items[0].price), cus = s.customer || id("cus");
      if (s.status === "complete") return to(s.success_url.replace("{CHECKOUT_SESSION_ID}", s.id));
      const sub = { id: id("sub"), status: "active", customer: cus, cancel_at_period_end: false, cancel_at: null, metadata: s.subscription_data.metadata, items: { data: [{ current_period_end: now() + (year ? 365 : 30) * 86400, price: { unit_amount: year ? 9600 : 1200, recurring: { interval: year ? "year" : "month" } } }] } };
      subs[sub.id] = sub; Object.assign(s, { status: "complete", payment_status: "paid", subscription: sub.id, customer: cus });
      if (u.searchParams.get("late") === null) await tell("checkout.session.completed", s);
      return to(s.success_url.replace("{CHECKOUT_SESSION_ID}", s.id));
    }
    if ((m = p.match(/^\/portal\/(\w+)$/))) { const s = Object.values(subs).filter((x) => x.customer === m[1]).pop(), back = u.searchParams.get("back") || APP; if (!s) return html(page("No plan here", "")); const q = `?back=${encodeURIComponent(back)}`;
      return html(page("Your Plus plan", `<p>Status: <b>${s.status}</b>${s.cancel_at_period_end ? ", ends at the end of this period" : ""}</p>` + (s.status === "canceled" ? "" : s.cancel_at_period_end ? form(`/do/keep/${s.id}${q}`, "Keep my plan", true) : form(`/do/cancel/${s.id}${q}`, "Cancel plan")) + form(`/do/card/${s.id}${q}`, "Use a new card") + `<p><a href="${esc(back)}">Back to Brazework</a></p><hr><p><small>To try what Stripe does by itself:</small></p>` + form(`/do/fail/${s.id}${q}`, "The next payment fails") + form(`/do/end/${s.id}${q}`, "The plan runs out") + form(`/do/refund/${s.id}${q}`, "We refund it"))); }
    if ((m = p.match(/^\/do\/(\w+)\/(\w+)$/)) && subs[m[2]]) {
      const s = subs[m[2]], what = m[1];
      if (what === "cancel") { s.cancel_at_period_end = true; await tell("customer.subscription.updated", s); }
      if (what === "keep") { s.cancel_at_period_end = false; await tell("customer.subscription.updated", s); }
      if (what === "fail") { s.status = "past_due"; await tell("invoice.payment_failed", inv(s)); }
      if (what === "card") { s.status = "active"; await tell("invoice.paid", inv(s)); }
      if (what === "end") { s.status = "canceled"; await tell("customer.subscription.deleted", s); }
      if (what === "refund") await tell("charge.refunded", { id: id("ch"), customer: s.customer, refunded: true });
      return to(`/portal/${s.customer}?back=${encodeURIComponent(u.searchParams.get("back") || APP)}`);
    }
    if (p === "/state") return json({ sessions, subs });
    json({ error: { message: "The stand-in doesn't know that." } }, 404);
  });
}).listen(PORT, () => console.log("stand-in for Stripe on", PORT));
