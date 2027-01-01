# People and companies on one site

> **Out of date on what the product is.** For that, read [product.md](../../product.md) (29 December 2026). This page is kept for the decisions made at the time.

**Why:** the live site speaks to people, the Torch version speaks to companies. Josh wants one product that keeps regular users and adds the company side. Built locally first; not shipped.

**What it does**
- People: the live homepage, sign-up, feed, clubs, projects and signing stay. New: anyone can do a Torch interview on their own work and keep the card, marked "Explained to Torch". "Signed" still only means a person signed.
- Companies: `/companies` ("Know what to ask."), sign up as a company, send a candidate a link, read a one-page brief with two questions to ask. Replaces the old work check.
- Where they meet: "Hiring?" on the homepage; an invited candidate makes a free account and lands on their card; a person can send a card to any company.
- Schools are out: pages, portal, classes, showcase, requests, pricing, admins. Old links redirect. People can still say where they studied. Database tables are untouched.
- Pricing is the Torch version's: companies see "Pilot first" and no figures; people are free, Plus for professionals. Its workspace and channels cards became Torch interviews and clubs, because those are what this version has.

**Approaches:** start from the live code and add the company side (chosen: keeps every user feature), or start from the Torch version and add people back (more to rebuild, more to lose).

**Before it ships**
- Check production for real classes, school accounts and unsigned professor links: those links stop working.
- A second person at a company can't be added as an admin in the app.
- Ian agrees to the homepage: it was set to companies first on Dec 23, and this one leads with people.
