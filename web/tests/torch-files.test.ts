import assert from "node:assert/strict";
import test from "node:test";
import { deflateSync } from "node:zlib";
import { LIMITS, fileName, looksReadable, pdfPages, pickFiles, typeOf, withFiles } from "../src/lib/torch/files";

// What Torch opens (lib/torch/files.ts): only real photos and PDFs, within the limits, and a clear list of the rest.

const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]);
const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(40)]);
const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP"), Buffer.alloc(40)]);
const pdf = (pages: number, extra = "") => Buffer.from(`%PDF-1.4\n<</Type /Pages /Count ${pages}>>\n${"<</Type /Page /Parent 1 0 R>>\n".repeat(pages)}${extra}%%EOF`, "latin1");
const packed = (pages: number) => {
  const z = deflateSync(Buffer.from("<</Type/Pages>>" + "<</Type/Page/Parent 1 0 R>>".repeat(pages)));
  return Buffer.concat([Buffer.from(`%PDF-1.5\n5 0 obj\n<</Type/ObjStm/N 5/First 30/Filter/FlateDecode/Length ${z.length}>>stream\r\n`, "latin1"), z, Buffer.from("\r\nendstream\nendobj\n%%EOF")]);
};

test("a file is what its first bytes say, not its name", () => {
  assert.equal(typeOf(png), "image/png");
  assert.equal(typeOf(jpg), "image/jpeg");
  assert.equal(typeOf(webp), "image/webp");
  assert.equal(typeOf(pdf(1)), "application/pdf");
  assert.equal(typeOf(Buffer.from("MZ this is a program, not a photo")), null);
  assert.equal(typeOf(Buffer.from("x")), null);
});

test("pages are counted in old and new PDFs, and a locked one can't be opened", () => {
  assert.equal(pdfPages(pdf(3)), 3);
  assert.equal(pdfPages(packed(12)), 12);
  assert.equal(pdfPages(pdf(3, "<</Encrypt 9 0 R>>")), 0);
  assert.equal(pdfPages(Buffer.from("%PDF-1.7 nothing here")), 0);
});

test("only what fits is sent, and the rest is named", () => {
  const big = Buffer.concat([jpg, Buffer.alloc(LIMITS.photo)]);
  const r = pickFiles([
    { id: "a", name: "crack.png", bytes: png }, { id: "b", name: "report.pdf", bytes: packed(4) },
    { id: "c", name: "part.step", bytes: Buffer.from("ISO-10303-21; HEADER;") }, { id: "d", name: "huge.jpg", bytes: big },
    { id: "e", name: "book.pdf", bytes: pdf(LIMITS.pages + 1) }, { id: "f", name: "gone.png", bytes: null },
  ]);
  assert.deepEqual(r.open.map((f) => f.name), ["crack.png", "report.pdf"]);
  assert.deepEqual(r.missed, ["part.step", "huge.jpg", "book.pdf", "gone.png"]);
});

test("everything together stays under one request's size", () => {
  const six = Buffer.concat([jpg, Buffer.alloc(6 * 1024 * 1024)]);
  const r = pickFiles(["1", "2", "3", "4"].map((n) => ({ id: n, name: `${n}.jpg`, bytes: six })));
  assert.equal(r.open.length, 2);
  assert.deepEqual(r.missed, ["3.jpg", "4.jpg"]);
});

test("each file goes with its id, and what they wrote comes last", () => {
  const { open } = pickFiles([{ id: "a", name: 'crack".png', bytes: png }, { id: "b", name: "report.pdf", bytes: pdf(1) }]);
  const m = withFiles(open, "their words");
  assert.deepEqual(m.map((x) => x.type), ["text", "image", "text", "document", "text"]);
  assert.ok(m[0].type === "text" && m[0].text === 'Shared file, artifact id "a", named "crack.png":');
  const last = m[4];
  assert.ok(last.type === "text" && last.text === "their words");
});

test("the sharing screen promises only what Torch will try", () => {
  assert.ok(looksReadable("a.webp", "image/webp", 1000));
  assert.ok(looksReadable("a.pdf", "application/octet-stream", 1000));
  assert.ok(!looksReadable("a.heic", "image/heic", 1000));
  assert.ok(!looksReadable("a.step", "application/octet-stream", 1000));
  assert.ok(!looksReadable("a.pdf", "application/pdf", LIMITS.pdf + 1));
  assert.equal(fileName("torch/x/11111111-2222-3333-4444-555555555555-my part.pdf"), "my part.pdf");
});
