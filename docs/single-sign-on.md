# Single sign-on for a school

Students and faculty at a school with single sign-on log in with their campus account: "Sign in with
your school's single sign-on" on the log-in page, then their school email. Brazework uses Supabase
Auth's SAML 2.0 support, one identity provider per school, matched by email domain. Code:
`web/src/app/auth/sso/route.ts`; it comes back through `/auth/callback` like Google and GitHub, and a
first-time person finishes sign-up the same way.

## Turning it on for a school (a founder, with the school's IT)

SAML single sign-on needs the Supabase project on the Pro plan or above.

1. Ask the school's IT for their SAML metadata URL (Okta, Microsoft Entra ID, Shibboleth and Google
   Workspace all publish one) and tell them Brazework's details:
   - Entity ID / audience: `https://<project-ref>.supabase.co/auth/v1/sso/saml/metadata`
   - ACS (reply) URL: `https://<project-ref>.supabase.co/auth/v1/sso/saml/acs`
   - Attributes: `email` (required), `given_name`, `family_name`.
2. Register them (production, from a founder's machine with the Supabase CLI signed in):

   ```bash
   supabase sso add --type saml --project-ref <project-ref> --metadata-url '<their metadata URL>' --domains <school.edu>
   ```

3. Test with a test account from the school's IT, then tell the school's admin.

`supabase sso list --project-ref <project-ref>` shows the schools that have it; `supabase sso remove`
turns one off. A school without it gets a clear note on the log-in page and logs in with their school
email as before.
