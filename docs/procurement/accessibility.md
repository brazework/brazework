# Accessibility statement

**Brazework, Inc.** · brazework.com · as of 1 December 2026

## The target

Brazework aims to meet the **Web Content Accessibility Guidelines (WCAG) 2.1, level AA** across the web app. That is a target, not a claim of conformance: Brazework hasn't had a full WCAG audit yet.

## How it's tested today

- **On every pull request that changes the app, and every Monday:** Lighthouse accessibility audits run on the landing, sign-up, log-in and privacy pages, and, signed in, on Home, a club page, Projects and the network page. A score under **90** fails the check (`web/e2e/lighthouserc.cjs`). Lighthouse's audits are automated (built on axe-core); they find missing labels, low contrast, missing alt text and broken ARIA, but not everything a person would.
- **A layout test on every full end-to-end run** (`web/e2e/m-layout.cjs`) opens the key pages at phone and laptop size and fails if a page scrolls sideways, or if a button on a phone is smaller than WCAG 2.2's 24 × 24 px target size (2.5.8).
- **In the code and the design rules** (`docs/design/app.md`):
  - Visible focus on everything you can tab to, and text contrast at WCAG AA in light and dark themes (a design rule; Lighthouse checks contrast on the pages above).
  - Motion stops for people who ask for less of it (`prefers-reduced-motion`).
  - Photos carry a description for screen readers, and videos can carry captions (WebVTT) and a transcript (`supabase/video-captions.sql`).
- **Not yet:** a manual audit with a screen reader (VoiceOver, NVDA, JAWS) and keyboard-only testing of every journey. **[Founders: confirm]** whether any has been done.

## Known gaps

- No third-party WCAG audit.
- Videos have captions only when the member who uploads them adds a caption file; Brazework doesn't caption them automatically.
- Interactive 3D model previews in projects are visual; their text alternative is the file's name and the project's description.

## A VPAT can follow

Brazework will complete a **VPAT 2.5 (WCAG edition)** Accessibility Conformance Report on request, after a manual audit. **[Founders: confirm]** the date offered to the school (for example, before a Department or Campus contract).

## Reporting a barrier

Write to hello@brazework.com with the page and what got in the way. A founder answers within two business days, and a barrier that blocks a student from their record is fixed before other work. **[Founders: confirm]** the response time.
