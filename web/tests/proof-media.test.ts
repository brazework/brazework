// Photos and videos as evidence: only the member's own files are saved, and only what the signer could
// see is shown as a picture. Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { mediaUrl } from "@/lib/media";
import { MAX_PROOF_MEDIA, attachedLine, parseProofMedia, savedMedia, splitProof, usedMedia, wireMedia } from "@/lib/proof-media";

const me = "11111111-2222-3333-4444-555555555555";

test("the form's photos and videos: own folder, right kind, once each", () => {
  const good = [{ type: "video", path: `${me}/run.mp4`, poster: `${me}/run.webp` }, { type: "image", path: `${me}/arm.webp` }];
  assert.deepEqual(parseProofMedia(JSON.stringify([...good, good[1]]), me), good);
  const bad = [{ type: "image", path: "someone-else/arm.webp" }, { type: "image", path: `${me}/../x.webp` }, { type: "image", path: `${me}/run.mp4` }, { type: "file", path: `${me}/a.pdf` }, null, "x"];
  assert.deepEqual(parseProofMedia(JSON.stringify(bad), me), []);
  assert.deepEqual(parseProofMedia(JSON.stringify([{ ...good[0], poster: "someone-else/p.webp" }]), me), [{ type: "video", path: `${me}/run.mp4` }], "another person's cover is dropped");
  for (const raw of ["not json", "{}", undefined, ""]) assert.deepEqual(parseProofMedia(raw, me), []);
  assert.equal(parseProofMedia(JSON.stringify(Array.from({ length: 9 }, (_, i) => ({ type: "image", path: `${me}/${i}.png` }))), me).length, MAX_PROOF_MEDIA);
});

test("photos and videos are shown, links stay links, and later additions never pass as what was signed", () => {
  const photo = mediaUrl(`${me}/setup.webp`), late = mediaUrl(`${me}/late.webp`);
  const { media, links } = splitProof(
    [{ type: "video", path: `${me}/run.mp4`, poster: `${me}/run.webp` }, { type: "link", url: "https://example.com/data.csv" }],
    [{ url: photo }, { url: "https://example.com/data.csv" }, { url: late, after_signing: true }]);
  assert.deepEqual(media, [{ type: "video", url: mediaUrl(`${me}/run.mp4`), poster: mediaUrl(`${me}/run.webp`) }, { type: "image", url: photo }]);
  assert.deepEqual(links.map((l) => l.url), ["https://example.com/data.csv", late]);
});

test("Torch is told what's attached and that it hasn't seen it", () => {
  const line = attachedLine([{ type: "image", path: "a/1.png" }, { type: "image", path: "a/2.png" }, { type: "video", path: "a/3.mp4" }]);
  assert.match(line, /2 photos and 1 video/);
  assert.match(line, /haven't seen them/);
  assert.equal(attachedLine([]), "");
  assert.deepEqual(wireMedia([]), {});
  assert.equal(usedMedia({ state: "confirmed", kind: "signature" }), true);
  assert.equal(usedMedia({ state: "failed", kind: "signature" }) || usedMedia({ state: "confirmed", kind: "post" }), false);
});

test("a video uploaded now is marked to show publicly; a request can't set or drop the mark itself", () => {
  const sent = parseProofMedia(JSON.stringify([{ type: "video", path: `${me}/run.mp4`, public: false }, { type: "image", path: `${me}/arm.webp` }]), me);
  assert.deepEqual(savedMedia(sent), [{ type: "video", path: `${me}/run.mp4`, public: true }, { type: "image", path: `${me}/arm.webp` }]);
});
