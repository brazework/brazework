// A pilot request reaches the founders (Linear BRA-52): who asked, for what, with Reply-To set to them,
// and saving the request never depends on the email. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Email, EmailProvider } from "@/lib/email";
import { buildSalesAlert, notifySales, SALES_ALERT_TO } from "@/lib/sales-alert";

const ask = { what: "A pilot for my school", org: "University of Hartford, ME", name: "Dana Ruiz", email: "druiz@hartford.edu", role: "Capstone professor", source: "the pilot form on brazework.com" };

function capture(ok = true): EmailProvider & { sent: Email[] } {
  const sent: Email[] = [];
  return { name: "test", enabled: true, sent, async send(e) { sent.push(e); return ok ? { ok: true, id: "em_1" } : { ok: false, reason: "error", message: "Domain not verified" }; } };
}

test("the email says who asked, for what, and where it came from", () => {
  const m = buildSalesAlert(ask);
  assert.equal(m.subject, "A pilot for my school: University of Hartford, ME");
  assert.match(m.text, /Dana Ruiz asked for "A pilot for my school" for University of Hartford, ME\./);
  assert.match(m.text, /Who: Dana Ruiz, Capstone professor/);
  assert.match(m.text, /Email: druiz@hartford\.edu/);
  assert.match(m.text, /From: the pilot form on brazework\.com/);
  assert.match(m.html, /<b>Dana Ruiz<\/b>/);
});

test("a typed newline can't add a header or a fake row, and HTML is escaped", () => {
  const m = buildSalesAlert({ ...ask, org: "Evil U\nBcc: x@y.z", name: "<script>alert(1)</script>", note: "line one\n<b>two</b>" });
  assert.doesNotMatch(m.subject, /\n/);
  assert.doesNotMatch(m.text, /^Bcc:/m);
  assert.doesNotMatch(m.html, /<script>/);
  assert.match(m.html, /&lt;b&gt;two&lt;\/b&gt;/);
  assert.match(m.text, /Their note:\nline one\n<b>two<\/b>/);
});

test("it goes to the founders' group, with Reply-To set to the person who asked", async () => {
  const p = capture();
  assert.equal(await notifySales(ask, {}, p), true);
  assert.equal(p.sent.length, 1);
  assert.equal(p.sent[0].to, SALES_ALERT_TO);
  assert.equal(p.sent[0].replyTo, "druiz@hartford.edu");
});

test("SALES_ALERT_TO sends it somewhere else", async () => {
  const p = capture();
  await notifySales(ask, { SALES_ALERT_TO: "josh@forge.test" }, p);
  assert.equal(p.sent[0].to, "josh@forge.test");
});

test("with email off, or a failed send, nothing throws", async () => {
  const off: EmailProvider = { name: "off", enabled: false, async send() { throw new Error("must not send"); } };
  assert.equal(await notifySales(ask, {}, off), false);
  const errors = console.error;
  console.error = () => {};
  try {
    assert.equal(await notifySales(ask, {}, capture(false)), false);
    const boom: EmailProvider = { name: "boom", enabled: true, async send() { throw new Error("network"); } };
    assert.equal(await notifySales(ask, {}, boom), false);
  } finally { console.error = errors; }
});

test("one alert per address a day; past the hourly or daily cap, one warning as the flood starts, then nothing", async () => {
  const { alertDecision, HOURLY_CAP, DAILY_CAP } = await import("@/lib/sales-alert");
  assert.equal(alertDecision({ sameEmailToday: 1, lastHour: 1, lastDay: 1 }), "send");
  assert.equal(alertDecision({ sameEmailToday: 2, lastHour: 2, lastDay: 2 }), "repeat");
  assert.equal(alertDecision({ sameEmailToday: 1, lastHour: HOURLY_CAP, lastDay: DAILY_CAP }), "send");
  assert.equal(alertDecision({ sameEmailToday: 1, lastHour: HOURLY_CAP + 1, lastDay: HOURLY_CAP + 1 }), "flood-start");
  assert.equal(alertDecision({ sameEmailToday: 1, lastHour: HOURLY_CAP + 2, lastDay: DAILY_CAP + 5 }), "flood");
  // A slow, steady flood (new addresses, under the hourly cap) still stops at the daily cap.
  assert.equal(alertDecision({ sameEmailToday: 1, lastHour: 3, lastDay: DAILY_CAP + 1 }), "flood-start");
  assert.equal(alertDecision({ sameEmailToday: 1, lastHour: 3, lastDay: DAILY_CAP + 2 }), "flood");
  // A steady trickle that always reads HOURLY_CAP + 1 in the rolling hour warns once, not on every request.
  assert.equal(alertDecision({ sameEmailToday: 1, lastHour: HOURLY_CAP + 1, lastDay: 200 }), "flood");
});

test("the honeypot: a filled-in hidden field is a bot; empty or missing is a person", async () => {
  const { isBot } = await import("@/lib/sales-alert");
  const f = (w?: string) => { const d = new FormData(); d.set("name", "X"); if (w !== undefined) d.set("website", w); return d; };
  assert.equal(isBot(f()), false);
  assert.equal(isBot(f("")), false);
  assert.equal(isBot(f("http://spam.example")), true);
});

test("if Resend refuses the Reply-To, the alert goes once more without it", async () => {
  const sent: Email[] = [];
  const p: EmailProvider = { name: "picky", enabled: true, async send(e) { sent.push(e); return e.replyTo ? { ok: false, reason: "error", message: "Invalid reply_to" } : { ok: true, id: "em_3" }; } };
  const errors = console.error;
  console.error = () => {};
  try { assert.equal(await notifySales(ask, {}, p), true); } finally { console.error = errors; }
  assert.equal(sent.length, 2);
  assert.equal(sent[1].replyTo, undefined);
});

test("with no Reply-To, a failed send isn't sent twice", async () => {
  const p = capture(false);
  const errors = console.error;
  console.error = () => {};
  try { assert.equal(await notifySales({ ...ask, email: "" }, {}, p), false); } finally { console.error = errors; }
  assert.equal(p.sent.length, 1);
});
