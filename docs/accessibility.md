# Accessibility

Brazework aims at **WCAG 2.1 Level AA** across the app, and schools' procurement asks for it. This is
our own conformance report (an Accessibility Conformance Report in the VPAT format's spirit); a formal
VPAT from an outside auditor is the next step before a campus-wide contract.

## How it's checked

- **Every change, automatically:** `web/e2e/zw-accessibility.cjs` runs axe-core (WCAG 2.0 and 2.1, A and
  AA rules) on the pages people use most, in light and dark mode, as a student and as a professor:
  Home, Projects, Your school, Clubs, the profile, Notifications, a course's Modules, Assignments,
  Gradebook, Attendance and Discussions, an assignment, and the log-in page. Any violation fails CI.
- **Lint:** `eslint-plugin-jsx-a11y` (via Next's config) on every file.
- **Lighthouse:** the CI quality job (`.github/workflows/web.yml`) runs Lighthouse, accessibility included.

Last full scan (2026-11-26): no violations on any of those pages in either theme. Fixed in that pass:
a Skip to content link (2.4.1), the sidebar's counts, the account button and the Jump button now say their visible words in their
accessible names (2.5.3 Label in Name), and attendance's "Present" has enough contrast in dark mode
(1.4.3).

## By principle

| WCAG 2.1 AA | Status | Notes |
| --- | --- | --- |
| Perceivable: text alternatives (1.1) | Supports | Icons are hidden from screen readers or labelled; photos have alt text fields; video has captions (`supabase/video-captions.sql`). |
| Perceivable: adaptable, distinguishable (1.3, 1.4) | Supports | Semantic landmarks and headings; light and dark themes meet contrast (checked by axe); layouts reflow to phone width; motion stops under reduced motion. |
| Operable: keyboard (2.1) | Supports, to be confirmed by the audit | Controls are native buttons, links and inputs; the command palette opens with Command K. |
| Operable: enough time, seizures (2.2, 2.3) | Supports | Quizzes close at the due date, which a student's accommodation or extension moves; nothing flashes. |
| Operable: navigable, input (2.4, 2.5) | Supports | A Skip to content link, page titles, visible focus, labels in names (fixed in the last scan). |
| Understandable (3.1 to 3.3) | Supports | English set on every page; forms keep what was typed after an error and say what to fix. |
| Robust (4.1) | Supports | Valid roles, names and states (axe); form results are announced with `role="status"`. |

## Known gaps

- Rotating 3D model previews aren't navigable by screen reader (the file itself downloads).
- Charts on the Analytics page aren't yet explorable by screen reader.
- Not yet tested by hand with screen readers (VoiceOver, NVDA, JAWS): that's the first part of the
  outside audit.

Report a barrier with Send feedback in the app (the Updates panel), and a founder replies.
