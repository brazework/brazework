# Words for proof (BRA-107)

What the product and its places are called: [product.md](product.md#words).

One word per level, on every screen, email and button. New copy follows this page.

| Level | Who | The word | Say | Don't say |
|---|---|---|---|---|
| **Signed** | A person who saw the work: a professor, TA, PI, sponsor, coworker or mentor | sign, signed, signature | "Ask them to sign", "Signed by Elena Ruiz", "Sign it" | vouch, vouched, endorse |
| **Verified** | A club, through its officers, or a class, through its professor in Brazework | verify, verified | "Ask your club to verify it", "Verified by Rocketry Club" | sign (for the club itself), vouch |
| **Backed** | A tool: a commit, merged pull request or release checked with GitHub | back, backed | "Backed by GitHub" | signed, verified |

- In a class, the signer is **a professor** (or "a faculty member"). "An officer" is only for clubs.
- How long signing takes: **about a minute** (`SIGN_TIME` in `web/src/lib/vouch-email.ts`), the same in the email and on the page.
- Code names (`vouch`, `milestone_vouches`, `/vouch/<token>`) stay as they are; only what people read changes.
