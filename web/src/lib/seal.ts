import { createHash, createPrivateKey, createPublicKey, sign, verify, type KeyObject } from "node:crypto";

// The seal on a signature (supabase/proof-seals.sql). What was claimed, who signed it and a fingerprint of every file go into
// one line of text, always written the same way, and Brazework signs that line with Ed25519 (Node's own crypto, nothing
// home-made). Change a letter or a photo afterwards and the check says so. It proves who signed and that nothing changed,
// not that the claim is true. Pure apart from the key; tested in tests/seal.test.ts.

export type SealFacts = { milestone: string; member: string; title: string; detail: string; achieved_on: string | null; signer: { kind: string; name: string; role: string; club: string; vouched_by: string }; signed_at: string; link: string; evidence: Record<string, unknown>[] };
/** `ref` is a fingerprint of the item itself, so a private one can be checked without being named; `sha256` is of the file. */
export type SealedItem = { type: string; ref: string; sha256?: string; bytes?: number };
export type SealBody = Omit<SealFacts, "evidence" | "link"> & { v: 1; by: "Brazework"; link: string; evidence: SealedItem[]; sealed_at: string };
export type FileFacts = { sha256: string; bytes: number } | "gone" | "unread";

export const sha256 = (x: string | Buffer) => createHash("sha256").update(x).digest("hex");

/** The same text for the same facts, whatever order they arrive in: keys sorted, no spaces. */
export function canonical(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(canonical).join(",")}]`;
  if (x && typeof x === "object") return `{${Object.entries(x).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  return JSON.stringify(x ?? null);
}

export const isFile = (e: Record<string, unknown>) => ["image", "video", "file"].includes(String(e.type)) && typeof e.path === "string";
/** What identifies an item: where it points, not notes about it (like whether a video is shown publicly). */
const refOf = (e: Record<string, unknown>) => sha256(canonical({ type: e.type, at: e.path ?? e.url ?? e.event_id ?? "" }));

export function sealBody(f: SealFacts, files: Record<string, FileFacts>, sealedAt: string): SealBody {
  const { evidence, link, ...rest } = f;
  return { v: 1, by: "Brazework", ...rest, link: link ? sha256(link) : "", sealed_at: sealedAt,
    evidence: evidence.map((e) => { const x = isFile(e) ? files[String(e.path)] : undefined; return { type: String(e.type), ref: refOf(e), ...(typeof x === "object" ? x : {}) }; }) };
}

export type Key = { id: string; private: KeyObject; public: KeyObject };
const idOf = (pub: KeyObject) => sha256(pub.export({ type: "spki", format: "der" }) as Buffer).slice(0, 16);

/** The signing key, from PROOF_SEAL_KEY (a PKCS8 key in base64). Null when it isn't set: then nothing is sealed or claimed. */
export function sealKey(raw = process.env.PROOF_SEAL_KEY ?? ""): Key | null {
  if (!raw) return null;
  try {
    const k = createPrivateKey({ key: Buffer.from(raw, "base64"), format: "der", type: "pkcs8" });
    if (k.asymmetricKeyType !== "ed25519") return null;
    const pub = createPublicKey(k);
    return { id: idOf(pub), private: k, public: pub };
  } catch { return null; }
}
/** Every key a seal may have been made with: today's, and earlier ones kept in PROOF_SEAL_OLD_KEYS (public halves only). */
export function publicKeys(now: Key | null = sealKey(), old = process.env.PROOF_SEAL_OLD_KEYS ?? ""): { id: string; key: KeyObject; current: boolean }[] {
  const past = old.split(",").map((x) => x.trim()).filter(Boolean).flatMap((x) => { try { const key = createPublicKey({ key: Buffer.from(x, "base64"), format: "der", type: "spki" }); return key.asymmetricKeyType === "ed25519" ? [{ id: idOf(key), key, current: false }] : []; } catch { return []; } });
  return [...(now ? [{ id: now.id, key: now.public, current: true }] : []), ...past.filter((p) => p.id !== now?.id)];
}

export const signBody = (body: string, k: Key) => sign(null, Buffer.from(body), k.private).toString("base64");
export function bodyHolds(body: string, signature: string, keyId: string, keys = publicKeys()): boolean {
  const k = keys.find((x) => x.id === keyId);
  if (!k) return false;
  try { return verify(null, Buffer.from(body), k.key, Buffer.from(signature, "base64")); } catch { return false; }
}

export type Change = { what: string; was?: string; now?: string };
export type SealCheck = { ok: boolean; /** The seal itself is real: our key signed exactly this text. */ real: boolean; changes: Change[]; /** Files that couldn't be read just now, so weren't checked. */ unread: number; files: number; sealedAt: string; signedAt: string };

/** Compares what was sealed with what the record says now. */
export function compareSeal(body: string, real: boolean, now: SealFacts | null, files: Record<string, FileFacts>): SealCheck {
  let was: SealBody;
  try { was = JSON.parse(body) as SealBody; } catch { return { ok: false, real: false, changes: [], unread: 0, files: 0, sealedAt: "", signedAt: "" }; }
  const changes: Change[] = [], base = { real, sealedAt: was.sealed_at ?? "", signedAt: was.signed_at ?? "" };
  if (!now) return { ...base, ok: false, changes: [{ what: "The record is gone" }], unread: 0, files: 0 };
  const differ = (what: string, a: string | null, b: string | null, show = true) => { if ((a ?? "") !== (b ?? "")) changes.push(show ? { what, was: a ?? "", now: b ?? "" } : { what }); };
  differ("What it's called", was.title, now.title);
  differ("What was written about it", was.detail, now.detail);
  differ("The day it happened", was.achieved_on, now.achieved_on);
  differ("Who signed it", was.signer.vouched_by || was.signer.name, now.signer.vouched_by || now.signer.name);
  differ("The signer's role", was.signer.role, now.signer.role);
  differ("The signer's club", was.signer.club, now.signer.club);
  differ("How it was signed", was.signer.kind, now.signer.kind);
  differ("When it was signed", was.signed_at, now.signed_at);
  differ("Whose work it is", was.member, now.member, false);
  differ("Which result this is", was.milestone, now.milestone, false);
  differ("Its first link", was.link, now.link ? sha256(now.link) : "", false);
  let unread = 0, checked = 0;
  const left = [...was.evidence];
  for (const e of now.evidence) {
    const i = left.findIndex((x) => x.ref === refOf(e) && x.type === String(e.type));
    if (i < 0) { changes.push({ what: `A ${NAME[String(e.type)] ?? "piece of evidence"} was added without being marked as added later` }); continue; }
    const [x] = left.splice(i, 1);
    if (!isFile(e)) continue;
    const f = files[String(e.path)];
    if (!x.sha256) { if (f !== "gone") unread++; continue; } // it couldn't be read when it was sealed either
    if (f === "gone") changes.push({ what: `A ${NAME[x.type]} is no longer there` });
    else if (typeof f !== "object") unread++;
    else { checked++; if (f.sha256 !== x.sha256) changes.push({ what: `A ${NAME[x.type]} isn't the one that was signed` }); }
  }
  for (const x of left) changes.push({ what: `A ${NAME[x.type] ?? "piece of evidence"} was taken away` });
  return { ...base, ok: real && !changes.length, changes, unread, files: checked };
}
const NAME: Record<string, string> = { image: "photo", video: "video", file: "file", link: "link", commit: "link to code", event: "club event" };
