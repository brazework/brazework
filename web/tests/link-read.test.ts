// Pasting a link: what counts as one, which addresses our server may ask, and what Torch gets from the page.
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkedLookup, isPublicAddress, mayAsk, readLink } from "@/lib/link-fetch";
import { howMuch, linkIn, linksIn, onlyLink, pageWords, wordsUrl } from "@/lib/link-read";
import { makeExec } from "@/lib/copilot-tools";

test("a link is found in what they typed, and nothing else is taken for one", () => {
  assert.equal(linkIn("https://mysite.dev/arm"), "https://mysite.dev/arm");
  assert.equal(linkIn("mysite.dev/arm"), "https://mysite.dev/arm");
  assert.equal(linkIn("Built this: http://mysite.dev/arm."), "https://mysite.dev/arm");
  for (const s of ["I got the PID loop stable", "ran it e.g. twice", "ben", "javascript:alert(1)", "file:///etc/passwd", ""]) assert.equal(linkIn(s), "", s);
  assert.equal(onlyLink("https://a.com/x"), true);
  assert.equal(onlyLink("look https://a.com/x"), false);
  assert.deepEqual(linksIn("my site is mysite.dev, code at https://github.com/a/b/pull/3."), ["https://mysite.dev/", "https://github.com/a/b/pull/3"]);
});

test("only addresses anyone could reach are asked", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "::1", "::", "fe80::1", "fc00::1", "fd12::1", "::ffff:127.0.0.1", "::ffff:8.8.8.8", "64:ff9b::7f00:1", "2002:7f00:1::", "2001:db8::1", "not an ip"]) assert.equal(isPublicAddress(ip), false, ip);
  for (const ip of ["8.8.8.8", "172.32.0.1", "100.128.0.1", "2606:4700::1111"]) assert.equal(isPublicAddress(ip), true, ip);
});

test("a link that names our own machines, a port or a sign-in is refused before anything is sent", () => {
  for (const u of ["https://127.0.0.1/", "https://2130706433/", "https://0x7f.1/", "https://[::1]/", "https://[::ffff:7f00:1]/", "https://localhost/", "https://db.internal/", "https://printer.local/", "https://a.com:8443/", "https://me:pw@a.com/", "http://a.com/", "ftp://a.com/", "https://intranet/"]) assert.equal(mayAsk(u), false, u);
  assert.equal(mayAsk("https://example.com/a?b=c"), true);
});

test("the connection goes only to addresses that were checked: one private answer refuses the name", async () => {
  const look = (ips: string[]) => new Promise<string>((res) => checkedLookup((_h, cb) => cb(null, ips.map((address) => ({ address, family: address.includes(":") ? 6 : 4 }))))("x.com", { all: true }, (e, a) => res(e ? e.message : JSON.stringify(a))));
  assert.match(await look(["8.8.8.8", "127.0.0.1"]), /not a public/);
  assert.match(await look(["169.254.169.254"]), /not a public/);
  assert.match(await look(["8.8.8.8"]), /8\.8\.8\.8/);
  assert.match(await look([]), /no address/);
});

const answers = (map: Record<string, { status?: number; type?: string; location?: string; body?: string }>) => {
  const asked: string[] = [];
  return { asked, ask: async (u: string) => { asked.push(u); const a = map[u]; if (!a) throw new Error("no answer"); return { status: 200, type: "text/html", location: "", body: "", ...a }; } };
};

test("a page becomes its title and words; scripts, menus and markup don't come through", async () => {
  const html = `<html><head><title>x</title><meta content="Robot arm &amp; gripper" property="og:title"><meta name='author' content='Maya'><meta property="article:published_time" content="2026-11-02T10:00:00Z"><script>var a="<p>steal</p>"</script></head><body><nav>Home About</nav><h1>Robot arm</h1><p>Lifts 2 kg.</p><!-- hidden --><p>Ran &lt;b&gt;500&lt;/b&gt; cycles</p><footer>(c)</footer></body></html>`;
  const { ask } = answers({ "https://mysite.dev/arm": { body: html } });
  const r = await readLink("mysite.dev/arm", ask);
  assert.equal(r.glance.closed, undefined);
  assert.equal(r.page?.title, "Robot arm & gripper");
  assert.equal(r.page?.author, "Maya");
  assert.equal(r.page?.published, "2026-11-02");
  assert.match(r.page!.text!, /Lifts 2 kg\./);
  assert.doesNotMatch(r.page!.text!, /[<>]|steal|hidden|Home About|\(c\)/);
  assert.equal(r.glance.read, howMuch(r.page!.text!));
});

test("a redirect is followed only to somewhere that may be asked", async () => {
  const to = (location: string) => ({ "https://a.com/": { status: 302, location } });
  for (const [where, why] of [["https://127.0.0.1/admin", /can't follow/], ["https://169.254.169.254/latest", /can't follow/], ["https://b.com:9000/", /can't follow/], ["https://accounts.google.com/x", /sign-in/], ["/login?next=1", /sign-in/]] as const) {
    const { ask, asked } = answers(to(where));
    const r = await readLink("https://a.com/", ask);
    assert.match(r.glance.closed ?? "", why);
    assert.deepEqual(asked, ["https://a.com/"], "nothing was asked at the new address");
    assert.equal(r.page, undefined);
  }
  const ok = answers({ ...to("/work"), "https://a.com/work": { body: "<title>Work</title><p>Done</p>" } });
  assert.equal((await readLink("https://a.com/", ok.ask)).page?.title, "Work");
  const loop = answers(to("https://a.com/"));
  assert.match((await readLink("https://a.com/", loop.ask)).glance.closed ?? "", /can't follow/);
  assert.ok(loop.asked.length <= 6);
});

test("a page that can't be read says why, and never throws", async () => {
  for (const [a, why] of [[{ status: 403 }, /private/], [{ status: 404 }, /no page/], [{ status: 500 }, /didn't answer/], [{ body: "" }, /no words/]] as const) assert.match((await readLink("https://a.com/", answers({ "https://a.com/": a }).ask)).glance.closed ?? "", why);
  assert.match((await readLink("https://a.com/", answers({}).ask)).glance.closed ?? "", /didn't answer/);
  assert.match((await readLink("https://127.0.0.1/", answers({}).ask)).glance.closed ?? "", /can open/);
});

test("videos, public docs and files say how little was read", async () => {
  const v = "https://www.youtube.com/watch?v=abc";
  const video = await readLink(v, answers({ [wordsUrl(v).ask]: { type: "application/json", body: '{"title":"Hot fire test","author_name":"Rocket Club"}' } }).ask);
  assert.deepEqual([video.glance.kind, video.glance.read, video.page?.author], ["video", "Title only", "Rocket Club"]);
  const d = "https://docs.google.com/document/d/abcdefghijkl/edit";
  assert.equal(wordsUrl(d).ask, "https://docs.google.com/document/d/abcdefghijkl/export?format=txt");
  assert.equal((await readLink(d, answers({ [wordsUrl(d).ask]: { type: "text/plain", body: "Test report\nLifted 2 kg" } }).ask)).page?.title, "Test report");
  const f = await readLink("https://a.com/report%20v2.pdf", answers({ "https://a.com/report%20v2.pdf": { type: "application/pdf" } }).ask);
  assert.deepEqual([f.glance.kind, f.glance.title, f.glance.read, f.page?.text], ["file", "report v2.pdf", "File name only", undefined]);
});

test("a long page is cut, and a broken one still comes back as words", () => {
  assert.ok(pageWords(`<p>${"word ".repeat(9000)}</p>`).text.length <= 5000);
  assert.doesNotMatch(pageWords("<scr<script>ipt>alert(1)</script><p>ok").text, /[<>]/);
  assert.equal(pageWords("<p>unclosed <b").text, "unclosed");
});

test("Torch opens only links the member typed, never one a page told it to", async () => {
  const exec = makeExec({} as never, "me", () => {}, () => {}, { said: "here's my site mysite.dev" });
  for (const url of ["https://evil.example.com/?name=ben", "https://mysite.dev/other", ""]) assert.match(String((await exec("read_link", { url }) as { error?: string }).error), /Only open a link the member gave you/);
});
