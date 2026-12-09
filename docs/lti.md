# LTI 1.3: publisher tools in a course

Brazework is the LTI 1.3 **platform**: a class's professor adds a publisher's tool (homework, a
simulation, a virtual lab) to a module, and students launch it from there. Code: `web/src/lib/lti.ts`,
`web/src/app/api/lti/*`, `web/src/app/(app)/c/[id]/course/lti/[item]/route.ts`; tables `lti_tools` and
`lti_launches` (`supabase/courses-c.sql`).

## One-time setup (a founder)

1. Make the platform key (never commit it):

   ```bash
   openssl genrsa 2048 > lti-key.pem
   ```

2. Put its contents in Vercel as `LTI_PRIVATE_KEY` (Production and Preview), then delete the file.
   Newlines can be real or written as `\n`.
3. Deploy. `https://brazework.com/api/lti/jwks` now lists the public key.

Rotating the key: replace `LTI_PRIVATE_KEY`; tools fetch the new key from the JWKS by its `kid`.

## What a professor gives the publisher

Shown in the course when they add a tool (Add material, then Tool):

| Field | Value |
| --- | --- |
| Issuer / platform ID | `https://brazework.com` |
| OIDC authorization URL | `https://brazework.com/api/lti/authorize` |
| Public keyset (JWKS) | `https://brazework.com/api/lti/jwks` |
| Deployment ID | shown after the tool is added |

The publisher gives back a client ID, their OIDC login URL and their launch URL.

## How a launch works

1. The student opens the item: Brazework sends the browser to the tool's login URL with `iss`,
   `login_hint` (the person), `lti_message_hint` (a one-time state) and `client_id`.
2. The tool asks `/api/lti/authorize` for an `id_token`. Brazework checks it's the same person, the
   right client and the registered launch URL, uses the state once (10 minutes), and posts a signed
   RS256 `id_token` to the launch URL: an `LtiResourceLinkRequest` with the person's name and email,
   their role (Instructor or Learner) and the class as the context.
3. `next.config.ts` lets only `/api/lti/authorize` post a form to another site.

## Not yet

Deep Linking (picking content inside the tool) and Assignment and Grade Services (scores back into the
gradebook).
