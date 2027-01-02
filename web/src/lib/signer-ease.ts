// Signing in about 30 seconds without making the signature emptier (app/vouch/[token]/answer-form.tsx).
// - Starters: a tap begins an answer with a phrase the signer finishes in their own words. They only
//   start a sentence: every one is shorter than the 20 characters answer_vouch (supabase/vouches.sql)
//   asks for, and the form also wants a few words of the signer's own after it (ownWords), so a tap
//   alone can never be sent as a signature.
// - Remembered: the signer's name and role, on this device only, kept under the address the ask was
//   sent to, so a second ask to them is quicker and someone else's link on a shared computer isn't
//   filled in with their name. localStorage can be missing or blocked: every read and write is guarded.
// Pure where it can be, and tested (tests/signer-ease.test.ts).

export const SAW_STARTERS = ["I watched them", "I reviewed their", "I saw them", "We built it with"] as const;
export const KNOWS_STARTERS = ["I'm their professor", "I'm their manager", "I'm their tech lead", "We worked together at"] as const;

/** The answer with this starter at the front: replaces a starter already there, keeps anything typed after it. */
export function startWith(current: string, phrase: string): string {
  const all: readonly string[] = [...SAW_STARTERS, ...KNOWS_STARTERS];
  const rest = all.reduce((t, p) => (t.startsWith(p) ? t.slice(p.length) : t), current).replace(/^\s+/, "");
  return rest ? `${phrase} ${rest}` : `${phrase} `;
}

/** How much of the answer is the signer's own words: the text after any starter, trimmed. */
export function ownWords(answer: string): number {
  const all: readonly string[] = [...SAW_STARTERS, ...KNOWS_STARTERS];
  const t = answer.trim();
  const p = all.find((x) => t.startsWith(x));
  return (p ? t.slice(p.length) : t).trim().length;
}
/** Characters of their own a signer writes after a starter, at least, before "what you saw" can go. */
export const OWN_WORDS_MIN = 12;

const KEY = "brazework-signer:";

export function rememberSigner(email: string, name: string, title: string): void {
  if (!email || !name.trim()) return;
  try { localStorage.setItem(KEY + email.toLowerCase(), JSON.stringify({ name: name.trim().slice(0, 80), title: title.trim().slice(0, 80) })); } catch { /* storage blocked: nothing to remember */ }
}

export function recallSigner(email: string): { name: string; title: string } | null {
  if (!email) return null;
  try {
    const v = JSON.parse(localStorage.getItem(KEY + email.toLowerCase()) ?? "null") as { name?: unknown; title?: unknown } | null;
    return v && typeof v.name === "string" ? { name: v.name, title: typeof v.title === "string" ? v.title : "" } : null;
  } catch { return null; }
}

// Someone who signs and then starts their own record isn't asked again for what they just typed. Their address stays in this
// tab only, and their name and role come from what this device already remembers for it. Nothing goes in a link.
const JUST = "brazework-just-signed";
export function justSigned(email: string): void { try { sessionStorage.setItem(JUST, email); } catch { /* storage blocked: they type it */ } }
export function whoJustSigned(): string { try { return sessionStorage.getItem(JUST) ?? ""; } catch { return ""; } }
/** What this device remembers for an address, as text, so React can compare it: "First|Last|Role", or "" for nothing. */
export function signerLine(email: string): string {
  const r = recallSigner(email);
  return r ? [...splitName(r.name), r.title].map((x) => x.replaceAll("|", " ")).join("|") : "";
}
/** "Dr. Ana María Ruiz" -> ["Ana María", "Ruiz"]: a title isn't a first name, and the last word is the last name. */
export function splitName(name: string): [string, string] {
  const w = name.trim().replace(/^(dr|prof|professor|mr|mrs|ms|mx)\.?\s+/i, "").split(/\s+/).filter(Boolean);
  return w.length < 2 ? [w[0] ?? "", ""] : [w.slice(0, -1).join(" "), w[w.length - 1]];
}
