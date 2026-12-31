import { encode } from "uqr";

// Résumé verify links (supabase/verify-links.sql): /v/<id> as a recruiter sees it, and its QR code.
// The data comes from public_verify(), which returns a milestone only while it's public and signed
// (or was signed and since revoked). Pure, so the wording is tested (tests/verify-public.test.ts).

export type VerifyState = "valid" | "revoked" | "disputed";
export type PublicVerify = {
  id: string; title: string; detail: string; achieved_on: string | null; project: string; state: VerifyState;
  member: { id: string; first: string; last: string; headline: string };
  signer: { kind: "club" | "vouch"; name: string; role: string; club: string; vouched_by: string; at: string | null };
  pro: { name: string; title: string; employer: string; at: string }[];
  // after_signing / added_at: a link the member added after it was signed (milestone-late-evidence.sql).
  evidence: ({ type: "link" | "commit"; url: string; after_signing?: boolean; added_at?: string | null } | { type: "image" | "video"; path: string; poster?: string })[];
  legacy_evidence: string; kept_private: number; revoked_at: string | null; checked_at: string;
  // One proof page (supabase/proof-page.sql); absent until that step has run.
  signer_facts?: SignerFacts | null;
  explained?: { at: string; answers: { q: string; a: string }[] } | null;
};
export type SignerFacts = { address: "school" | "company" | "work" | "personal" | null; people: number; swapped: boolean };

const ROLES: Record<string, string> = {
  owner: "club president", admin: "club officer", moderator: "club officer", helper: "club helper",
  professor: "professor", ta: "teaching assistant", pi: "lab PI", manager: "coworker", mentor: "mentor", other: "witness",
};

/** The signer's role in plain words ("professor", "club officer"). */
export const roleLabel = (role: string) => ROLES[role] ?? (role ? role.replace(/_/g, " ") : "");

export const verifyDay = (ts: string | null | undefined) =>
  ts ? new Date(ts.length === 10 ? `${ts}T12:00:00Z` : ts).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : "";

/** Who signed it: their name, role and where, e.g. "Dr. Priya Lee, Assistant Professor · utexas.edu (professor)". */
export function signerLine(v: Pick<PublicVerify, "signer">): string {
  const s = v.signer;
  const role = roleLabel(s.role);
  if (s.kind === "vouch") return `${s.vouched_by || s.name}${role ? ` (${role})` : ""}`;
  return `${s.name || "A club officer"}${role ? `, ${role}` : ""}${s.club ? ` of ${s.club}` : ""}`;
}

const ADDRESS: Record<NonNullable<SignerFacts["address"]>, string> = {
  school: "Signed from a university email",
  company: "Signed from a verified company's email",
  work: "Signed from a work email. The company isn't verified here",
  personal: "Signed from a personal email",
};
/** What helps a reader weigh the signature: plain facts, never a score. The ones to weigh are marked. */
export function signerFacts(v: Pick<PublicVerify, "signer_facts" | "member">): { text: string; weigh: boolean }[] {
  const f = v.signer_facts;
  if (!f) return [];
  return [
    f.address && { text: ADDRESS[f.address], weigh: f.address === "personal" },
    f.people > 1 && { text: `Has signed public work for ${f.people} different people`, weigh: false },
    f.people === 1 && { text: "Hasn't signed anyone else's public work yet", weigh: false },
    f.swapped && { text: `${v.member.first || "This member"} has signed their work too`, weigh: true },
  ].filter((x): x is { text: string; weigh: boolean } => !!x);
}

/** The status line at the top of the page. */
export function stateLine(v: Pick<PublicVerify, "state" | "signer" | "revoked_at">): { tone: "ok" | "bad" | "warn"; text: string } {
  if (v.state === "valid") return { tone: "ok", text: `${v.signer.kind === "vouch" ? "Signed" : "Verified"} and still valid` };
  const when = v.revoked_at ? ` on ${verifyDay(v.revoked_at)}` : "";
  if (v.state === "disputed") return { tone: "warn", text: `Revoked${when}. The member disputes it, and it's under review` };
  return { tone: "bad", text: `Revoked${when}. It no longer counts as proof` };
}

export const verifyUrl = (site: string, id: string) => `${site.replace(/\/$/, "")}/v/${encodeURIComponent(id)}`;

// LinkedIn's own "add to profile" link (Licenses & certifications; BRA-10): the milestone as the name,
// Brazework as the issuer, the month and year it was signed, and the verify page as the credential
// ("Show credential" on LinkedIn), so anyone reading the profile can open who signed it. With
// Brazework's Company Page ID (NEXT_PUBLIC_LINKEDIN_ORG_ID) LinkedIn shows our logo and links our
// page; LinkedIn takes the ID or the name, never both. The member saves it on LinkedIn themselves;
// nothing is posted for them. The credential link carries ?src=li so the verify page knows the
// visitor came from LinkedIn.
export const LINKEDIN_ORG_ID = (process.env.NEXT_PUBLIC_LINKEDIN_ORG_ID ?? "").trim();

export const fromLinkedin = (site: string, id: string) => `${verifyUrl(site, id)}?src=li`;

export function linkedinAddUrl(site: string, id: string, title: string, opts: { signedAt?: string | null; orgId?: string } = {}): string {
  const org = (opts.orgId ?? LINKEDIN_ORG_ID).trim();
  const q = new URLSearchParams({ startTask: "CERTIFICATION_NAME", name: title.trim().slice(0, 120) });
  if (/^\d+$/.test(org)) q.set("organizationId", org); else q.set("organizationName", "Brazework");
  const at = opts.signedAt ? new Date(opts.signedAt.length === 10 ? `${opts.signedAt}T12:00:00Z` : opts.signedAt) : null;
  if (at && !Number.isNaN(at.getTime())) { q.set("issueYear", String(at.getUTCFullYear())); q.set("issueMonth", String(at.getUTCMonth() + 1)); }
  q.set("certUrl", fromLinkedin(site, id));
  q.set("certId", id);
  return `https://www.linkedin.com/profile/add?${q.toString()}`;
}

// LinkedIn's own share box, for a post about it. LinkedIn reads the page's preview image.
export const linkedinShareUrl = (url: string) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;

type EvidenceLink = { type: "link" | "commit"; url: string; after_signing?: boolean; added_at?: string | null };

/** Which links to show as evidence, in order: the milestone's first link, then the rest, each once.
 *  A link added after it was signed keeps `after_signing` and `added_at`, so the page can say so. */
export function evidenceLinks(v: Pick<PublicVerify, "evidence" | "legacy_evidence">): (EvidenceLink & { label: string })[] {
  const links = v.evidence.filter((e): e is EvidenceLink => e.type === "link" || e.type === "commit");
  const first: EvidenceLink[] = v.legacy_evidence && !links.some((e) => e.url === v.legacy_evidence) ? [{ type: "link", url: v.legacy_evidence }] : [];
  return [...first, ...links].map((e) => ({ ...e, label: e.url.replace(/^https:\/\//, "").replace(/\/$/, "") }));
}

/**
 * A QR code as one SVG path (dark modules only, so it takes the page's colour), with a quiet zone.
 * Medium error correction: still scans from a printed résumé with a crease.
 */
export function qrSvgPath(text: string): { size: number; d: string } {
  const qr = encode(text, { ecc: "M", border: 2 });
  const parts: string[] = [];
  qr.data.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      if (!row[x]) { x++; continue; }
      let w = 1;
      while (x + w < row.length && row[x + w]) w++;
      parts.push(`M${x} ${y}h${w}v1h-${w}z`);
      x += w;
    }
  });
  return { size: qr.size, d: parts.join("") };
}
