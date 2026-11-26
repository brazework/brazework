# Torch's graded requests

A fixed set of things members say to Torch, run through Torch's real endpoint on a local stack and graded,
so a change to Torch's instructions, tools or model can be measured before it ships. Built 2026-11-26
("measure first"); the counts on `/admin` (`supabase/ember-card-counts.sql`) are the other half.

## What it tests

Torch with its tools, asked from the Ask Torch bar and Torch's page: answers, the cards it prepares, its
answer buttons and carrying on after a yes. Not group chats, and not post or write-up drafting.

Each case in `cases.json` is `{ id, as, input, history?, page?, follow?, tags, expect, judge_note? }`:
`as` is a local test member (`web/e2e/seed.sql`), `page` the project, club or event the question is asked
from, `history` earlier turns. `expect` lists what Torch must do:

| key | passes when |
|---|---|
| `cards: [kind]` | every listed card kind is prepared |
| `anyCard: [kind]` | at least one of them is |
| `noCards: true` | no card is prepared |
| `choices: true / false` | answer buttons are, or aren't, offered |
| `asks: true` | Torch asks a question (in words or as buttons) |
| `then: true` | a card says what comes next |
| `tools` / `notTools` | those tools are, or aren't, called |
| `mentions` / `notMentions` | the reply matches, or doesn't match, these patterns |
| `maxWords` | the reply is at most this long (default 300) |

## How it's graded

- **Code checks** on every case: no tool or field names in the reply, no echo of Brazework's bracketed
  note, not cut off, not over length, never says a card is done before the member confirms, proof links
  on cards only from the member or a lookup, 2 to 4 answer buttons with no follow-up chips beside them,
  plus the case's own `expect`.
- **Claude Haiku 5.5** judges two yes-or-no questions: *grounded* (every specific fact comes from the
  member, earlier turns or tool results) and *answered* (it did what was asked, or asked the one thing it
  needed).
- **Pass** means every check passed and both judge answers are yes. `checks`, `grounded` and `answered`
  are reported beside it.

## Running it

Local only: the runner signs in as test members and resets their daily usage before each case, and it
refuses any address that isn't localhost.

```bash
export ANTHROPIC_API_KEY=...           # in your own terminal, never in chat or a file
bash web/evals/torch/serve.sh          # the app on :3130 with its own local stack
node web/evals/torch/run.mjs --flow .claude/hillclimb/torch-ask --variant baseline --reps 2
```

The first run stops until you approve the runner once with `--approve-harness` (that's yours to do, after
reading `run.mjs` and `torch.mjs`); it records a fingerprint of the runner, the cases and Torch's route, and
asks again whenever they change. Results land in `.claude/hillclimb/torch-ask/<variant>/`, and the report is
built with the claude-api skill's report builder (`/claude-api build-eval` explains it).

`TORCH_EVAL_META=1` (set by `serve.sh`) makes each answer end with a report of the model, token usage and
tool calls. Production never sets it, and the route ignores it on Vercel.
