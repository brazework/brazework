import "server-only";
import { createHash } from "node:crypto";
import { cacheLife, cacheTag } from "next/cache";
import { mediaUrl } from "@/lib/media";
import { bodyHolds, canonical, compareSeal, isFile, publicKeys, sealBody, sealKey, signBody, type FileFacts, type SealCheck, type SealFacts } from "@/lib/seal";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyTag } from "@/lib/verify-load";

const BIGGEST = 220 * 1024 * 1024;

/** A file's fingerprint, read a piece at a time. "gone" only when storage says so; anything else is "unread". */
async function fingerprint(path: string): Promise<FileFacts> {
  try {
    const res = await fetch(mediaUrl(path), { cache: "no-store", signal: AbortSignal.timeout(45_000) });
    if (res.status === 404 || res.status === 400) { await res.body?.cancel(); return "gone"; } // storage answers 400 for a missing object
    if (!res.ok || !res.body || Number(res.headers.get("content-length") ?? 0) > BIGGEST) { await res.body?.cancel(); return "unread"; }
    const h = createHash("sha256");
    let bytes = 0;
    for await (const part of res.body as unknown as AsyncIterable<Uint8Array>) { bytes += part.length; if (bytes > BIGGEST) return "unread"; h.update(part); }
    return { sha256: h.digest("hex"), bytes };
  } catch { return "unread"; }
}
async function filesOf(f: SealFacts | null) {
  const paths = [...new Set((f?.evidence ?? []).filter(isFile).map((e) => String(e.path)))].slice(0, 8), out: Record<string, FileFacts> = {};
  for (const p of paths) out[p] = await fingerprint(p);
  return out;
}

/** Seals what's signed and not sealed yet. Runs after somebody signs, and once a day for anything missed. */
export async function sealDue(limit = 20): Promise<{ sealed: number; left: number }> {
  const key = sealKey(), db = key && createAdminClient();
  if (!key || !db) return { sealed: 0, left: 0 };
  const { data } = await db.rpc("seals_due", { p_limit: limit });
  let sealed = 0;
  const due = (data ?? []) as SealFacts[];
  for (const f of due) {
    const files = await filesOf(f);
    if (Object.values(files).includes("unread")) continue; // try again later rather than seal without it
    const body = canonical(sealBody(f, files, new Date().toISOString()));
    const { data: kept } = await db.rpc("save_seal", { p_id: f.milestone, p_facts: f, p_body: body, p_signature: signBody(body, key), p_key: key.id });
    if (kept) sealed++;
  }
  return { sealed, left: due.length - sealed };
}

type Row = { body: string; signature: string; key: string; made_at: string; now: SealFacts | null };
async function rowOf(id: string): Promise<Row | null> {
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id) || !publicKeys().length) return null;
  const { data } = (await createAdminClient()?.rpc("seal_check", { p_id: id })) ?? { data: null };
  return (data as Row | null) ?? null;
}

/** The seal as anyone can download it. Null when the signature's page isn't public, or there's no seal. */
export async function loadSeal(id: string) {
  const r = await rowOf(id);
  return r && { body: r.body, signature: r.signature, key_id: r.key, algorithm: "Ed25519" };
}
/** Whether there's one, for the page. Cleared with the page it's on. */
export async function hasSeal(id: string): Promise<{ sealedAt: string; signedAt: string } | null> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
  cacheTag(verifyTag(id));
  const r = await rowOf(id);
  if (!r) return null;
  try { const b = JSON.parse(r.body) as { sealed_at: string; signed_at: string }; return { sealedAt: b.sealed_at, signedAt: b.signed_at }; } catch { return null; }
}
// Checks running or done in the last few seconds, so pressing it a thousand times reads the files once. Never an older
// answer first while a new one loads, which is what the framework's cache does and a check must not.
type Checked = (SealCheck & { at: string }) | null;
const recent = new Map<string, { at: number; answer: Promise<Checked> }>(), FRESH = 10_000;

/** Reads the record and every file again and compares it all with the seal. */
export function checkSealNow(id: string): Promise<Checked> {
  const now = Date.now(), had = recent.get(id);
  if (had && now - had.at < FRESH) return had.answer;
  for (const [k, v] of recent) if (now - v.at >= FRESH) recent.delete(k);
  const answer = (async (): Promise<Checked> => {
    const r = await rowOf(id);
    return r && { ...compareSeal(r.body, bodyHolds(r.body, r.signature, r.key), r.now, await filesOf(r.now)), at: new Date().toISOString() };
  })();
  recent.set(id, { at: now, answer });
  answer.catch(() => recent.delete(id));
  return answer;
}
