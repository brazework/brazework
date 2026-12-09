// LTI 1.3 as the platform (lib/lti.ts): a launch's id_token is signed with the platform key, verifies
// against the published JWKS, and says who launched it, in what role, from which class. Run: npm test
import assert from "node:assert/strict";
import { createPublicKey, createVerify, generateKeyPairSync } from "node:crypto";
import { test } from "node:test";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
process.env.LTI_PRIVATE_KEY = privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n");

test("a launch is signed RS256, verifies against the JWKS, and carries the LTI claims", async () => {
  const { autoPost, jwks, launchClaims, sign, ltiReady } = await import("@/lib/lti");
  assert.equal(ltiReady(), true);
  const claims = launchClaims({
    issuer: "https://brazework.com", clientId: "tool-1", deploymentId: "dep-1", nonce: "n-1", userId: "u-1",
    name: "Cara Diaz", givenName: "Cara", familyName: "Diaz", email: "cara@usea.edu", instructor: false,
    classId: "c-1", classTitle: "ME 330 · Fluids", classLabel: "ME 330", itemId: "i-1", itemTitle: "Pipe flow", targetLink: "https://tool.example.com/launch", now: Date.UTC(2026, 10, 26),
  });
  const token = sign(claims);
  const [h, b, s] = token.split(".");
  const head = JSON.parse(Buffer.from(h, "base64url").toString());
  const { keys } = jwks();
  assert.equal(head.alg, "RS256");
  assert.equal(head.kid, keys[0].kid);
  const pub = createPublicKey({ key: keys[0] as never, format: "jwk" });
  assert.ok(createVerify("RSA-SHA256").update(`${h}.${b}`).verify(pub, Buffer.from(s, "base64url")), "the signature verifies with the published key");
  const body = JSON.parse(Buffer.from(b, "base64url").toString());
  assert.equal(body.aud, "tool-1");
  assert.equal(body.exp - body.iat, 300);
  assert.equal(body["https://purl.imsglobal.org/spec/lti/claim/message_type"], "LtiResourceLinkRequest");
  assert.equal(body["https://purl.imsglobal.org/spec/lti/claim/version"], "1.3.0");
  assert.deepEqual(body["https://purl.imsglobal.org/spec/lti/claim/roles"], ["http://purl.imsglobal.org/vocab/lis/v2/membership#Learner"]);
  assert.equal(body["https://purl.imsglobal.org/spec/lti/claim/context"].label, "ME 330");
  assert.ok(!("d" in keys[0]), "the JWKS never includes the private part");
  // The auto-post page escapes what it's given.
  assert.match(autoPost("https://tool.example.com/launch", { state: '"><script>' }), /value="&quot;&gt;&lt;script&gt;"/);
});
