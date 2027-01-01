import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { test } from "node:test";
import { bodyHolds, canonical, compareSeal, publicKeys, sealBody, sealKey, signBody, type FileFacts, type SealFacts } from "../src/lib/seal";

const made = () => generateKeyPairSync("ed25519");
const b64 = (k: ReturnType<typeof made>) => (k.privateKey.export({ type: "pkcs8", format: "der" }) as Buffer).toString("base64");
const pub64 = (k: ReturnType<typeof made>) => (k.publicKey.export({ type: "spki", format: "der" }) as Buffer).toString("base64");
const facts = (): SealFacts => ({ milestone: "m1", member: "u1", title: "Held 20 bar", detail: "For ten minutes.", achieved_on: "2026-12-01", signer: { kind: "vouch", name: "Dana Ruiz", role: "manager", club: "", vouched_by: "Dana Ruiz, Test lead" }, signed_at: "2026-12-02T10:00:00.123456Z", link: "https://example.com/a",
  evidence: [{ type: "image", path: "u1/a.jpg" }, { type: "video", path: "u1/b.mp4", public: "false" }, { type: "link", url: "https://example.com/b" }] });
const files = (): Record<string, FileFacts> => ({ "u1/a.jpg": { sha256: "a".repeat(64), bytes: 10 }, "u1/b.mp4": { sha256: "b".repeat(64), bytes: 20 } });

test("the same facts always make the same text, in any order", () => {
  assert.equal(canonical({ b: 1, a: [{ d: "é", c: null }] }), canonical({ a: [{ c: null, d: "é" }], b: 1 }));
  assert.equal(canonical({ b: 1, a: undefined }), '{"b":1}');
});
test("a seal holds until one letter of it changes, and only for our key", () => {
  const a = made(), key = sealKey(b64(a))!, keys = publicKeys(key, "");
  const body = canonical(sealBody(facts(), files(), "2026-12-02T10:00:01Z")), sig = signBody(body, key);
  assert.equal(bodyHolds(body, sig, key.id, keys), true);
  assert.equal(bodyHolds(body.replace("20 bar", "21 bar"), sig, key.id, keys), false);
  const other = sealKey(b64(made()))!;
  assert.equal(bodyHolds(body, signBody(body, other), key.id, keys), false);
  assert.equal(bodyHolds(body, signBody(body, other), other.id, keys), false); // a key we never published
});
test("after the key is changed, older seals still hold", () => {
  const old = made(), now = made(), k = sealKey(b64(old))!, body = "{}";
  assert.equal(bodyHolds(body, signBody(body, k), k.id, publicKeys(sealKey(b64(now)), pub64(old))), true);
  assert.equal(bodyHolds(body, signBody(body, k), k.id, publicKeys(sealKey(b64(now)), "")), false);
});
test("no key, a broken key or the wrong kind seals nothing", () => {
  assert.equal(sealKey(""), null); assert.equal(sealKey("nope"), null);
  assert.equal(sealKey((generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "der" }) as Buffer).toString("base64")), null);
});
test("unchanged reads as unchanged, and showing a private video later isn't a change", () => {
  const body = canonical(sealBody(facts(), files(), "x")), now = facts();
  now.evidence[1].public = "true"; now.evidence.reverse();
  const r = compareSeal(body, true, now, files());
  assert.equal(r.ok, true); assert.equal(r.files, 2);
});
test("it says what changed, in plain words", () => {
  const body = canonical(sealBody(facts(), files(), "x")), now = facts(), f = files();
  now.title = "Held 25 bar"; now.signer.vouched_by = "Someone Else";
  now.evidence = [now.evidence[0], now.evidence[2], { type: "link", url: "https://example.com/new" }];
  f["u1/a.jpg"] = { sha256: "c".repeat(64), bytes: 10 };
  const r = compareSeal(body, true, now, f), what = r.changes.map((c) => c.what).join("|");
  assert.equal(r.ok, false);
  assert.match(what, /What it's called/); assert.match(what, /Who signed it/); assert.match(what, /photo isn't the one that was signed/); assert.match(what, /video was taken away/); assert.match(what, /link was added/);
  assert.deepEqual(r.changes[0], { what: "What it's called", was: "Held 20 bar", now: "Held 25 bar" });
});
test("a missing file is a change; one that couldn't be read is said, not guessed", () => {
  const body = canonical(sealBody(facts(), files(), "x"));
  assert.match(compareSeal(body, true, facts(), { ...files(), "u1/a.jpg": "gone" }).changes[0].what, /no longer there/);
  const r = compareSeal(body, true, facts(), { ...files(), "u1/a.jpg": "unread" });
  assert.equal(r.ok, true); assert.equal(r.unread, 1); assert.equal(r.files, 1);
});
test("a seal that isn't ours is never fine, and nothing private is written in it", () => {
  const body = canonical(sealBody(facts(), files(), "x"));
  assert.equal(compareSeal(body, false, facts(), files()).ok, false);
  for (const x of ["u1/a.jpg", "u1/b.mp4", "example.com"]) assert.ok(!body.includes(x), x);
});
