# How the app looks and moves

The signed-in app's design direction (the flow redesign, November 2026,
`docs/superpowers/specs/2026-11-19-app-flow-redesign-design.md`). Every section uses the same pieces
from `web/src/components/app/*` and the tokens in `web/src/app/globals.css`, so it reads as one
product.

## The idea

Brazework is a record of work, signed by the people who saw it. Its visual language comes from the
engineering drawing: a calm sheet with a faint grid, the work drawn in ink, and in the corner the
**title block**, the box where a drawing says who drew it and who checked it. Here it says who built
it, who signed it and what's still waiting.

- **Work first.** The thing someone made is the biggest thing on its page. Chrome stays quiet.
- **Torch on every page.** Its box sits at the foot of every page. What you say there opens as a chat over
  the page, and the same conversation carries on in Torch's own tab.
- **Torch's tab is one real chat** (2026-12-31). `/copilot` (`components/torch/chat/`) is a conversation on a
  plain ground: bubbles, your photos and 3D parts in them, Torch's three questions, your card and the request for a
  signature, all in the thread. Past chats open on the same page. Nothing opens a second page or tab to carry on.
- **Home is the feed** (2026-12-31). `/feed` shows what people built, large (a photo, a video, a part you can turn),
  what broke and how they fixed it, who signed it, and who's stuck. The box to post is at the top, your own next
  step is one line under it (`lib/torch/lead.ts` picks the step, in a tested order), and openings sit among the
  posts on a dark card so nobody takes one for a post. A post opens over the feed and closes back to the same
  spot. Counts show once there's something to count. Someone new reads what Brazework is in two sentences and
  sees the spot their first post goes. Only real work is ever shown: nothing made up to fill it, never a score.
  It's the only feed: `/communities/feed` redirects here.
- **Torch opens with what it has done** (2026-12-31). Above the chat, one project at a time: a tidier write-up, a
  result worth getting signed, the one thing missing, and what it fits (`components/torch/did/`, `lib/torch-work.ts`).
  Nothing goes out until the person says so. At most six readings a person a day. Companies have the same tab
  (`/employers/torch`): questions for the next call, introductions moving, and who it found.
- **The Explore look is the look** (2026-12-31). A real photo of the work, large, with one soft card over its foot that
  says what it is and who signed it. Portfolio, Cards, Opportunities, Groups, Meet people and the company page all use
  it (`components/app/ground.css` holds the ground, glass and copper tokens). Light is neutral: no orange, pink or peach.
- **No step trackers, graphs, percentages, streaks or scores.** Progress is a person's work, month by month, and one
  next step.
- **No filler pictures.** A project with no photo shows its own words. Photos from the web appear only as "Open
  project, from the web", with the maker, the license and a link (`lib/open-projects.ts`, `public/open/licenses`).
  They are off in production unless `OPEN_PROJECTS=1`.
- **Introductions and hiring** (`lib/introductions.ts`, `lib/db-features.ts`): three people for a need, introductions, and the
  hire fee. On (2027-01-01) once `supabase/hiring-loop.sql` is there; `INTRODUCTIONS=0` switches it all off. The rules it
  follows are in `supabase/hiring-loop.sql`: the work first and the name after a yes, unpaid problems are practice, Plus or
  introductions but not both, and no introductions yet in Colorado, Massachusetts or New Jersey.
- **The tour is offered, never started.** "Take a quick tour" sits on a new person's Home; seven short steps.
- **An opportunity starts a build** (2027-01-01). "Build something for this" makes a private project whose plan is what they look for
  (`lib/build-for.ts`), and a project someone signed shows two openings it backs (`projects/[id]/where-next.tsx`).
- **One look** (2026-12-31). `--h1`, `--r`, `--page`, `--card`, `--card-up` in `globals.css`: a plain header, white
  sheets, ink for what's chosen. Film and 3D scenes are the landing page's only; copper marks a signature's line.
- **Never claim more than it does.** `lib/works-with.ts` says for each outside tool whether it connects, takes a
  link or a file, or isn't built, and a test holds it to what the app accepts.
- **Each page opens on its own subject, large**: a role and your signed results that fit it (Openings), a
  candidate and the question to ask them (the company desk), a real card (Cards), the people (Groups, Chats,
  Find builders), one sentence about your month (Progress). One stylesheet beside each page.
- **One obvious next action per page.** A page shows at most one `NextStrip` and one primary
  button. Everything else is a plain link or a quiet button.
- **Calm surfaces.** White or near-black sheets, hairline borders, no gradient washes, no glow. Ink
  (`--text`) for emphasis. Colour is only ever proof, one colour per kind, the same everywhere (the
  counts on a record, its timeline, each entry): green (`--ok`) for signed by a person, blue
  (`--info`) for backed by GitHub, dashed amber (`--wait`) for waiting to be signed. Waiting is
  always dashed, so it never reads as the solid gold Pro seal. The one brand colour, brazed copper
  (`--brand`), belongs to Torch and the landing page only, never to a status.
- **Depth, not flatness** (premium pass, December 2026). Icons sit on lit tiles (`Gem`,
  `components/app/gem.tsx`): a tinted face lit from the top, a bright top edge and a soft shadow in
  the tile's own colour, the glyph in two tones. A tile takes a proof colour only when it is proof
  (`ok` signed, `wait` waiting and dashed) or the streak and next build step (`brand`); everything
  else is neutral. The boxes you act in are `panel-raised` (a lit top edge and a two-step shadow),
  their fields `field-well` (recessed), and the primary button is `btn-ink` (ink with light on it;
  disabled reads as a quiet well). No flat coloured dots as icons.
  Across the app (BRA-44) the same depth comes from shared places: `glass-card`, `PlaceBar`, `Ledger`,
  `Rows`, `Properties`, `NextStrip`, `EmptyState`, `TitleBlock` and the charts; a card drawn inline
  (a rounded `bg-surface` box with a `border-line` edge) and a small inline icon tile (`bg-surface-2`
  with an icon) pick it up from `globals.css` rules in the components layer, so a utility on the
  element still wins. Chart bars for signed work are lit green (`.bar-ok`); initials avatars are lit discs.
- **A record is never blank.** A profile with no cover photo shows the drawing for its field
  (`components/landing/schematics.tsx`), in ink on the sheet grid.
- **Motion only for state changes.** Something opens, is confirmed, moves. No entrance animations on
  page load, no hover bounces. Everything respects `prefers-reduced-motion`. The one flourish: the
  first time a browser shows a milestone signed in the last week, its seal comes down like a stamp
  (`components/app/fresh-seal.tsx`), once.
- **Phone first.** Every piece works at 375px wide: rows wrap, buttons stay at least 32px tall, no
  sideways scroll.

## Type and color

- Geist for everything, Geist Mono only for code and ids. Sentence case everywhere; no all-caps
  labels and no tracked-out eyebrows above headings.
- Page titles: `PageHeader` (28–32px, semibold, tight tracking). Section titles: 18px semibold.
  Body 15px. Small print 12–13px in `text-muted`; never smaller than 12px.
- Color tokens: `--bg`, `--surface`, `--surface-2`, `--border` (`border-line`), `--border-strong`
  (`border-line-strong`), `--text`, `--text-2`, `--muted`, `--faint`, `--ok`, `--brand`. Each has a dark value.
- One theme, light and dark: the site's warm paper, or its forge at night, in the site's typeface
  (2026-12-30; before, plain gray and each device's system font). The colour skins
  (Blueprint, Fire, Aurora, Emerald) were removed; Settings → Appearance is System, Light or Dark, and
  an old saved skin is cleared on the next visit. `.theme-dark` forces the dark tokens inside one band
  (the landing page's CAD lab).

## The pieces (`web/src/components/app`)

| Piece | File | Use it for |
|---|---|---|
| `PageHeader` | `page-ui.tsx` | The top of every page: title, a one-line subtitle, optional `back` link and `meta` line, actions on the right. |
| `NextStrip` | `next-strip.tsx` | The one next step on a page: an icon, one sentence, one button. `toward` prefixes it with the member's goal. Each page decides its own step (the project page's logic is `lib/next-step.ts`). |
| `TitleBlock` | `title-block.tsx` | Where something stands, as a drawing's title block: a few labelled cells (Club, Signed, Waiting, Started). Replaces rows of "big number, small label" tiles. |
| `Timeline`, `TimelineRow` | `timeline.tsx` | Anything that happened in order: milestones, a build log, a club's term. Each row's `state` sets its marker: signed (green seal), waiting (dashed), logged, draft, declined. |
| `VerifiedStamp`, `VouchStamp`, `ProStamp`, `WaitingStamp` | `verified-seal.tsx` | Who signed it, and their role; or who it's waiting for (dashed, never green). |
| `ApproveCard` | `approve-card.tsx` | Something Torch or a member's tool drafted, waiting for their OK, in the page: a short summary, then **Confirm-style button that says what happens** ("Log and send to club"), **Edit**, **Not now**. Shows done at once (optimistic) and rolls back with the reason. |
| `EmptyState` | `page-ui.tsx` | An empty list. Says what goes here and offers the first action; never just "Nothing here". |
| `List`, `ListRow` | `list.tsx` | Dense lists (people, clubs, events, requests): one row each, leading picture, title, one meta line, one trailing action. |
| `Panel`, `Tabs`, `Skeleton` | `page-ui.tsx` | A bordered section; link tabs that live in the URL; placeholders the same size as what they stand for. |
| `PlaceBar` | `workspace.tsx` | The top of Record, Projects, Torch and Chats: the place's icon and name, a breadcrumb or tabs, actions on the right. One 48px line; no banners or tall headers above the work. |
| `Ledger` | `workspace.tsx` | The numbers that matter, Mercury-style: label over figure in one ruled box. Proof cells take proof's colour; each cell links to the place that explains it. |
| `SectionHead`, `Rows`, `Row` | `workspace.tsx` | A section's 14px head with count and action; dense hairline rows (Linear's list) for projects, chats and people. |
| `PageTitle` | `workspace.tsx` | A page's own small title under its place bar (Clubs, Events, Progress): 22px, one note line, actions on the right. |
| `Properties`, `PropertyGroup` | `workspace.tsx` | A page's side column as one property panel, not a stack of cards. |
| `Gem` | `gem.tsx` | An icon on a lit tile, in place of a flat dot or a bare glyph. Rail cards' `RailIcon` is one. |
| `.sheet-grid` | `globals.css` | The drawing-sheet grid behind a cover or an empty state. Once per page at most. |

## Writing

Plain verbs, sentence case, no filler. A button says what happens ("Log and send to club", not
"Submit"), and the done state uses the same words ("Sent to Rocketry Club"). Errors say what went wrong
and what to do. Empty states invite the first action.

## Rules that don't bend

- The AI never verifies or signs, never posts without the member's yes, and never changes or deletes
  what they made.
- Visible focus on everything you can tab to. Contrast at WCAG AA in light and dark.
- `npm run quality` (Lighthouse and ZAP) stays within budget.
