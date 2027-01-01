# The seal on a signature

When someone signs a result, Brazework seals it: it takes the facts as they stood (the title, the detail, who signed, when, and the evidence), and signs them with a key only the server has (Ed25519, Node's own library). Anyone can check it on `/v/<id>`, or outside Brazework with the public key at `/.well-known/brazework-seal-keys.json`.

**What it proves:** who signed and that nothing has changed since. **What it doesn't:** that the claim is true. That's the signer's word. Never call it encryption: nothing is hidden.

## Setting it up (once, before step 141 matters)
1. Make a key on a trusted computer: `node -e "const c=require('crypto').generateKeyPairSync('ed25519');console.log(c.privateKey.export({type:'pkcs8',format:'der'}).toString('base64'))"`. It's a secret: put it straight into Vercel as `PROOF_SEAL_KEY` (Production, sensitive) and in the founders' password manager. Never in the repo, a chat or an email.
2. Redeploy. The daily job (`/api/cron/seals`) seals older signatures, and the page says those were sealed later.

## Changing the key
Move the old key's public half to `PROOF_SEAL_OLD_KEYS` (base64 SPKI, separated by commas), then set the new `PROOF_SEAL_KEY`. Old seals keep checking. If a key is ever lost to someone else, take its public half out as well: its seals then read as "can't be checked".

## Known limits
- Someone with full access to the database could change a result and have it sealed again. The first seal stays in the table, so it shows, but the page reads the newest. A copy of each seal kept somewhere else would close this.
- It hasn't had an outside security review. Get one before it's used in marketing.
