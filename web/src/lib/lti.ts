import { createPrivateKey, createPublicKey, createSign, randomBytes } from "node:crypto";

// LTI 1.3 with Brazework as the platform (Brazework Courses, phase C; supabase/courses-c.sql lti_tools).
// A class's staff register a publisher's tool; a module item launches it. The launch is the LTI 1.3
// OIDC third-party login: the item sends the browser to the tool's login URL, the tool asks
// /api/lti/authorize for an id_token, and Brazework posts a signed one to the tool's launch URL.
// The signing key is LTI_PRIVATE_KEY (an RSA private key, PEM); the public half is served at
// /api/lti/jwks. Setup: docs/lti.md.

export const LTI_VERSION = "1.3.0";
const claim = (k: string) => `https://purl.imsglobal.org/spec/lti/claim/${k}`;

function key() {
  const pem = process.env.LTI_PRIVATE_KEY?.replace(/\\n/g, "\n");
  return pem ? createPrivateKey(pem) : null;
}

export const ltiReady = () => !!key();

/** The key id: a short fingerprint of the public key, so tools can tell keys apart when it rotates. */
function kid(): string {
  const k = key();
  if (!k) return "";
  const n = (createPublicKey(k).export({ format: "jwk" }) as { n: string }).n;
  return n.slice(0, 16);
}

/** The platform's public keys (JWKS), for tools to check launches. */
export function jwks(): { keys: Record<string, string>[] } {
  const k = key();
  if (!k) return { keys: [] };
  const jwk = createPublicKey(k).export({ format: "jwk" }) as Record<string, string>;
  return { keys: [{ ...jwk, kid: kid(), alg: "RS256", use: "sig" }] };
}

const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64url");

/** An RS256 JWT signed with the platform key. */
export function sign(payload: Record<string, unknown>): string {
  const k = key();
  if (!k) throw new Error("LTI isn't set up: LTI_PRIVATE_KEY is missing.");
  const head = b64(JSON.stringify({ alg: "RS256", typ: "JWT", kid: kid() }));
  const body = b64(JSON.stringify(payload));
  const sig = createSign("RSA-SHA256").update(`${head}.${body}`).sign(k).toString("base64url");
  return `${head}.${body}.${sig}`;
}

export const randomState = () => randomBytes(24).toString("base64url");

export type LaunchContext = {
  issuer: string; clientId: string; deploymentId: string; nonce: string; userId: string;
  name: string; givenName: string; familyName: string; email: string | null; instructor: boolean;
  classId: string; classTitle: string; classLabel: string; itemId: string; itemTitle: string; targetLink: string; now: number;
};

/** The id_token claims for a resource link launch (LtiResourceLinkRequest). Pure, and tested. */
export function launchClaims(c: LaunchContext): Record<string, unknown> {
  const iat = Math.floor(c.now / 1000);
  return {
    iss: c.issuer, aud: c.clientId, sub: c.userId, iat, exp: iat + 300, nonce: c.nonce, azp: c.clientId,
    name: c.name, given_name: c.givenName, family_name: c.familyName, ...(c.email ? { email: c.email } : {}),
    [claim("message_type")]: "LtiResourceLinkRequest",
    [claim("version")]: LTI_VERSION,
    [claim("deployment_id")]: c.deploymentId,
    [claim("target_link_uri")]: c.targetLink,
    [claim("resource_link")]: { id: c.itemId, title: c.itemTitle },
    [claim("roles")]: [c.instructor ? "http://purl.imsglobal.org/vocab/lis/v2/membership#Instructor" : "http://purl.imsglobal.org/vocab/lis/v2/membership#Learner"],
    [claim("context")]: { id: c.classId, label: c.classLabel, title: c.classTitle, type: ["http://purl.imsglobal.org/vocab/lis/v2/course#CourseOffering"] },
    [claim("tool_platform")]: { guid: c.issuer, name: "Brazework", product_family_code: "brazework", version: "2026" },
  };
}

/** The page that posts the id_token to the tool (form_post), with the browser's own submit as backup. */
export function autoPost(action: string, fields: Record<string, string>): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inputs = Object.entries(fields).map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Opening the tool…</title></head><body style="font-family:system-ui;padding:2rem">` +
    `<form id="f" method="post" action="${esc(action)}">${inputs}<noscript><button type="submit">Continue to the tool</button></noscript></form>` +
    `<p>Opening the tool…</p><script>document.getElementById("f").submit()</script></body></html>`;
}
