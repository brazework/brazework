import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// The promotion entry is private: only its owner ever reads it (Linear BRA-150). It's encrypted here,
// in the app, before it reaches the database (AES-256-GCM, bound to the owner's id), so the database and
// its backups hold only ciphertext (supabase/engineer-record.sql milestone_private_notes). The key is
// PROMO_NOTES_KEY, 32 random bytes in base64, set by a founder in Vercel; never in code. Without a key,
// promotion entries aren't saved at all (the page says so) rather than saved in the clear.

type Env = Record<string, string | undefined>;
const PREFIX = "v1.";

export function notesKey(env: Env = process.env): Buffer | null {
  const raw = env["PROMO_NOTES_KEY"] ?? "";
  if (!raw) return null;
  const key = Buffer.from(raw, "base64");
  return key.length === 32 ? key : null;
}

export function sealNotes(text: string, ownerId: string, key: Buffer): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  c.setAAD(Buffer.from(ownerId));
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return PREFIX + Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}

/** The entry, or null when it can't be opened (wrong key, wrong owner, or altered). */
export function openNotes(sealed: string, ownerId: string, key: Buffer): string | null {
  if (!sealed.startsWith(PREFIX)) return null;
  try {
    const all = Buffer.from(sealed.slice(PREFIX.length), "base64url");
    const d = createDecipheriv("aes-256-gcm", key, all.subarray(0, 12));
    d.setAAD(Buffer.from(ownerId));
    d.setAuthTag(all.subarray(12, 28));
    return Buffer.concat([d.update(all.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
