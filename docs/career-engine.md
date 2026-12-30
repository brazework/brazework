# The career engine

Torch's main job: from where you're headed to the people who need what you can do.

## What it does each week

1. **You say where you're headed.** An internship, a job, a lab, grad school, a competition, funding, and in what.
2. **Torch reads what teams there ask for,** on their own pages on the web, and puts it beside what you've had signed. Every ask links to the page it came from.
3. **One thing to do this week.** The piece of work that would show the most useful ask nobody has signed for, small enough for a week, with who should be there to sign it.
4. **Show them your work.** A message to up to three teams, each about one signed result. You send it yourself. The link opens the proof, needs no account, tells you when it was opened, and lets them ask to talk.

It works with no companies on Brazework, because it reads the web and the other side needs no account. Openings listed on Brazework sit under it.

## Rules held in code (`web/src/lib/career.ts`, `supabase/career.sql`)

- A page is linked only if the search returned it. A company is named only if it's in what Torch read.
- An ask counts as shown only with a signed, public result behind it, and stops counting if that result goes.
- A message with a number that's in neither the result nor what Torch read is replaced with the result's own words.
- Nothing is sent for you. Your own visits to your link are never counted. One answer for each link.
- A name or a record never goes into a web search. Nobody is scored, ranked or told their chances.

## Cost and limits

Three plans a day for each member. A plan is one web research step (up to 4 searches, $10 for 1,000) and one writing step.

## Do people want it?

The admin page counts only what real people did, with test and example accounts left out: people with signed work, introductions sent, opened, and asked to talk. It starts at zero.

YC on applying early (ycombinator.com/faq, read 29 December 2026): "On average, 40% of the companies we fund in each batch are just an idea. Most don't have any revenue." and "it would be a mistake to wait to apply". So users aren't required. What a stranger did is still the strongest thing to write down, and software can't make it: someone has to sit with ten builders and get twenty introductions out.

| Before the deadline | Count | Why it matters |
| --- | --- | --- |
| Builders with one signed result | 10 | Somebody stood behind real work |
| Introductions sent | 20 | Builders put their own name on it |
| Opened by someone at a company | 5 | A stranger looked |
| Asked to talk | 1 | A stranger wanted more |

These counts are targets we chose, not YC's.

## Getting the first ten, by hand

Do this in person or on a call, one builder at a time. Each takes about half an hour.

1. They pick one finished thing and add a photo, video or link.
2. They ask one person who saw it to sign, while you're there.
3. They pick a goal, and Torch plans their week.
4. They send one introduction before you leave.
5. You write down one sentence they said, in their words, with the date.

**To a club lead:** "We're trying something with ten builders before February. Each one gets a finished project signed by someone who saw it, and a page they can send to a company. Could I sit with two of your members this week? It takes half an hour each, and it's free."

**To someone at a company who opened a link:** "You opened a builder's signed work on Brazework. What were you hoping to see, and what was missing?"

## An angle from YC's own list

YC's Winter 2027 Requests for Startups (ycombinator.com/rfs, read 29 December 2026) has one called "The $15-an-Hour Expert": companies hiring "smart people without credentials" where "a credential is the bottleneck". Signed work is a way to trust someone without the credential. It's an angle for the application, not a sign YC wants this product, and the page says you don't need to match the list to apply.
