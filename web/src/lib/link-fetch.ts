import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import { request } from "node:https";
import { BlockList, isIP } from "node:net";
import { cleanTitle } from "@/lib/proof-check";
import { hostOf, howMuch, linkIn, pageWords, wordsUrl, type Glance } from "@/lib/link-read";

// Asking for a page a member pasted, from our server. The address is theirs to choose, so it could name a
// machine only our server can reach. What keeps that shut:
// - https on the usual port only, a real host name, never a bare IP address;
// - the name is looked up once and the connection goes to exactly the addresses that were checked
//   (`lookup` below), so a name can't answer "public" to the check and "private" to the connection;
// - every address must be public, and every redirect goes through the same check;
// - no cookies or keys are sent, and time, size and redirects are all capped.
// What comes back is words for Torch to read, never instructions (lib/copilot.ts says so to Torch), and
// nothing is saved until the member confirms a card.

const MAX_BYTES = 600_000;
const MAX_REDIRECTS = 4;
const DEADLINE_MS = 9000;

const closedNets = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const) closedNets.addSubnet(net, bits, "ipv4");
// For IPv6, only today's public range (2000::/3) is open, less the parts of it that wrap or stand in for others.
const openV6 = new BlockList();
openV6.addSubnet("2000::", 3, "ipv6");
const closedV6 = new BlockList();
for (const [net, bits] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]] as const) closedV6.addSubnet(net, bits, "ipv6");

/** Is this an address anyone on the internet could reach? */
export function isPublicAddress(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) return !closedNets.check(ip, "ipv4");
  if (v === 6) return openV6.check(ip, "ipv6") && !closedV6.check(ip, "ipv6");
  return false;
}

/** May this link be asked for at all, before its name is looked up? */
export function mayAsk(url: string): boolean {
  let u: URL;
  try { u = new URL(url); } catch { return false; }
  const host = u.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
  return u.protocol === "https:" && !u.username && !u.password && !u.port && !isIP(host) && host.includes(".") && !/\.(local|localhost|internal|intranet|lan|home|corp|test|example|invalid|onion|arpa)$/.test(host);
}

type Lookup = (host: string, cb: (err: Error | null, all: LookupAddress[]) => void) => void;
const systemLookup: Lookup = (host, cb) => dnsLookup(host, { all: true }, (e, all) => cb(e, all ?? []));

/** The addresses to connect to, or an error: one address that isn't public refuses the whole name. */
export function checkedLookup(look: Lookup = systemLookup) {
  return (host: string, opts: { all?: boolean }, cb: (err: Error | null, address: string | LookupAddress[], family?: number) => void) => {
    look(host, (err, all) => {
      if (err || !all.length) return cb(err ?? new Error("no address"), []);
      if (!all.every((a) => isPublicAddress(a.address))) return cb(new Error("not a public address"), []);
      if (opts.all) cb(null, all); else cb(null, all[0].address, all[0].family);
    });
  };
}

type Answer = { status: number; type: string; location: string; body: string; bytes?: Buffer };

const WORDS = /^(text\/|application\/(json|xhtml))/, PICTURE = /^image\/(png|jpeg|webp|gif)\b/;
function get(url: string, signal: AbortSignal, want = WORDS, most = MAX_BYTES): Promise<Answer> {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const req = request({
      host: u.hostname, servername: u.hostname, path: `${u.pathname}${u.search}`, agent: false, signal, lookup: checkedLookup() as never,
      headers: { host: u.hostname, "user-agent": "Mozilla/5.0 (compatible; BrazeworkLinkReader/1.0; +https://brazework.com)", accept: "text/html,application/xhtml+xml,text/plain;q=0.9,application/json;q=0.8", "accept-language": "en", "accept-encoding": "identity" },
    }, (res) => {
      const status = res.statusCode ?? 0;
      const type = String(res.headers["content-type"] ?? "").toLowerCase();
      const location = String(res.headers.location ?? "");
      const chunks: Buffer[] = [];
      let size = 0;
      const end = () => resolve({ status, type, location, body: want === WORDS ? Buffer.concat(chunks).toString("utf8") : "", ...(want !== WORDS && { bytes: Buffer.concat(chunks) }) });
      // Only words are worth reading: a redirect or a photo is answered by its headers.
      if (status !== 200 || !want.test(type)) { res.destroy(); return end(); }
      res.on("data", (c: Buffer) => { size += c.length; chunks.push(c); if (size > most) { res.destroy(); if (want === WORDS) end(); else reject(new Error("too big")); } });
      res.on("end", end);
      res.on("error", (e) => (chunks.length ? end() : reject(e)));
    });
    req.on("error", reject);
    req.end();
  });
}

export type LinkWords = { glance: Glance; page?: { title: string; description?: string; author?: string; published?: string; text?: string; image?: string } };

const SIGN_IN = /(^|\.)(accounts\.google\.com|login\.microsoftonline\.com)$/;
const SIGN_IN_PATH = /\/(login|signin|sign-in|authwall|accounts\/login)(\/|$|\?)/i;

/** Read a page for Torch. Never throws: a page it can't read comes back saying why. */
export async function readLink(raw: string, ask: (url: string, signal: AbortSignal) => Promise<Answer> = get): Promise<LinkWords> {
  const url = linkIn(raw);
  const host = hostOf(url);
  const shut = (closed: string, title = "", kind: Glance["kind"] = "page"): LinkWords => ({ glance: { kind, host: host || "That link", ...(url && { url }), title, read: "", closed } });
  if (!url || !mayAsk(url)) return shut("That address isn't one Torch can open.");
  const words = wordsUrl(url);
  const signal = AbortSignal.timeout(DEADLINE_MS);
  try {
    let at = words.ask, a = await ask(at, signal);
    for (let hop = 0; a.status >= 300 && a.status < 400 && a.location; hop++) {
      const next = new URL(a.location, at);
      if (SIGN_IN.test(next.hostname) || SIGN_IN_PATH.test(next.pathname)) return shut("It asks for a sign-in, so Torch can't open it.", "", words.kind);
      if (next.protocol === "http:") next.protocol = "https:";
      if (hop >= MAX_REDIRECTS || !mayAsk(next.toString())) return shut("It sends visitors somewhere Torch can't follow.", "", words.kind);
      at = next.toString();
      a = await ask(at, signal);
    }
    if (a.status === 401 || a.status === 403 || a.status === 999) return shut("It's private, or it doesn't let other sites read it.", "", words.kind);
    if (a.status === 404 || a.status === 410) return shut("There's no page at that address, or it's private.", "", words.kind);
    if (a.status !== 200) return shut("The page didn't answer.", "", words.kind);
    if (words.oembed) {
      const j = JSON.parse(a.body) as { title?: unknown; author_name?: unknown };
      const title = typeof j.title === "string" ? cleanTitle(j.title) : "";
      if (!title) return shut("Torch couldn't find its title.", "", words.kind);
      return { glance: { kind: "video", host, url, title, read: "Title only" }, page: { title, ...(typeof j.author_name === "string" && { author: j.author_name.slice(0, 80) }) } };
    }
    if (!/^(text\/|application\/(json|xhtml))/.test(a.type)) {
      const name = decodeURIComponent(new URL(at).pathname.split("/").pop() ?? "").slice(0, 120);
      return { glance: { kind: "file", host, url, title: name || host, read: "File name only" }, page: { title: name || host } };
    }
    if (words.kind === "doc" || !/html/.test(a.type)) {
      const text = a.body.replace(/^\uFEFF/, "").replace(/\r/g, "").trim().slice(0, 5000);
      if (!text) return shut("It's empty.", "", words.kind);
      const title = text.split("\n")[0].replace(/^#+\s*/, "").trim().slice(0, 120) || host;
      return { glance: { kind: words.kind, host, url, title, read: howMuch(text) }, page: { title, text } };
    }
    const p = pageWords(a.body);
    const title = cleanTitle(p.title) || p.title || host;
    // A page drawn only in the browser can come back with a title and nothing else: say it was only that.
    const body = p.text || p.description;
    if (!body && !p.title) return shut("The page has no words Torch can read.", "", words.kind);
    return {
      glance: { kind: words.kind, host, url, title, read: body ? howMuch(body) : "Title only" },
      page: { title, ...(p.description && { description: p.description }), ...(p.author && { author: p.author }), ...(p.published && { published: p.published }), ...(p.text && { text: p.text }), ...(p.image && { image: p.image }) },
    };
  } catch {
    return shut("The page didn't answer.", "", words.kind);
  }
}

/** The picture a page gives for itself, or null. The same checks as the page: https, a public address at every step, capped in
 *  time and size. Only a plain picture comes back, never SVG, which can hold a script. */
export async function readPicture(page: string, image: string): Promise<{ type: string; bytes: Buffer } | null> {
  try {
    const signal = AbortSignal.timeout(DEADLINE_MS);
    let at = new URL(image, page).toString().replace(/^http:/, "https:");
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (!mayAsk(at)) return null;
      const a = await get(at, signal, PICTURE, 4_000_000);
      if (a.status >= 300 && a.status < 400 && a.location) { at = new URL(a.location, at).toString().replace(/^http:/, "https:"); continue; }
      return a.status === 200 && PICTURE.test(a.type) && a.bytes?.length ? { type: a.type.split(";")[0], bytes: a.bytes } : null;
    }
    return null;
  } catch { return null; }
}
