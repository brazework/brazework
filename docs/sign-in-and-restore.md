# Sign-in providers, the auth emails, and restoring the database

The working steps that used to sit in the founders' accounts document. Nothing here is private: every key, secret and
project address lives in Supabase, Vercel or Bitwarden, never in this repository.

## Sign in with Google, GitHub and LinkedIn (founders only)

The code is in place: **Continue with Google / GitHub / LinkedIn** appears on `/login` and `/signup` for each provider that is switched on in Supabase (within 5 minutes, no deploy), and the button for a provider that's off never shows. Someone new through a provider lands on **About you** in onboarding: account type, name (filled in from the provider) and birthday, held to the same rules as the email form by the database (`supabase/oauth-signup.sql`: 18 or older, a school email for a student account). Then onboarding as usual. A returning member goes straight in.

**An email that already has a Brazework account.** Supabase links the provider to the existing account when the emails match (the provider's email is verified), so a member who signed up with `dana@hartford.edu` and a password, then clicks Continue with Google on that same school account, lands in their own account with their profile. Both ways of signing in work from then on. If that email/password account was never confirmed, Supabase removes the unconfirmed email sign-in when it links (its docs: it "will remove any other unconfirmed identities"): whoever controls the verified provider account owns the address, so nobody can pre-register someone else's email and wait for them. Going the other way, signing up with the email form for an address that's already used through Google says "An account with that email already exists"; the member logs in with Google, or uses **Forgot password?** to add a password.

Each provider needs an app made by a founder, signed in as the company (the company's Google account, or the `brazework` GitHub organization). **Paste client secrets only into Supabase (and Bitwarden), never into a file, chat, issue or pull request.** Every provider gets the same return address, Supabase's:

```
https://<project ref>.supabase.co/auth/v1/callback   (Supabase → Authentication → URL configuration shows it)
```

**1. Google** (Google Cloud console, as the company Gmail)
1. https://console.cloud.google.com → project picker → **New project** → name `Brazework` → Create, and select it.
2. **Google Auth Platform → Branding** → Get started: App name `Brazework`, support email the company's Google account. Audience: **External**. Contact email: the same. Create.
3. **Branding** again: app logo, home page `https://brazework.com`, privacy policy `https://brazework.com/privacy`. Authorized domains: `brazework.com` and the project's `<project ref>.supabase.co`. Save.
4. **Data Access → Add or remove scopes**: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile` (nothing else, so Google doesn't need to review the app). Save.
5. **Audience → Publish app** (to "In production"). While it's in Testing, only listed test users can sign in.
6. **Clients → Create client** → Web application, name `Brazework sign-in`. Authorized JavaScript origins: `https://brazework.com`. Authorized redirect URIs: the Supabase address above. Create.
7. Copy the **Client ID**. Copy the **Client secret** straight into Supabase (step 4 below) and Bitwarden.

**2. GitHub** (a new OAuth App in the `brazework` organization, not the Brazework GitHub App)
1. https://github.com/organizations/brazework/settings/applications → **OAuth Apps → New OAuth App**.
2. Application name `Brazework`, Homepage URL `https://brazework.com`, Authorization callback URL: the Supabase address above. Leave Device Flow off. Register application.
3. Add the logo. **Generate a new client secret**, and copy it straight into Supabase and Bitwarden (GitHub shows it once). Copy the **Client ID**.

Why not reuse the Brazework GitHub App (`infra/github-app.json`): Supabase's GitHub sign-in asks GitHub for the member's email addresses, which a GitHub App can only read with an extra "Email addresses" permission. Adding a permission makes every club that installed the App re-approve it. The App's one client secret is also what the repo integration uses (`GITHUB_APP_CLIENT_SECRET`), so sharing it means rotating one breaks the other, and the sign-in screen would show the App's repository-access wording to people who only want to log in. A plain OAuth App costs nothing and keeps sign-in separate.

**3. LinkedIn** (needs a LinkedIn Company Page for Brazework, FIX-61, with a founder as its admin)
1. https://www.linkedin.com/developers/apps → **Create app**: name `Brazework`, LinkedIn Page: Brazework, privacy policy URL `https://brazework.com/privacy`, logo. Agree and create.
2. **Settings → Verify**: send the verification link to the Page admin and approve it.
3. **Products → Sign In with LinkedIn using OpenID Connect → Request access** (granted at once). It brings the scopes `openid`, `profile` and `email`.
4. **Auth → Authorized redirect URLs for your app → Add**: the Supabase address above. Update.
5. Copy the **Client ID**, and the **Primary Client Secret** straight into Supabase and Bitwarden.

**4. Switch them on in Supabase**
1. Dashboard → **Authentication → Sign In / Providers**.
2. **Google**: enable, paste the Client ID (into "Client IDs") and the Client Secret, Save. **GitHub**: enable, Client ID, Client Secret, Save. **LinkedIn (OIDC)**: enable, Client ID, Client Secret, Save.
3. Leave **Confirm email** on and the URL configuration as it is (`https://brazework.com/**` is already allowed).
4. Within 5 minutes, open `https://brazework.com/signup` in a private window: the buttons are there. Try one with a personal account: you should land on **About you**. Then delete that test account in Supabase (Authentication → Users) if you don't want it.

**5. Write it down in the repo**, so a provider switched off or changed by mistake shows up as drift (`infra/check.mjs` reads each provider's on/off and client ID, never its secret):
1. `SUPABASE_ACCESS_TOKEN=… node infra/check.mjs` lists the new values as drift.
2. `SUPABASE_ACCESS_TOKEN=… node infra/check.mjs --capture`, then `git diff infra/desired.json`: only the six `external_*` lines should change. Commit it through a pull request.

**6. The confirmation email** (once, in Supabase, so confirming works on any device and by code)
1. Dashboard → **Authentication → Emails → Confirm signup**.
2. Subject: `Confirm your Brazework account`.
3. Message body: paste the whole of [`supabase/templates/confirm-signup.html`](../supabase/templates/confirm-signup.html). Save.
4. Check: sign up at `https://brazework.com/signup` with a spare address, open the email on your phone, and tap **Confirm my email**: the phone opens **About you**. Or type the email's 6-digit code on the laptop's "Check your inbox" page.

Until this is done, the email's old link still works, but only in the browser that signed up, and the email has no code to type.

**7. The sign-in code email** (once, in Supabase, for "Email me a sign-in code" on `/login`)
1. Dashboard → **Authentication → Emails → Magic Link**.
2. Subject: `Your Brazework sign-in code`.
3. Message body: paste the whole of [`supabase/templates/magic-link.html`](../supabase/templates/magic-link.html). Save.
4. Check: on `https://brazework.com/login`, choose **Email me a sign-in code instead**, enter your address, and type the code from the email.

Until this is done, the email holds only Supabase's default link (which works in the browser that asked for it) and no code to type.

Pull-request previews: a provider sends people back to the preview's own address only if it's in Supabase's redirect list; otherwise they land on brazework.com and the sign-in says it expired. Test providers on brazework.com.


## Restoring the database from a backup (Supabase Pro)

Pro keeps a **daily backup for 7 days**. A restore **replaces the whole production database** with that day's copy: everything since is lost, and the site is down while it runs (minutes to an hour). **Storage files (photos, videos, project files) are not in the backup**; they stay as they are. Only an Owner or an Administrator can restore. The founders agree on it together first; never restore to undo one bad row.

1. **Look first (read only).** Dashboard → the project → **Database → Backups → Scheduled backups**: each day's backup and its time. From a terminal: `npx supabase backups list --remote=<project ref>` (lists them, changes nothing). The first one appears the day after the upgrade.
2. **Is a restore really needed?** A few wrong rows are usually better fixed with a database step through a pull request. Restore only for real loss (a bad step dropped data, mass deletion).
3. **Keep what's there now:** `npx supabase db dump --remote=<project ref> -f before-restore.sql` (schema) and `--data-only -f before-restore-data.sql` (rows). Keep both outside the repo; they hold member data.
4. **Restore:** Database → Backups → pick the day → **Restore** → confirm. The project is unavailable until it finishes.
5. **After:** open `/api/health` (the version and every database step should be OK), run `supabase/maintenance/health-check.sql` read-only, and re-apply any database steps added since that day (`db-migrate.yml` → Run workflow).
