# Setup

This page used to walk through putting Forge online by hand: pasting each SQL file into Supabase and clicking through Vercel and Supabase settings. Brazework doesn't work that way any more, and those steps are gone. Running SQL on production by hand is against the rules ([AGENTS.md](AGENTS.md)).

Where to go instead:

- **New engineer, setting up a laptop or Codespace:** [docs/onboarding.md](docs/onboarding.md). One command, `npm run setup`, gets the app running on a local database with test members. No keys needed.
- **Production's settings** (Supabase auth, the site URL and redirect list, SMTP, Vercel, DNS): recorded in [infra/desired.json](infra/desired.json) and checked every night ([infra/README.md](infra/README.md)). Change them with a pull request, not in a dashboard.
- **Database changes:** a new additive file in `supabase/`, listed in `supabase/order.txt`. Staging, then production, apply it by itself after the merge ([CONTRIBUTING.md](CONTRIBUTING.md#changing-the-database)).
- **Launch checklists and email setup** (Resend, Supabase SMTP, templates): [docs/launch.md](docs/launch.md).
